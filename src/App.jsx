import { languages, soundDisplayName, soundDisplayType, useLanguage } from './language.js'
import UploadField from './UploadField.jsx'
import { SettingsDialog, SettingsTabs } from './SettingsTabs.jsx'
import { useState, useEffect, useLayoutEffect, useMemo, useRef, useId } from 'react'
import IconPrepDialog from './IconPrepDialog.jsx'
import HotkeySettings from './HotkeySettings.jsx'
import MacroSettings from './MacroSettings.jsx'
import ControlFileSettings from './ControlFileSettings.jsx'
import useMacroRuns from './useMacroRuns.js'
import { MACROS_KEY, inspectMacros, requireMacros } from './macros.js'
import { createPlaybackRequests } from './playbackRequests.js'
import { createLoopRecovery } from './loopRecovery.js'
import { CONTROL_EXTENSION, encodeControls, planControlImport } from './controlFile.js'
import useGlobalShortcuts from './useGlobalShortcuts.js'
import TransferDialog from './TransferDialog.jsx'
import SoundBundleEditor from './SoundBundleEditor.jsx'
import HelpGuide from './HelpGuide.jsx'
import { bundlePlayback, isSoundBundle, soundIndex, liveBundleMembers } from './soundBundles.js'
import { applyTransfer, sameTransferRef, transferContainers, transferSections, transferSource } from './transfers.js'
import { normalizeRecords, reconcileRecords } from './profileRecords.js'
import { useProfileRecords } from './useProfileRecords.js'
import { HOTKEYS_KEY, inspectHotkeys, hotkeyTargets, resolveHotkey, refreshHotkeys, hotkeyEventAllowed, hotkeyModifiers, hotkeySignature } from './hotkeys.js'
/* global __APP_VERSION__ */
import {
    User, Users, Music, Music2, Volume2, Settings, Flame, FlameKindling, Zap, Shield, ShieldHalf, Sword, Swords,
    Axe, Target, Crosshair, Heart, HeartPulse, Cloud, CloudRain, CloudLightning, Droplets, X, Plus, Edit, Trash2,
    Folder, Sparkles, Square, ZoomIn, Shuffle, Infinity as InfinityIcon, Info, Maximize, Menu, AlertTriangle, RotateCcw, Undo2,
    ArrowRightLeft, Upload, Download,
    // Icon-picker catalogue (ICON_MAP). Every name here is verified to exist in
    // the installed lucide-react version - importing a missing name breaks the build.
    Crown, Skull, Ghost, Bot, Brain, Cat, Dog, Fish, Bird, Rabbit,
    TreePine, TreeDeciduous, Trees, Flower, Flower2, Snowflake, Sun, Moon, Star, Wind, Waves, Wheat,
    Castle, House, Tent, Mountain, Globe, Map as MapIcon, Compass, DoorOpen, Landmark, Anchor,
    Wand, WandSparkles, ScrollText, KeyRound, Gem, Coins, Eye, EyeOff, Feather, Dices,
    Bell, Megaphone, Flag, Bookmark, Tag, CircleDot, Drama
} from 'lucide-react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { platform } from '@tauri-apps/plugin-os'
import data from './data.json'
import {
    DELETED_BUILTIN_GROUPS_KEY,
    normalizeDeletedBuiltinGroups,
    ensureProfileStore,
    readProfileIndex,
    createProfile,
    renameProfile,
    deleteProfile,
    setActiveProfile,
    subscribeProfileSwitch,
    readProfileValue,
    readReorderAnimation,
    writeReorderAnimation,
    writeProfileValue,
    writeProfileValues,
    keysWithPrefix,
    profileUploadPath,
    readProfileData,
    ensureUploadsMigrated,
    profileUploadFileCount,
    removeProfileUploads,
} from './profileStorage.js'
import {
    exportBundle,
    importBundle,
    previewMergeBundle,
    bundleFileName,
    assertUint8Array,
    BundleError,
    collectProfileForExport,
    walkSoundContainers,
    IMPORT_NOTICE_KEY,
} from './profileBundle.js'
import { webUploads, migrateWebUploads } from './webUploads.js'
import { boundedBundleStep, BUNDLE_STEP_TIMEOUT_MS } from './bundleGuard.js'
import {
    audibleEnd,
    normalizeFadeSeconds,
    fadeStep,
    fadeWarning,
    formatLength,
    fullVolumeSentence,
    seamSentence,
} from './fadeMath.js'
import {
    normalizeStoredFileEntry,
    normalizeStoredFileList,
    legacyFileEntry,
    normalizeIconDisplayName,
    repairBundledAudioReferences,
} from './soundFiles.js'

// Environment detection
const isTauri = typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined
const TAURI_STORAGE_DIR = 'uploads'

// ---------------------------------------------------------------------------
// Icon catalogue
//
// An entity's `icon` is either a Lucide component name (e.g. 'Shield') or an
// emoji string (e.g. '🐉'). An empty string means "no icon chosen", and the
// caller falls back to its default (first letter for groups, User for
// characters, Music for categories) so pre-existing data renders unchanged.
// ---------------------------------------------------------------------------
const ICON_MAP = {
    // People & Beings
    User, Users, Crown, Skull, Ghost, Bot, Brain, Cat, Dog, Fish, Bird, Rabbit,
    // Combat & Weapons
    Sword, Shield, Swords, ShieldHalf, Axe, Target, Crosshair,
    // Nature & Elements
    TreePine, TreeDeciduous, Trees, Flower, Flower2, Cloud, CloudRain, CloudLightning, Droplets,
    Flame, FlameKindling, Snowflake, Sun, Moon, Star, Zap, Wind, Waves, Wheat,
    // Places
    Castle, House, Tent, Mountain, Globe, Map: MapIcon, Compass, DoorOpen, Landmark, Anchor,
    // Magic & Items
    Sparkles, Wand, WandSparkles, ScrollText, KeyRound, Gem, Coins, Heart, HeartPulse, Eye, EyeOff, Feather, Dices,
    // Music & Misc
    Music, Music2, Volume2, Bell, Megaphone, Flag, Bookmark, Tag, CircleDot, Drama
}

const ICON_CATEGORIES = [
    {
        label: 'People & Beings',
        icons: ['User', 'Users', 'Crown', 'Skull', 'Ghost', 'Bot', 'Brain', 'Cat', 'Dog', 'Fish', 'Bird', 'Rabbit']
    },
    {
        label: 'Combat & Weapons',
        icons: ['Sword', 'Shield', 'Swords', 'ShieldHalf', 'Axe', 'Target', 'Crosshair']
    },
    {
        label: 'Nature & Elements',
        icons: ['TreePine', 'TreeDeciduous', 'Trees', 'Flower', 'Flower2', 'Cloud', 'CloudRain', 'CloudLightning', 'Droplets', 'Flame', 'FlameKindling', 'Snowflake', 'Sun', 'Moon', 'Star', 'Zap', 'Wind', 'Waves', 'Wheat']
    },
    {
        label: 'Places',
        icons: ['Castle', 'House', 'Tent', 'Mountain', 'Globe', 'Map', 'Compass', 'DoorOpen', 'Landmark', 'Anchor']
    },
    {
        label: 'Magic & Items',
        icons: ['Sparkles', 'Wand', 'WandSparkles', 'ScrollText', 'KeyRound', 'Gem', 'Coins', 'Heart', 'HeartPulse', 'Eye', 'EyeOff', 'Feather', 'Dices']
    },
    {
        label: 'Music & Misc',
        icons: ['Music', 'Music2', 'Volume2', 'Bell', 'Megaphone', 'Flag', 'Bookmark', 'Tag', 'CircleDot', 'Drama']
    }
]

const EMOJI_CATEGORIES = [
    { label: 'People & Characters', emojis: '🧙 🧝 🧛 🧟 🤖 👹 👺 🤠 🥷 🧙‍♀️ 🧝‍♀️ 🧛‍♀️ 🧟‍♀️ 👩‍🦰 🧔 👦 👧 👴 👲 🤵 👸 🫅' },
    { label: 'Creatures', emojis: '🐉 🐲 🦅 🦉 🐺 🐍 🕷️ 🕸️ 🦇 🐙 🦄 🐻 🦁 🐸 🦂 🐝' },
    { label: 'Nature & Elements', emojis: '🌲 🌳 🌿 🌺 🌸 🌾 🍂 🌙 ☀️ ⛈️ 🌊 🔥 💨 ⚡ 🌑 🌈 ❄️ 💎 🌅' },
    { label: 'Places & Structures', emojis: '🏰 🏠 🏚️ ⛪ 🏕️ 🏛️ 🗼 🧭 🗺️ 🌋 ⛰️ 🏞️ 🕳️ 🚪 🏗️' },
    { label: 'Items & Equipment', emojis: '⚔️ 🗡️ 🛡️ 🏹 🔮 🧪 📜 🗝️ 💰 🧰 ⚒️ 🪓 🪄 🎲 📖' },
    { label: 'Magic & Symbols', emojis: '✨ 💀 ☠️ 🩸 👁️ 🌀 🕯️ ⭕ 🌟 💫 ⭐ 🕉️ ☸️ ⚖️' },
    { label: 'Music & Misc', emojis: '🎵 🎶 🥁 🎭 🎪 🎯 🃏 🔔 📯 🧨 🪙 🧿' }
]

// Renders an entity icon. `fallback` is used when nothing is chosen, so every
// call site keeps working for data that predates the icon field.
const renderIcon = (icon, { size = 16, fallback = null, className = '' } = {}) => {
    if (!icon) return fallback
    if (Object.hasOwn(ICON_MAP, icon)) {
        const LucideIcon = ICON_MAP[icon]
        return <LucideIcon size={size} className={`shrink-0 ${className}`} aria-hidden="true" />
    }
    return (
        <span
            className={`shrink-0 leading-none inline-flex items-center justify-center ${className}`}
            style={{ fontSize: size }}
            aria-hidden="true"
        >
            {icon}
        </span>
    )
}

// True when a stored icon value is one of the curated emoji (anything that is
// not a known Lucide name is treated as emoji, but the picker needs to know
// which tab to open on).
const isEmojiIcon = (value) => !value || !Object.hasOwn(ICON_MAP, value)

// Collapsible icon picker used by the Add/Edit Group, Character and Category
// modals. Kept collapsed by default so those modals stay the size they are now.
const IconPicker = ({ value, fallback, onChange, compact = false }) => {
    const { t } = useLanguage()
    const pickerId = useId()
    const pickerRef = useRef(null)
    const [expanded, setExpanded] = useState(false)
    const [tab, setTab] = useState(() => (isEmojiIcon(value) ? 'emoji' : 'lucide'))

    // Opening the picker should land on the tab the current icon lives in.
    const toggleExpanded = () => {
        if (!expanded) {
            setTab(isEmojiIcon(value) ? 'emoji' : 'lucide')
        }
        setExpanded(!expanded)
    }

    const positionPicker = event => {
        setTab(isEmojiIcon(value) ? 'emoji' : 'lucide')
        const anchor = event.currentTarget.getBoundingClientRect()
        const picker = pickerRef.current
        picker.style.setProperty('--picker-right', `${Math.max(12, window.innerWidth - anchor.right)}px`)
        picker.style.setProperty('--picker-top', `${anchor.bottom + 6}px`)
    }

    return (
        <div>
            {compact ? <button type="button" popoverTarget={pickerId} onClick={positionPicker}
                className="flex h-10 items-center gap-2 rounded-md border border-dark-600 px-2 text-sm hover:bg-dark-700">
                <span data-icon-preview={value || ''}>{renderIcon(value, { size: 16, fallback })}</span>
                {t("Choose Icon")}
            </button> : <div className="flex items-center gap-2">
                <div
                    className="w-12 h-12 shrink-0 flex items-center justify-center bg-dark-700 border border-dark-600 rounded-lg"
                    data-icon-preview={value || ''}
                >
                    {renderIcon(value, { size: 22, fallback })}
                </div>
                <div className="flex-1 min-w-0 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={toggleExpanded}
                        className="px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg text-sm font-medium transition-colors"
                        aria-expanded={expanded}
                    >
                        {expanded ? t("Hide Icons") : t("Choose Icon")}
                    </button>
                    {value && (
                        <button
                            type="button"
                            onClick={() => onChange('')}
                            className="p-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                            title={t("Clear icon")}
                            aria-label={t("Clear icon")}
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>}

            {(expanded || compact) && (
                <div ref={pickerRef} id={compact ? pickerId : undefined} popover={compact ? 'auto' : undefined}
                    className={compact ? 'settings-icon-picker border border-dark-600 bg-dark-800 p-3 text-white shadow-xl' : 'mt-3'}>
                    {compact && value && <button type="button" className="mb-2 text-sm text-slate-300 hover:text-white"
                        onClick={() => { onChange(''); pickerRef.current.hidePopover() }}>{t("Clear icon")}</button>}
                    <div className="flex mb-2 rounded-lg overflow-hidden border border-dark-600">
                        <button
                            type="button"
                            onClick={() => setTab('emoji')}
                            aria-pressed={tab === 'emoji'}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium transition-colors ${tab === 'emoji' ? (compact ? 'bg-dark-600 text-white' : 'bg-lime-600 text-white') : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                        >
                            Emoji
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('lucide')}
                            aria-pressed={tab === 'lucide'}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium transition-colors ${tab === 'lucide' ? (compact ? 'bg-dark-600 text-white' : 'bg-lime-600 text-white') : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                        >
                            {t("Icons")}
                        </button>
                    </div>
                    <div className="max-h-[35vh] overflow-y-auto">
                        {tab === 'emoji' ? EMOJI_CATEGORIES.map(cat => (
                            <div key={cat.label} className="mb-2">
                                <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">{t(cat.label)}</p>
                                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                                    {cat.emojis.split(' ').map(e => (
                                        <button
                                            key={e}
                                            type="button"
                                            onClick={() => { onChange(e); if (compact) pickerRef.current.hidePopover() }}
                                            className={`min-h-[40px] flex items-center justify-center rounded-lg text-xl transition-colors hover:bg-dark-600 ${value === e ? 'ring-2 ring-lime-500 bg-dark-600' : ''}`}
                                            title={e}
                                            aria-label={t("Icon {}", e)}
                                        >
                                            {e}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )) : ICON_CATEGORIES.map(cat => (
                            <div key={cat.label} className="mb-2">
                                <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">{t(cat.label)}</p>
                                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                                    {cat.icons.map(name => {
                                        const LucideIcon = ICON_MAP[name]
                                        return (
                                            <button
                                                key={name}
                                                type="button"
                                                onClick={() => { onChange(name); if (compact) pickerRef.current.hidePopover() }}
                                                className={`min-h-[40px] flex items-center justify-center rounded-lg transition-colors hover:bg-dark-600 ${value === name ? 'ring-2 ring-lime-500 bg-dark-600' : ''}`}
                                                title={name}
                                                aria-label={t("Icon {}", name)}
                                            >
                                                <LucideIcon size={20} />
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

// Inline editor for the icon of a built-in top-level collection (Characters /
// Environment). Shown in edit mode; reuses the same picker as entity modals.
const CollectionIconEditor = ({ label, value, fallback, onChange }) => (
    <div className="rounded-lg border border-dark-600 p-2">
        <div className="flex items-center gap-1.5 mb-1.5">
            {renderIcon(value, { size: 14, fallback })}
            <span className="text-xs font-medium text-slate-400">{label}</span>
        </div>
        <IconPicker value={value} fallback={fallback} onChange={onChange} />
    </div>
)

// Safe JSON parse that returns a fallback instead of crashing on corrupt data
const safeParse = (value, fallback) => {
    try {
        const parsed = JSON.parse(value)
        return parsed === null || parsed === undefined ? fallback : parsed
    } catch {
        return fallback
    }
}

// Turn a failed localStorage write into something the user can act on. Without
// this the save is only logged, so a full storage quota looks like a successful
// edit right up until the app is reloaded and the change is gone.
const describeSaveFailure = (scope, err) => {
    const name = (err && err.name) || ''
    const isQuota = name === 'QuotaExceededError'
        || name === 'NS_ERROR_DOM_QUOTA_REACHED'
        || (err && (err.code === 22 || err.code === 1014))
    if (isQuota) {
        return `Storage is full, so ${scope} could not be saved. Delete a few uploaded audio files or sounds, then try again.`
    }
    return `${scope} could not be saved${name ? ` (${name})` : ''}.`
}

// Single place entity ids are minted. Sound, character, category and group ids all
// come from here so the `${prefix}_${timestamp}_${rand}` shape stays consistent and
// move/copy can mint a sound id without duplicating the format.
const mintId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

// Version for persisted app data. Bump to force a reset to the bundled defaults.
const DATA_VERSION = '3'

const bundledSounds = [...data.characters, ...data.environmentSounds].flatMap(container => container.sounds || [])
const bundledSoundIcons = new Set(bundledSounds.map(sound => sound.icon).filter(Boolean))
const bundledSoundAudio = new Set(bundledSounds.flatMap(sound =>
    [sound.file, ...(sound.files || []).map(file => file.name)].filter(Boolean)
))

// --- per-file fade fields --------------------------------------------------
//
// FADE_SPEC.md §4: fades moved OFF the sound and onto each file entry. The
// normalisers live in `src/soundFiles.js` - module-level on purpose, because
// `normalizeStoredData` below is module-level and is the forward-migration
// entry point, so the migration has to live here too or it would silently not
// apply to imported bundles. They are in their own module so a node check can
// reach the PROVENANCE rule, which is subtle and has already broken once.

/**
 * Sound-level fadeIn/fadeOut/duration -> per-file fadeIn/fadeOut/playUntil
 * (§4 row 3). Behaviour-preserving: a shared sound-level fade is copied onto
 * EVERY file entry, which is exactly what a shared fade does today. A sound that
 * already carries per-file values is left alone, and the legacy no-`files[]`
 * shape is normalised into one file entry rather than dropped (§9).
 */
const migrateSoundFades = (sound) => {
    if (!sound || typeof sound !== 'object') return sound
    if (isSoundBundle(sound)) return { ...sound, sounds: (Array.isArray(sound.sounds) ? sound.sounds : [])
        .filter(member => member && typeof member === 'object').map(migrateSoundFades) }
    // Repair profiles already saved by the editor that invented this upload
    // marker. Catalogue membership proves these are shipped icons; no missing
    // uploaded file is silently reclassified or discarded.
    const iconDisplayName = normalizeIconDisplayName(sound, bundledSoundIcons)
    if (iconDisplayName !== (sound.iconDisplayName || '')) sound = { ...sound, iconDisplayName }
    sound = repairBundledAudioReferences(sound, bundledSoundAudio)
    const files = Array.isArray(sound.files) ? sound.files : []
    const hasPerFile = files.some(f => f && typeof f === 'object'
        && (f.fadeIn !== undefined || f.fadeOut !== undefined || f.playUntil !== undefined))
    if (hasPerFile) {
        return { ...sound, files: files.map(f => (f && typeof f === 'object' ? normalizeStoredFileEntry(f) : f)) }
    }
    const fadeIn = normalizeFadeSeconds(sound.fadeIn)
    const fadeOut = normalizeFadeSeconds(sound.fadeOut)
    const playUntil = normalizeFadeSeconds(sound.duration)
    if (fadeIn === 0 && fadeOut === 0 && playUntil === 0) return sound
    if (files.length > 0) {
        return {
            ...sound,
            files: files.map(f => (f && typeof f === 'object'
                ? { ...normalizeStoredFileEntry(f), fadeIn, fadeOut, playUntil }
                : f))
        }
    }
    if (sound.file) {
        const single = legacyFileEntry(sound.file)
        if (!single) return sound
        return { ...sound, files: [{ ...single, fadeIn, fadeOut, playUntil }] }
    }
    return sound
}

// Read an array from the ACTIVE PROFILE's storage only if it matches the
// current data version. Stale or corrupt data is repaired forward rather than
// discarded - see readProfileData in ./profileStorage.js, which is where the
// migrate-never-reset rule lives. Normalizes each container to guarantee a valid
// `sounds` array (and sound `files` arrays) so downstream `.flatMap`/`.map`
// calls never hit a null/undefined crash.
const normalizeStoredData = (key, list) => {
    if (!Array.isArray(list)) {
        return list
    }
    const isCharData = key === 'ttrpg_characters'
    const isGroupData = key === 'ttrpg_groups'
    return normalizeRecords(list.map(entry => {
        if (!entry || typeof entry !== 'object') {
            return isCharData ? { id: '', name: '', sounds: [] } : isGroupData ? { id: '', name: '', categories: [] } : { category: '', sounds: [] }
        }
        const sounds = Array.isArray(entry.sounds)
            ? entry.sounds.filter(s => s && typeof s === 'object').map(migrateSoundFades)
            : []
        if (isGroupData) {
            const categories = Array.isArray(entry.categories)
                ? entry.categories
                    .filter(c => c && typeof c === 'object')
                    .map(c => ({
                        ...c,
                        sounds: Array.isArray(c.sounds)
                            ? c.sounds.filter(s => s && typeof s === 'object').map(migrateSoundFades)
                            : []
                    }))
                : []
            const characters = Array.isArray(entry.characters)
                ? entry.characters
                    .filter(c => c && typeof c === 'object')
                    .map(c => ({
                        ...c,
                        sounds: Array.isArray(c.sounds)
                            ? c.sounds.filter(s => s && typeof s === 'object').map(migrateSoundFades)
                            : []
                    }))
                : []
            return {
                ...entry,
                mode: entry.mode === 'characters' ? 'characters' : 'environment',
                sounds: [],
                categories: categories.length || !sounds.length
                    ? categories
                    : [{ category: 'Default', sounds }],
                characters
            }
        }
        return { ...entry, sounds }
    }), key)
}

// Read a collection from the active profile. All persistence goes through here
// (and through the value helpers in ./profileStorage.js) so no call site keeps a
// hard-coded key - see PROFILE_SYNC_SPEC.md §4.2.
//
// The version-mismatch behaviour CHANGED with profiles. It used to reset a
// mismatched key to the bundled defaults and rename the old value to
// `<key>_old`; once every profile has its own `ttrpg_data_version` that same
// branch would fire per profile, and the likeliest cause of skew is a bundle
// imported from an older build - so it would wipe a board because of a version
// number. It now repairs forward through normalizeStoredData and keeps the
// data (§0.3 decision 3).
const readStoredData = (profileId, key, fallback) => {
    try {
        return readProfileData(profileId, key, fallback, normalizeStoredData, DATA_VERSION)
    } catch {
        return normalizeStoredData(key, fallback)
    }
}

// Restore Defaults: put the shipped (bundled) entries back without ever deleting
// anything the user created. `idKey` is the field identifying an entry in this
// collection ('id' for characters, 'category' for environment categories).
// Shipped entries come first in shipped order, each reset to its shipped state
// (name + sounds) with the user's own sounds kept after them; user-created
// entries follow in their existing order. Running it twice changes nothing, so
// the button is safe to press repeatedly.
const mergeShippedDefaults = (stored, shipped, idKey) => {
    const storedList = Array.isArray(stored) ? stored : []
    const shippedList = Array.isArray(shipped) ? shipped : []
    // Every shipped sound id, across all defaults in this collection. A sound the
    // user moved into a different default is NOT "user content": restoring it to
    // its own home is what keeps one sound from ending up in two entries.
    const allShippedSoundIds = new Set(
        shippedList.flatMap(entry => (Array.isArray(entry?.sounds) ? entry.sounds.map(sound => sound?.id) : []))
    )
    const claimed = new Set()
    const defaults = shippedList.map(shippedEntry => {
        if (!shippedEntry || typeof shippedEntry !== 'object') {
            return shippedEntry
        }
        const shippedSounds = Array.isArray(shippedEntry.sounds) ? shippedEntry.sounds : []
        const shippedSoundIds = new Set(shippedSounds.map(sound => sound?.id))
        // Prefer an exact key match. Environment categories have no id of their
        // own - the name IS the key - and renaming one breaks that anchor, so fall
        // back to a stored entry that still carries one of this default's sound
        // ids. Without this, renaming a default category would re-add the shipped
        // one alongside the renamed copy and duplicate every default sound.
        let index = storedList.findIndex((item, i) => !claimed.has(i) && item && item[idKey] === shippedEntry[idKey])
        if (index === -1) {
            index = storedList.findIndex((item, i) => !claimed.has(i) && item && Array.isArray(item.sounds) && item.sounds.some(sound => shippedSoundIds.has(sound?.id)))
        }
        const existing = index === -1 ? null : storedList[index]
        if (index !== -1) {
            claimed.add(index)
        }
        const userSounds = Array.isArray(existing?.sounds)
            ? existing.sounds.filter(sound => sound && !allShippedSoundIds.has(sound.id))
            : []
        return {
            // Deep copy so React state never mutates the imported data.json module.
            ...JSON.parse(JSON.stringify(shippedEntry)),
            // The shipped name wins, so a renamed default is renamed back. The
            // icon is kept: data.json ships none, so there is nothing to restore
            // and clearing it would throw away a choice the app cannot recover.
            ...(existing && typeof existing.icon === 'string' ? { icon: existing.icon } : {}),
            sounds: [...JSON.parse(JSON.stringify(shippedSounds)), ...userSounds]
        }
    })
    const userEntries = storedList.filter((item, index) => !claimed.has(index))
    return [...defaults, ...userEntries]
}

// Function to get appropriate icon component based on sound type
const getSoundIcon = (soundType) => {
    const iconMap = {
        'Acid': Droplets,
        'Cold': Cloud,
        'Fire': Flame,
        'Lightning': Zap,
        'Healing': Heart,
        'Divine': Zap,
        'Protection': Shield,
        'Stealth': Cloud,
        'Weapon': Sword,
        'Nature': Cloud,
        'Music': Music,
        'Ambience': Cloud,
        'Weather': CloudRain,
        'Test': Settings
    }

    return iconMap[soundType] || Music // Default to Music icon
}

// Function to convert hex color to hue-rotate degrees for CSS filters
const getHueRotateFromColor = (color) => {
    if (color === 'transparent') {
        color = '#84cc16'
    }

    if (typeof color !== 'string') {
        return 0
    }
    let hex = color.replace('#', '').trim()
    if (hex.length === 3) {
        hex = hex.split('').map(ch => ch + ch).join('')
    }
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return 0
    }

    const r = parseInt(hex.substring(0, 2), 16) / 255
    const g = parseInt(hex.substring(2, 4), 16) / 255
    const b = parseInt(hex.substring(4, 6), 16) / 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    let h = 0

    if (max === min) {
        h = 0
    } else {
        const d = max - min
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break
            case g: h = (b - r) / d + 2; break
            case b: h = (r - g) / d + 4; break
        }
        h /= 6
    }

    const hueDegrees = Math.round(h * 360)
    return hueDegrees
}

// Convert an RGB color to HSL. Returns [h, s, l] where h in [0, 1), s and l in [0, 1]
const rgbToHsl = (r, g, b) => {
    r /= 255
    g /= 255
    b /= 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    let h = 0
    let s = 0
    const l = (max + min) / 2

    if (max !== min) {
        const d = max - min
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break
            case g: h = (b - r) / d + 2; break
            case b: h = (r - g) / d + 4; break
        }
        h /= 6
    }

    return [h, s, l]
}

// Convert HSL back to RGB. Returns [r, g, b] each in [0, 255]
const hslToRgb = (h, s, l) => {
    let r, g, b

    if (s === 0) {
        r = g = b = l
    } else {
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1
            if (t > 1) t -= 1
            if (t < 1 / 6) return p + (q - p) * 6 * t
            if (t < 1 / 2) return q
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
            return p
        }

        const q = l < 0.5 ? l * (1 + s) : l + s - l * s
        const p = 2 * l - q
        r = hue2rgb(p, q, h + 1 / 3)
        g = hue2rgb(p, q, h)
        b = hue2rgb(p, q, h - 1 / 3)
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)]
}

// Recolor an image to a target color using canvas: preserve each pixel's
// lightness (shading) but replace its hue/saturation with the target color.
const recolorImageToColor = async (imageUrl, color, brightness) => {
    try {
        // Fetch the image as a blob first to produce a same-origin URL.
        // Tauri's asset:// protocol URLs are cross-origin and taint the
        // canvas, making getImageData() throw a SecurityError.
        let safeUrl = imageUrl
        try {
            const resp = await fetch(imageUrl)
            if (resp.ok) {
                const blob = await resp.blob()
                safeUrl = URL.createObjectURL(blob)
            }
        } catch (_) {
            // If fetch fails, fall back to the original URL
        }

        const recolor = (img) => {
            try {
                const defaultSize = 128
                const drawWidth = img.naturalWidth || defaultSize
                const drawHeight = img.naturalHeight || defaultSize

                const canvas = document.createElement('canvas')
                canvas.width = drawWidth
                canvas.height = drawHeight
                const ctx = canvas.getContext('2d')

                ctx.drawImage(img, 0, 0, drawWidth, drawHeight)
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
                const data = imageData.data

                const targetHex = color === 'transparent' ? '#84cc16' : color
                const rTarget = parseInt(targetHex.substring(1, 3), 16)
                const gTarget = parseInt(targetHex.substring(3, 5), 16)
                const bTarget = parseInt(targetHex.substring(5, 7), 16)
                const [targetH, targetS] = rgbToHsl(rTarget, gTarget, bTarget)
                const brightnessFactor = brightness || 1

                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] === 0) continue

                    const [, , l] = rgbToHsl(data[i], data[i + 1], data[i + 2])
                    const scaledL = Math.min(1, Math.max(0, l * brightnessFactor))
                    const [r2, g2, b2] = hslToRgb(targetH, targetS, scaledL)

                    data[i] = r2
                    data[i + 1] = g2
                    data[i + 2] = b2
                }

                ctx.putImageData(imageData, 0, 0)
                return canvas.toDataURL('image/png')
            } catch (error) {
                console.error('Failed to recolor image:', error)
                return null
            } finally {
                if (safeUrl !== imageUrl) {
                    URL.revokeObjectURL(safeUrl)
                }
            }
        }

        return await new Promise((resolve) => {
            const img = new Image()
            img.onload = () => resolve(recolor(img))
            img.onerror = () => {
                if (safeUrl !== imageUrl) URL.revokeObjectURL(safeUrl)
                resolve(null)
            }
            img.src = safeUrl
        })
    } catch (error) {
        console.error('Failed to recolor image:', error)
        return null
    }
}

const validGlowColor = color => /^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$/.test(color || '')
const soundGlowColor = sound => {
    const color = validGlowColor(sound.glowColor) ? sound.glowColor : validGlowColor(sound.color) ? sound.color : '#84cc16'
    return color.length === 4 ? '#' + [...color.slice(1)].map(c => c + c).join('') : color
}
const colorHue = hex => {
    const full = hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex
    const [r, g, b] = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16) / 255)
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
    if (!d) return 0
    const h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return Math.round((h * 60 + 360) % 360)
}
const hueColor = hue => {
    const h = Number(hue) / 60, x = 1 - Math.abs(h % 2 - 1)
    const rgb = h < 1 ? [1,x,0] : h < 2 ? [x,1,0] : h < 3 ? [0,1,x] : h < 4 ? [0,x,1] : h < 5 ? [x,0,1] : [1,0,x]
    return '#' + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

const getGlowEffectStyle = (sound) => {
    if (!sound.glowEnabled) {
        return {}
    }

    const intensity = (sound.glowProminence ?? 0.5) * 0.5 + 0.1
    const spread = (sound.glowProminence ?? 0.5) * 10 + 5
    const glowColor = soundGlowColor(sound)

    return {
        boxShadow: `0 0 ${spread}px ${intensity}px ${glowColor}, 0 4px 6px -1px rgba(0, 0, 0, 0.3)`
    }
}

// Fade the audio volume up to targetVolume over fadeInSeconds
const applyFadeIn = (audio, targetVolume, fadeInSeconds) => {
    if (!audio) {
        return
    }

    if (audio.fadeInInterval) {
        clearInterval(audio.fadeInInterval)
        audio.fadeInInterval = null
    }

    if (!fadeInSeconds || fadeInSeconds <= 0) {
        audio.volume = targetVolume
        return
    }

    const steps = 20
    const stepDuration = (fadeInSeconds * 1000) / steps
    let step = 0
    audio._fadeTargetVolume = targetVolume
    audio.volume = 0

    audio.fadeInInterval = setInterval(() => {
        step++
        const target = audio._fadeTargetVolume ?? targetVolume
        audio.volume = Math.min(target, target * step / steps)

        if (step >= steps) {
            audio.volume = target
            audio._fadeTargetVolume = undefined
            clearInterval(audio.fadeInInterval)
            audio.fadeInInterval = null
        }
    }, stepDuration)
}

// Fade the audio volume down to 0 over fadeOutSeconds, then call onComplete
const fadeOutAudio = (audio, fadeOutSeconds, onComplete) => {
    if (!audio) {
        if (onComplete) onComplete()
        return
    }

    if (audio.fadeInInterval) {
        clearInterval(audio.fadeInInterval)
        audio.fadeInInterval = null
    }

    if (audio.fadeOutInterval) {
        clearInterval(audio.fadeOutInterval)
        audio.fadeOutInterval = null
    }

    const startVolume = audio.volume || 0

    if (!fadeOutSeconds || fadeOutSeconds <= 0) {
        audio.volume = 0
        if (onComplete) onComplete()
        return
    }

    const steps = 20
    const stepDuration = (fadeOutSeconds * 1000) / steps
    let step = 0

    audio.fadeOutInterval = setInterval(() => {
        step++

        if (step >= steps) {
            audio.volume = 0
            clearInterval(audio.fadeOutInterval)
            audio.fadeOutInterval = null
            if (onComplete) onComplete()
        } else {
            audio.volume = Math.max(0, startVolume - startVolume * step / steps)
        }
    }, stepDuration)
}

// Rescale a playing element to `target`, preserving its position within a running
// fade so a volume change stays smooth instead of snapping flat. Shared by the
// master slider and the per-sound card slider - the arithmetic is fiddly and
// there is only one copy of it on purpose.
const rescaleAudioTarget = (audio, target) => {
    if (!audio || typeof audio.volume === 'undefined') {
        return
    }

    if (audio.fadeInInterval) {
        const oldTarget = audio._fadeTargetVolume ?? 1
        const fraction = oldTarget > 0 ? Math.min(1, Math.max(0, (audio.volume || 0) / oldTarget)) : 0
        audio._fadeTargetVolume = target
        audio.volume = Math.min(target, fraction * target)
    } else {
        audio.volume = target
    }
}

// A sound's own level is a 0-1 TRIM on top of the master volume, and an absent
// field means 100%. Coerce with Number() rather than `||`: 0 is a legitimate
// level (a deliberately muted sound) and `0 || 1` would revive it on the next
// save. Number() also normalises the string a range/number input hands over.
const normalizeSoundVolume = (value) => {
    const num = Number(value)
    return Number.isFinite(num) ? Math.min(1, Math.max(0, num)) : 1
}

// Sound priming. A press longer than PRIME_HOLD_MS toggles the card's primed
// state; moving the pointer further than PRIME_MOVE_CANCEL_PX cancels it, so a
// scroll or a drag never primes by accident.
const PRIME_HOLD_MS = 500
const PRIME_MOVE_CANCEL_PX = 10
// How long the consumed cards keep their "fired" flash. Priming is one-shot, so
// the flash is the only feedback about what actually played - it has to stay up
// long enough for a GM to glance at the board and read it, which 1.2s was not.
// Re-triggering replaces it rather than stacking, so nothing goes stale.
const PRIME_FLASH_MS = 2000

// Keys that hold either sounds (patched) or further containers (recurse into).
// Together these cover all FIVE container shapes: characters[].sounds,
// environmentSounds[].sounds, groups[].categories[].sounds,
// groups[].characters[].sounds and the vestigial groups[].sounds.
const SOUND_CONTAINER_KEYS = ['sounds', 'categories', 'characters']

// Map every sound reachable from `list` through `visit`, returning the original
// array when nothing matched so untouched branches keep their identity and a
// volume drag does not re-render the whole board. Hand-rolling this per slice is
// how the four-shape assumption gets made - walk the keys instead.
const mapSoundContainers = (list, visit) => {
    if (!Array.isArray(list)) {
        return list
    }

    let changed = false
    const next = list.map(entry => {
        if (!entry || typeof entry !== 'object') {
            return entry
        }

        let item = entry
        SOUND_CONTAINER_KEYS.forEach(key => {
            const child = entry[key]
            if (!Array.isArray(child)) {
                return
            }

            const mapped = key === 'sounds'
                ? mapSoundContainers(child, visit).map(sound => (sound && typeof sound === 'object' ? visit(sound) : sound))
                : mapSoundContainers(child, visit)

            if (mapped.some((value, i) => value !== child[i])) {
                item = { ...item, [key]: mapped }
                changed = true
            }
        })

        return item
    })

    return changed ? next : list
}

// The board itself. It is mounted under a changing `key` by App below, which is
// what makes a profile switch a genuine remount rather than a state swap - see
// the Profiles block inside this component and PROFILE_SYNC_SPEC.md §0.3.
function AppBoard() {
    const { language, setLanguage, t } = useLanguage()
    // Load from localStorage first, fallback to data.json if it's a first-time load
    // Load from the active profile first, fallback to data.json on a first-time
    // load. The three collections below are read from ONE profile id that is
    // fixed for the lifetime of this mount - a profile switch remounts the app
    // (see the Profiles section below), so it can never change underneath them.
    const [activeProfileId] = useState(() => ensureProfileStore(DATA_VERSION))
    // No auto-save: malformed/future data stays untouched until an explicit repair.
    // The profile id is fixed for this mount, so writes cannot cross profiles.
    const [hotkeyState, setHotkeyState] = useState(() => inspectHotkeys(readProfileValue(activeProfileId, HOTKEYS_KEY)))
    const [macroState, setMacroState] = useState(() => inspectMacros(readProfileValue(activeProfileId, MACROS_KEY)))
    const saveHotkeys = payload => {
        const next = inspectHotkeys(refreshHotkeys(payload, hotkeyTargetList))
        if (next.error) return false
        try {
            writeProfileValue(activeProfileId, HOTKEYS_KEY, JSON.stringify(next.payload))
            setHotkeyState(next)
            return true
        } catch (err) {
            reportSaveFailure('hotkeys', err)
            setHotkeyState(current => ({ ...current, saveError: describeSaveFailure('Hotkeys', err) }))
            return false
        }
    }

    const [characters, setCharacters, characterRecords, setCharacterRecords] = useProfileRecords(() => {
        return readStoredData(ensureProfileStore(DATA_VERSION), 'ttrpg_characters', data.characters)
    })

    const [environmentSounds, setEnvironmentSounds, environmentRecords, setEnvironmentRecords] = useProfileRecords(() => {
        return readStoredData(ensureProfileStore(DATA_VERSION), 'ttrpg_environment', data.environmentSounds)
    })

    const [groups, setGroups, groupRecords] = useProfileRecords(() => {
        return readStoredData(ensureProfileStore(DATA_VERSION), 'ttrpg_groups', data.groups)
    })
    const [deletedBuiltinGroups, setDeletedBuiltinGroups] = useState(() =>
        normalizeDeletedBuiltinGroups(safeParse(readProfileValue(activeProfileId, DELETED_BUILTIN_GROUPS_KEY), [])))
    const charactersGroupVisible = characters.length > 0 || !deletedBuiltinGroups.includes('characters')
    const environmentGroupVisible = environmentSounds.length > 0 || !deletedBuiltinGroups.includes('environment')
    const activeGroupDeletions = deletedBuiltinGroups.filter(group => group === 'characters' ? !charactersGroupVisible : !environmentGroupVisible)
    const builtinGroupName = type => t(type === 'characters' ? 'Characters' : 'Environment')
    const defaultTab = charactersGroupVisible ? 'characters' : environmentGroupVisible ? 'environment' : 'groups'

    // -----------------------------------------------------------------------
    // The one-shot import notice.
    //
    // A successful import REMOUNTS the tree (a new profile activates; a merged
    // one calls requestProfileRemount), so the Settings modal unmounts with it and
    // any message set in it is thrown away. That is why the import used to be
    // silent on success and why putting the message back in the modal cannot work.
    //
    // So importBundle parks the summary in a key and it is read HERE, once, on the
    // next mount (PROFILE_SYNC_SPEC.md §9.2, step 7 plan). The key is GLOBAL, like
    // the profile index, for a sharper reason than consistency: an import can
    // create a brand new profile, so the notice cannot be namespaced under the
    // profile it just merged into - and it has to be readable before any profile id
    // is settled.
    //
    // Read-and-remove in the same tick, so it is genuinely one-shot: a stale notice
    // cannot survive a second mount, and dismissing it only clears local state.
    // -----------------------------------------------------------------------
    const [importNotice, setImportNotice] = useState(() => {
        try {
            const raw = localStorage.getItem(IMPORT_NOTICE_KEY)
            if (!raw) return null
            localStorage.removeItem(IMPORT_NOTICE_KEY)
            const parsed = JSON.parse(raw)
            return parsed && typeof parsed === 'object' ? parsed : null
        } catch {
            return null
        }
    })

    // -----------------------------------------------------------------------
    // Profiles
    //
    // Switching is a FULL REMOUNT (§0.3 decision 2), not a state swap. The
    // remount is the safety property: it makes the new profile the first-load
    // state, so the combined undebounced board auto-save effect can never run with one
    // profile's data and another profile's key prefix. In-place swapping would
    // need a `switchingRef` guard on the board effect and would still leave a
    // window where they disagree.
    //
    // The remount itself is owned by the App shell (the `key` on <AppBoard/>),
    // which subscribes here. This component only tracks the profile LIST for the
    // UI, and refreshes it when the active profile changes.
    // -----------------------------------------------------------------------
    const [profileIndex, setProfileIndex] = useState(() => readProfileIndex())
    const [newProfileName, setNewProfileName] = useState('')
    const [profileNotice, setProfileNotice] = useState('')

    useEffect(() => {
        return subscribeProfileSwitch(() => setProfileIndex(readProfileIndex()))
    }, [])

    const refreshProfiles = () => setProfileIndex(readProfileIndex())

    // Persist the live board into the ACTIVE profile's keys. Needed before
    // anything that changes or reads another profile's keys, because the board
    // auto-save effect is undebounced and may not have run for a just-made
    // edit - and before a merge import the next thing that happens is a
    // snapshot, which reads storage, not React state.
    const flushCurrentProfile = () => {
        try {
            writeProfileValues(activeProfileId, {
                ttrpg_characters: JSON.stringify(characterRecords),
                ttrpg_environment: JSON.stringify(environmentRecords),
                ttrpg_groups: JSON.stringify(groupRecords),
                [DELETED_BUILTIN_GROUPS_KEY]: activeGroupDeletions.length ? JSON.stringify(activeGroupDeletions) : null,
            })
        } catch (err) {
            console.error('Failed to flush the current profile:', err)
            setProfileNotice(t("Could not save this profile. Free storage before switching or importing."))
            return false
        }
        return true
    }

    const handleSwitchProfile = (profileId) => {
        if (profileId === activeProfileId) {
            setProfileNotice(t("Already on that profile"))
            return
        }
        // Persist the current board BEFORE switching, so the profile we are
        // leaving is fully written.
        if (!flushCurrentProfile()) return
        setProfileNotice('')
        setActiveProfile(profileId)
    }

    const handleCreateProfile = () => {
        const name = newProfileName.trim()
        // DATA_VERSION is passed so the new profile is stamped from birth. Omit it
        // and the profile sits unversioned until something reads it, at which point
        // readProfileData assumes it predates versioning and leaves a <key>_old
        // backup of the shipped defaults behind (profileStorage.js createProfile).
        const id = createProfile(name || t("New Profile"), DATA_VERSION)
        if (!id) return
        setNewProfileName('')
        refreshProfiles()
        handleSwitchProfile(id)
    }

    const handleRenameProfile = (profileId) => {
        const current = profileIndex.profiles.find(p => p.id === profileId)
        const next = window.prompt(t("Profile name"), current?.name || '')
        if (next === null) return
        renameProfile(profileId, next)
        refreshProfiles()
    }

    const handleDeleteProfile = async (profileId) => {
        if (profileIndex.profiles.length <= 1) {
            setProfileNotice(t("The last profile cannot be deleted"))
            return
        }
        const current = profileIndex.profiles.find(p => p.id === profileId)
        const wasActive = profileId === activeProfileId

        // Count the audio this would destroy BEFORE asking. Deleting uploaded
        // audio is not undoable - there is no recycle bin on the user's disk -
        // so the number goes in the prompt rather than being discovered after.
        let files
        try { files = await profileUploadFileCount(profileId) } catch (error) {
            setProfileNotice(t("Could not read this profile's uploaded files. Nothing was deleted. {}", error.message))
            return
        }
        const audioLine = files > 0
            ? `\n\n${t(files === 1 ? '{} uploaded audio or icon file will be permanently deleted.' : '{} uploaded audio or icon files will be permanently deleted.', files)}`
            : ''
        const confirmed = window.confirm(
            t('Delete "{}"?', current?.name || t('this profile')) + audioLine + '\n\n' +
            t('Its board, characters, categories, groups and settings are removed. This cannot be undone.')
        )
        if (!confirmed) return

        const nextId = deleteProfile(profileId)
        if (!nextId) return

        // Only this profile's directory, and only after the keys are gone.
        let removed = 0
        try { ({ removed } = await removeProfileUploads(profileId)) } catch (error) {
            // Active deletion remounts this component, so a local notice could
            // disappear. Report cleanup failure across that remount explicitly.
            console.error('Profile deleted but upload cleanup failed:', error)
            window.alert(t("The profile was deleted, but its uploaded files could not be removed. {}", error.message))
        }
        refreshProfiles()
        // deleteProfile already moved the active pointer and notified listeners
        // when it was the active one, which is what triggers the remount.
        setProfileNotice(wasActive
            ? `Profile deleted${removed ? ` (${removed} file${removed === 1 ? '' : 's'} removed)` : ''}`
            : '')
    }

    // -----------------------------------------------------------------------
    // Export / import (PROFILE_SYNC_SPEC.md §7, §8, §9.2)
    //
    // The whole bundle logic lives in profileBundle.js as functions that take
    // and return BYTES (§9.3). Everything here is pickers and bytes-on-disk:
    // it exists so the E2E suite can test the format without ever opening a
    // native dialog, which cannot be driven from a webview.
    //
    // Native pickers use filesystem paths; web uses a user-selected File and
    // a Blob download. Both share the same bundle validation and merge engine.
    // -----------------------------------------------------------------------
    const [bundleBusy, setBundleBusy] = useState(null)          // null | 'export' | 'import'
    const [bundleNotice, setBundleNotice] = useState('')
    const webImportRef = useRef(null)
    const [profileImport, setProfileImport] = useState(null)
    const [customThemeDraft, setCustomThemeDraft] = useState(null)

    // A hung Tauri IPC cannot be aborted - there is no handle for it, and
    // `abort()` is not offered on the plugin calls we make. So the honest fix is
    // to stop WAITING and to say plainly that the operation may still finish.
    //
    // Measured 2026-10-16: a stalled import left the button reading "Importing…"
    // forever with no error, no way out, and nothing imported. Five candidate
    // causes were tested and rejected, so the cause is still unknown - which is
    // exactly why the latch must not depend on finding it. The race itself lives
    // in src/bundleGuard.js so it can be tested in node; this is only the React
    // wiring. bundleStalled drives the warning and the stop button, and
    // bundleCancelRef holds the stop function for the step in flight.
    const [bundleStalled, setBundleStalled] = useState(false)
    const bundleCancelRef = useRef(null)

    // Everything AFTER the native picker is bounded. The picker itself is NOT,
    // because the user is in control of how long they browse for a file, and a
    // timeout there would fire during ordinary deliberate use.
    const runBundleStep = (makePromise, what) => {
        const step = boundedBundleStep(makePromise, {
            timeoutMs: BUNDLE_STEP_TIMEOUT_MS,
            what,
            onPendingChange: setBundleStalled,
        })
        bundleCancelRef.current = step
        return step.promise
    }

    const handleStopBundleWait = () => bundleCancelRef.current?.cancel()

    // The picker contract is ASYMMETRIC and neither platform's behaviour may be
    // assumed for the other (§7, §13):
    //   desktop  save -> a plain absolute path, cancel -> null (resolved)
    //   Android  save -> a `content://` URI,  cancel -> REJECTED
    // An unhandled rejection is a silent no-op on Android and a thrown TypeError
    // on desktop, so both arms are handled here.
    const pickSavePath = async (defaultPath, extension = 'spellcaster', name = 'SpellCaster profile') => {
        const { save } = await import('@tauri-apps/plugin-dialog')
        try {
            return await save({
                defaultPath,
                filters: [{ name, extensions: [extension] }],
            })
        } catch (err) {
            if (/cancel/i.test(String(err))) return null
            throw err
        }
    }

    const pickOpenPath = async (extension = 'spellcaster', name = 'SpellCaster profile') => {
        const { open } = await import('@tauri-apps/plugin-dialog')
        let picked
        try {
            picked = await open({
                multiple: false,
                directory: false,
                filters: [{ name, extensions: [extension] }],
            })
        } catch (err) {
            if (/cancel/i.test(String(err))) return null
            throw err
        }
        if (!picked) return null
        return Array.isArray(picked) ? picked[0] : picked
    }

    // Desktop only (§10). The fs scope is AppData-only, so a user-picked path
    // is refused for BOTH read and write until the app grants it. Android needs
    // nothing: its `content://` branch skips the scope check entirely.
    //
    // This is a per-FILE runtime grant, not a blanket `fs:scope: ["**"]`, which
    // would hand the frontend write access to the whole filesystem.
    const grantPickedPath = async (path) => {
        if (isMobile) return
        const { invoke } = await import('@tauri-apps/api/core')
        await invoke('grant_path', { path })
    }

    const handleExportProfile = async () => {
        if (bundleBusy) return
        setBundleNotice('')
        setBundleBusy('export')
        try {
            // Read the LIVE state, not storage: the user is exporting what is on
            // screen, and the board auto-save effect may lag a keystroke behind it.
            const { data: boardData, settings } = collectProfileForExport({
                characters: characterRecords, environmentSounds: environmentRecords, groups: groupRecords,
                hotkeys: hotkeyState.error ? undefined : refreshHotkeys(hotkeyState.payload, hotkeyTargetList),
                boxSize, backgroundSettings, charSectionIcon, envSectionIcon, deletedBuiltinGroups: activeGroupDeletions,
                parse: key => readProfileValue(activeProfileId, key),
            })

            const { bytes, manifest } = await exportBundle({
                profileId: activeProfileId,
                profileName: profileIndex.profiles.find(p => p.id === activeProfileId)?.name,
                data: boardData,
                settings,
                appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
                dataVersion: DATA_VERSION,
            })

            if (!isTauri) {
                const url = URL.createObjectURL(new Blob([assertUint8Array(bytes)], { type: 'application/octet-stream' }))
                const link = document.createElement('a')
                link.href = url
                link.download = bundleFileName(manifest.profile.name)
                document.body.appendChild(link)
                link.click()
                link.remove()
                // Give the browser time to consume the URL before releasing it.
                setTimeout(() => URL.revokeObjectURL(url), 60000)
                setBundleNotice(t('Download started for "{}": {} sound(s), {} uploaded file(s), {} KB. Check your browser\'s downloads for the saved file.',
                    manifest.profile.name, manifest.counts.sounds, manifest.counts.files, (bytes.length / 1024).toFixed(0)))
                return
            }

            const path = await pickSavePath(bundleFileName(
                profileIndex.profiles.find(p => p.id === activeProfileId)?.name
            ))
            if (!path) {
                setBundleNotice(t('Export cancelled, nothing was saved.'))
                return
            }

            const { writeFile, readFile } = await import('@tauri-apps/plugin-fs')
            await grantPickedPath(path)

            // A Uint8Array, always (§11 risk 8): a plain Array is coerced to a
            // comma-joined string by the desktop IPC layer and produces a file
            // ~3x too large with NO error.
            await runBundleStep(
                () => writeFile(path, assertUint8Array(bytes)),
                'Writing the bundle')

            // Read it back off disk rather than trusting the resolved promise -
            // that is the only check which catches a silently corrupt write.
            const onDisk = await runBundleStep(() => readFile(path), 'Reading the bundle back')
            if (onDisk.length !== bytes.length || onDisk[0] !== 0x50 || onDisk[1] !== 0x4b) {
                throw new BundleError('The file was written but does not look like a valid bundle. Check the destination is writable.', 'corrupt-write')
            }

            const size = (onDisk.length / 1024).toFixed(0)
            setBundleNotice(t('Exported "{}": {} sound(s), {} uploaded file(s), {} KB.',
                manifest.profile.name, manifest.counts.sounds, manifest.counts.files, size))
        } catch (err) {
            console.error('[profiles] export failed:', err)
            setBundleNotice(err instanceof BundleError
                ? err.message
                : t('Export failed: {}', err?.message || String(err)))
        } finally {
            setBundleBusy(null)
        }
    }

    const chooseProfileImport = async () => {
        setBundleNotice('')
        if (!isTauri) {
            webImportRef.current?.click()
            return
        }
        try {
            const path = await pickOpenPath()
            if (path) setProfileImport(path)
        } catch (error) {
            setBundleNotice(error.message || String(error))
        }
    }

    const handleImportProfile = async (selectedFile, importMode) => {
        setProfileImport(null)
        if (bundleBusy) return
        setBundleNotice('')

        // The merge preview and safety snapshot must include the latest edits.
        if (importMode === 'merge' && !flushCurrentProfile()) return

        setBundleBusy('import')
        try {
            let bytes
            if (isTauri) {
                const path = selectedFile
                const { readFile } = await import('@tauri-apps/plugin-fs')
                await grantPickedPath(path)
                bytes = await runBundleStep(() => readFile(path), 'Reading the bundle')
            } else {
                if (!selectedFile) return
                bytes = new Uint8Array(await runBundleStep(() => selectedFile.arrayBuffer(), 'Reading the bundle'))
            }

            if (importMode === 'merge') {
                const preview = previewMergeBundle(bytes, activeProfileId)
                const mergePreview = t('Merge preview (sounds and containers):\n{} added, {} updated, {} deleted.\n{} incoming sound(s) omitted because their uploads are missing.\n\nNewer live edits win. Deletions win for a matching record; restoring creates a new record. Equal timestamps use a deterministic tie-break; older untracked data uses epoch. Entry order may change. Settings and hotkeys stay local. A safety snapshot is taken first.\n\nMerge now?',
                    preview.added, preview.updated, preview.deleted, preview.dropped)
                if (!window.confirm(mergePreview)) {
                    setBundleNotice(t('Merge cancelled, nothing was changed.'))
                    return
                }
            }

            const report = await runBundleStep(() => importBundle(bytes, {
                mode: importMode,
                targetProfileId: activeProfileId,
                normalize: normalizeStoredData,
                dataVersion: DATA_VERSION,
            }), 'Importing the bundle')

            if (report.dropped.length > 0) {
                const names = report.dropped.slice(0, 3).map(d => d.name).join(', ')
                console.warn(`[profiles] import dropped ${report.dropped.length} unresolvable sound(s): ${names}`)
            }
            if (report.dataVersionSkew) {
                console.log(`[profiles] imported bundle from data version ${report.dataVersionSkew.bundle}, this build is ${report.dataVersionSkew.app}; it was migrated forward, not reset.`)
            }
            refreshProfiles()
        } catch (err) {
            console.error('[profiles] import failed:', err)
            setBundleNotice(err instanceof BundleError
                ? err.message
                : t('Import failed: {}', err?.message || String(err)))
        } finally {
            setBundleBusy(null)
        }
    }
    const isMobile = (() => {
        if (isTauri) {
            try { return platform() === 'android' || platform() === 'ios' } catch { return false }
        }
        return false
    })()
    const [isPanelOpen, setIsPanelOpen] = useState(false)
    const drawerRef = useRef(null)
    const drawerCloseButtonRef = useRef(null)

    const desktopTabBarRef = useRef(null)
    const [desktopTabBarScrollable, setDesktopTabBarScrollable] = useState(false)

    // Split-panel source pill rows get the same conditional themed scrollbar as
    // the single-view desktop tab bar (scrollbar only when the row overflows).
    const splitCharTabBarRef = useRef(null)
    const splitEnvTabBarRef = useRef(null)
    const [splitCharTabBarScrollable, setSplitCharTabBarScrollable] = useState(false)
    const [splitEnvTabBarScrollable, setSplitEnvTabBarScrollable] = useState(false)

    // Manage focus + focus trap while the mobile drawer is open
    useEffect(() => {
        if (!isPanelOpen) {
            return
        }
        const focusable = drawerRef.current?.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        const first = focusable && focusable[0]
        const last = focusable && focusable[focusable.length - 1]
        if (drawerCloseButtonRef.current) {
            drawerCloseButtonRef.current.focus()
        } else if (first) {
            first.focus()
        }
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsPanelOpen(false)
                return
            }
            if (e.key !== 'Tab' || !focusable || focusable.length === 0) {
                return
            }
            const focused = document.activeElement
            if (e.shiftKey) {
                if (focused === first || !drawerRef.current?.contains(focused)) {
                    e.preventDefault()
                    last.focus()
                }
            } else if (focused === last || !drawerRef.current?.contains(focused)) {
                e.preventDefault()
                first.focus()
            }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
            document.removeEventListener('keydown', onKeyDown)
        }
    }, [isPanelOpen])

    const [tabType, setTabType] = useState(defaultTab)
    const [activeTab, setActiveTab] = useState('')
    const [editMode, setEditMode] = useState(false)
    const [draggedSoundId, setDraggedSoundId] = useState(null)
    const dragRef = useRef(null)
    useEffect(() => () => dragRef.current?.cancel?.(), [])
    useEffect(() => { if (!editMode) dragRef.current?.cancel?.() }, [editMode])
    const [reorderAnimationEnabled, setReorderAnimationEnabled] = useState(readReorderAnimation)
    const reorderRects = useRef(null)
    useLayoutEffect(() => {
        const before = reorderRects.current
        reorderRects.current = null
        if (!before || !reorderAnimationEnabled) return
        for (const [element, rect] of before) {
            if (!element.isConnected) continue
            const after = element.getBoundingClientRect()
            const dx = rect.left - after.left, dy = rect.top - after.top
            if (Math.abs(dx) + Math.abs(dy) < 1) continue
            element.animate([
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: 'translate(0, 0)' }
            ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
        }
    })
    const [audioEnabled, setAudioEnabled] = useState(false)
    const [masterVolume, setMasterVolume] = useState(1.0)
    const [soundInstances, setSoundInstances] = useState({})
    const audioElementsRef = useRef(new Map())
    const [playbackRequests] = useState(createPlaybackRequests)
    const objectUrlCache = useRef(new Map())
    const objectUrlsActive = useRef(true)

    // Stop all audio and clear resources when the app unmounts (prevents
    // ghost sounds / leaked timers on hot reload in dev).
    useEffect(() => {
        objectUrlsActive.current = true
        return () => {
            objectUrlsActive.current = false
            audioElementsRef.current.forEach((audio) => {
                if (!audio) {
                    return
                }
                audio.stopped = true
                if (audio.fadeInInterval) {
                    clearInterval(audio.fadeInInterval)
                }
                if (audio.fadeOutInterval) {
                    clearInterval(audio.fadeOutInterval)
                }
                if (audio.loopWatch) {
                    clearInterval(audio.loopWatch)
                    audio.loopWatch = null
                }
                if (audio.timer) {
                    clearTimeout(audio.timer)
                }
                audio.volume = 0
                audio.pause()
                audio.currentTime = 0
                try {
                    audio.removeAttribute('src')
                    audio.load()
                } catch {
                    // Ignore cleanup errors
                }
            })
            audioElementsRef.current.clear()
            objectUrlCache.current.forEach(url => URL.revokeObjectURL(url))
            objectUrlCache.current.clear()
        }
    }, [])

    // Split View & Active Tab States
    const [isSplitView, setIsSplitView] = useState(false)
    const [activeCharacterId, setActiveCharacterId] = useState('')
    const [activeEnvironmentId, setActiveEnvironmentId] = useState('')
    const [activeGroupId, setActiveGroupId] = useState('')
    const [groupSelections, setGroupSelections] = useState({})

    // Split-view per-panel selection. Each panel (Characters/Environment) keeps
    // its own independent selection so the two panels never clobber each other,
    // and so they don't interfere with the single-tab character/env/group state.
    // A selection is either a top-level item {kind:'top', id} or a group item
    // {kind:'group', groupId, itemId}.
    const [splitCharSelection, setSplitCharSelection] = useState(null)
    const [splitEnvSelection, setSplitEnvSelection] = useState(null)

    // Which "source" each split panel is showing: 'top' (top-level members) or a
    // group id (that group's members). Mirrors the single-view sidebar tabs.
    const [splitCharSource, setSplitCharSource] = useState('top')
    const [splitEnvSource, setSplitEnvSource] = useState('top')

    // When a modal (sound/category/character add or edit) is opened from split
    // view targeting a group item, this holds that group so the shared form
    // submit/delete handlers route into the right group instead of the
    // single-tab activeGroup. Cleared after the modal closes.
    const [groupModalTargetId, setGroupModalTargetId] = useState(null)

    // When opening the sound modal from a split-view group item, this captures
    // the exact group + container so add/update sounds route into it.
    const [splitSoundTarget, setSplitSoundTarget] = useState(null)

    // When renaming a group character/category from split view, this holds the
    // owning group so the shared character/category form submit routes correctly.
    const [groupEditTargetId, setGroupEditTargetId] = useState(null)

    // When deleting a group character/category from split view, this holds the
    // owning group so the delete-confirm modal routes correctly.
    const [pendingDeleteGroupId, setPendingDeleteGroupId] = useState(null)

    // Desktop group bar: show a themed scrollbar only when the horizontal tab
    // bar overflows (otherwise there's no hint that it's scrollable).
    // Re-measures whenever groups change or the split view toggles (which
    // unmounts/remounts the bar).
    useEffect(() => {
        const bar = desktopTabBarRef.current
        if (!bar) {
            return
        }
        const update = () => {
            setDesktopTabBarScrollable(bar.scrollWidth > bar.clientWidth)
        }
        update()
        const observer = new ResizeObserver(update)
        observer.observe(bar)
        window.addEventListener('resize', update)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', update)
        }
    }, [groups, isSplitView])

    // Same conditional-scrollbar behavior for the split-panel source pill rows.
    useEffect(() => {
        const bars = [splitCharTabBarRef.current, splitEnvTabBarRef.current]
        const sets = [setSplitCharTabBarScrollable, setSplitEnvTabBarScrollable]
        const update = () => {
            if (bars[0]) sets[0](bars[0].scrollWidth > bars[0].clientWidth)
            if (bars[1]) sets[1](bars[1].scrollWidth > bars[1].clientWidth)
        }
        update()
        const observer = new ResizeObserver(update)
        bars.forEach(bar => { if (bar) observer.observe(bar) })
        window.addEventListener('resize', update)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', update)
        }
    }, [groups, isSplitView])

    // Keep split-view selections valid: drop a selection when its item is gone
    // (items can be deleted from the Groups tab), and clear the group-modal
    // target when split view is turned off.
    useEffect(() => {
        if (splitCharSelection?.kind === 'top' && !characters.some(c => c.id === splitCharSelection.id)) {
            setSplitCharSelection(null)
        }
        if (splitCharSelection?.kind === 'group') {
            const group = groups.find(g => g.id === splitCharSelection.groupId)
            const valid = group && (group.characters || []).some(ch => ch.id === splitCharSelection.itemId)
            if (!valid) setSplitCharSelection(null)
        }
        if (splitEnvSelection?.kind === 'top' && !environmentSounds.some(e => e.category === splitEnvSelection.id)) {
            setSplitEnvSelection(null)
        }
        if (splitEnvSelection?.kind === 'group') {
            const group = groups.find(g => g.id === splitEnvSelection.groupId)
            const valid = group && (group.categories || []).some(cat => cat.category === splitEnvSelection.itemId)
            if (!valid) setSplitEnvSelection(null)
        }
        // Keep each panel's active source valid: reset to 'top' when the source
        // group is deleted or switches to the panel's opposite mode.
        if (splitCharSource !== 'top') {
            const group = groups.find(g => g.id === splitCharSource)
            if (!group || group.mode !== 'characters') setSplitCharSource('top')
        }
        if (splitEnvSource !== 'top') {
            const group = groups.find(g => g.id === splitEnvSource)
            if (!group || (group.mode || 'environment') === 'characters') setSplitEnvSource('top')
        }
    }, [splitCharSelection, splitEnvSelection, splitCharSource, splitEnvSource, characters, environmentSounds, groups])

    // Switch the top-level tab (Characters/Environment/Groups) while preserving
    // each tab's own last selection. The per-tab selections live in
    // activeCharacterId / activeEnvironmentId / activeGroupId regardless of
    // view mode, so toggling between tabs no longer clobbers the user's chosen item.
    const switchTab = (type) => {
        const fromType = tabType === 'characters' ? 'characters' : tabType === 'environment' ? 'environment' : 'groups'
        const fromTarget = fromType === 'characters' ? characters : fromType === 'environment' ? environmentSounds : groups
        if (fromTarget.some(item => item.id === activeTab || item.category === activeTab)) {
            if (fromType === 'characters') setActiveCharacterId(activeTab)
            else if (fromType === 'environment') setActiveEnvironmentId(activeTab)
            else setActiveGroupId(activeTab)
        }

        setTabType(type)

        if (type === 'characters') {
            const isStillValid = characters.some(c => c.id === activeCharacterId)
            setActiveTab(isStillValid ? activeCharacterId : (characters[0]?.id || ''))
        } else if (type === 'environment') {
            const isStillValid = environmentSounds.some(e => e.category === activeEnvironmentId)
            setActiveTab(isStillValid ? activeEnvironmentId : (environmentSounds[0]?.category || ''))
        } else {
            const isStillValid = groups.some(g => g.id === activeGroupId)
            setActiveTab(isStillValid ? activeGroupId : (groups[0]?.id || ''))
        }
    }

    // Select an item from the current list, remembering it in the per-tab state
    // so the selection survives switching tabs (and later switching back).
    const selectItem = (type, id) => {
        setActiveTab(id)
        if (type === 'characters') setActiveCharacterId(id)
        else if (type === 'environment') setActiveEnvironmentId(id)
        else setActiveGroupId(id)
    }

    // Jump straight to a specific custom group from the rail: save the current
    // tab's selection, then switch to the groups tab and select that group.
    const selectGroup = (groupId) => {
        const fromType = tabType === 'characters' ? 'characters' : tabType === 'environment' ? 'environment' : 'groups'
        const fromTarget = fromType === 'characters' ? characters : fromType === 'environment' ? environmentSounds : groups
        if (fromTarget.some(item => item.id === activeTab || item.category === activeTab)) {
            if (fromType === 'characters') setActiveCharacterId(activeTab)
            else if (fromType === 'environment') setActiveEnvironmentId(activeTab)
            else setActiveGroupId(activeTab)
        }
        setTabType('groups')
        setActiveTab(groupId)
        setActiveGroupId(groupId)
    }

    // Modal and form states
    const [showSoundModal, setShowSoundModal] = useState(false)
    const [pendingIconFile, setPendingIconFile] = useState(null)
    useEffect(() => {
        if (!showSoundModal) { setPendingIconFile(null); setBundleChildEditor(null) }
    }, [showSoundModal])
    const [editingSound, setEditingSound] = useState(null)
    const [bundleEditor, setBundleEditor] = useState(null)
    const [bundleChildEditor, setBundleChildEditor] = useState(null)
    const [playbackNotice, setPlaybackNotice] = useState('')
    const [pendingBundles, setPendingBundles] = useState({})
    const [soundFormData, setSoundFormData] = useState({
        name: '',
        type: '',
        icon: '',
        file: '',
        files: [],
        randomPlay: false,
        color: '#84cc16',
        brightness: 1,
        loop: false,
        glowEnabled: false,
            glowColor: '#84cc16',
        glowProminence: 0.5,
        volume: 1
    })
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [itemToDelete, setItemToDelete] = useState(null)
    const [deleteType, setDeleteType] = useState('')

    // Character management states
    const [showCharacterModal, setShowCharacterModal] = useState(false)
    const [editingCharacter, setEditingCharacter] = useState(null)
    const [characterFormData, setCharacterFormData] = useState({
        name: '',
        icon: ''
    })

    // Category management states
    const [showCategoryModal, setShowCategoryModal] = useState(false)
    const [editingCategory, setEditingCategory] = useState(null)
    const [categoryFormData, setCategoryFormData] = useState({
        name: '',
        icon: ''
    })

    // Move / Copy sound states. moveCopySource is the container ref the card was
    // rendered from - the card knows its own container, so only the destination
    // needs resolving.
    const [showMoveCopyModal, setShowMoveCopyModal] = useState(false)
    const [moveCopySoundId, setMoveCopySoundId] = useState(null)
    const [moveCopySource, setMoveCopySource] = useState(null)
    const [moveCopyScope, setMoveCopyScope] = useState('sound')
    const [transferError, setTransferError] = useState('')
    const [dropTrayOpen, setDropTrayOpen] = useState(false)
    const transferBoardRef = useRef(null)
    transferBoardRef.current = { characters, environmentSounds, groups }

    // When a split-view-targeted modal closes, drop the group-modal target so it
    // doesn't leak into subsequent single-tab operations.
    useEffect(() => {
        if (!groupModalTargetId && !splitSoundTarget) return
        if (!showSoundModal && !bundleEditor && !showCharacterModal && !showCategoryModal && !showMoveCopyModal) {
            setGroupModalTargetId(null)
            setSplitSoundTarget(null)
        }
    }, [groupModalTargetId, splitSoundTarget, showSoundModal, bundleEditor, showCharacterModal, showCategoryModal, showMoveCopyModal])

    // Group management states
    const [showGroupModal, setShowGroupModal] = useState(false)
    const [editingGroup, setEditingGroup] = useState(null)
    const [groupFormData, setGroupFormData] = useState({
        name: '',
        icon: ''
    })

    // Settings modal state
    const [settingsSection, setSettingsSection] = useState('General')
    const [hotkeyDraft, setHotkeyDraft] = useState(null)
    const [showSettingsModal, setShowSettingsModal] = useState(false)
    const [showHelpGuide, setShowHelpGuide] = useState(false)
    const [showAboutModal, setShowAboutModal] = useState(false)
    const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [backgroundSettings, setBackgroundSettings] = useState({
        type: 'color',
        theme: 'default',
        color: '#84cc16',
        imageFile: null,
        imagePreview: '',
        isLoading: false
    })
    const backgroundSettingsRef = useRef(backgroundSettings)

    // Box size state, persisted per profile
    const [boxSize, setBoxSize] = useState(() => {
        const savedBoxSize = readProfileValue(activeProfileId, 'boxSize')
        const parsed = savedBoxSize ? parseFloat(savedBoxSize) : NaN
        if (Number.isFinite(parsed)) return Math.min(2, Math.max(0.5, parsed))
        return isMobile && platform() === 'android' ? 0.9 : 1.0
    })

    // Draft text for the box-size number input so multi-digit values can be typed freely
    const [boxSizeInput, setBoxSizeInput] = useState(() => Math.round(boxSize * 100).toString())
    const [boxSizeFocused, setBoxSizeFocused] = useState(false)

    useEffect(() => {
        if (!boxSizeFocused) {
            setBoxSizeInput(Math.round(boxSize * 100).toString())
        }
    }, [boxSize, boxSizeFocused])

    // Icons for the two built-in top-level collections (Characters / Environment),
    // stored as plain strings (emoji or Lucide name; '' = fallback User/Music).
    // Per profile: a section icon that leaked across profiles would look like a
    // data bug rather than a sync bug, which is exactly why it is easy to miss.
    const [charSectionIcon, setCharSectionIcon] = useState(() => readProfileValue(activeProfileId, 'ttrpg_characters_icon') || '')
    const [envSectionIcon, setEnvSectionIcon] = useState(() => readProfileValue(activeProfileId, 'ttrpg_environment_icon') || '')
    const updateCharSectionIcon = (value) => {
        setCharSectionIcon(value)
        writeProfileValue(activeProfileId, 'ttrpg_characters_icon', value)
    }
    const updateEnvSectionIcon = (value) => {
        setEnvSectionIcon(value)
        writeProfileValue(activeProfileId, 'ttrpg_environment_icon', value)
    }

    const [volumeInput, setVolumeInput] = useState(() => Math.round(masterVolume * 100).toString())
    const [volumeFocused, setVolumeFocused] = useState(false)

    useEffect(() => {
        if (!volumeFocused) {
            setVolumeInput(Math.round(masterVolume * 100).toString())
        }
    }, [masterVolume, volumeFocused])

    // Same focus-safe pattern for the sound modal's volume field, so the number
    // box can be cleared and retyped without the value snapping back mid-edit.
    const [soundVolumeInput, setSoundVolumeInput] = useState('100')
    const [soundVolumeFocused, setSoundVolumeFocused] = useState(false)

    useEffect(() => {
        if (!soundVolumeFocused) {
            setSoundVolumeInput(Math.round(normalizeSoundVolume(soundFormData.volume) * 100).toString())
        }
    }, [soundFormData.volume, soundVolumeFocused])

    const setSoundVolumePercent = (raw) => {
        const parsed = parseInt(raw, 10)
        if (Number.isNaN(parsed)) {
            return
        }
        setSoundFormData(prev => ({ ...prev, volume: Math.min(100, Math.max(0, parsed)) / 100 }))
    }

    // State for storing loaded image URLs
    const [loadedIcons, setLoadedIcons] = useState({})
    const [loadedFormIcon, setLoadedFormIcon] = useState('')
    const [tintedIcons, setTintedIcons] = useState({})
    const [tintedPreview, setTintedPreview] = useState('')

    // File upload states
    const [iconPreview, setIconPreview] = useState('')

    // Multiple file upload states
    const [audioFiles, setAudioFiles] = useState([])
    // Measured real length per file (storedName -> seconds), read from the
    // <audio> element's loadedmetadata. Never persisted - re-measured on open.
    // See FADE_SPEC §3: the hard part of this feature is already paid for by
    // the preview element the modal already renders.
    const [fileLengths, setFileLengths] = useState({})
    // Which file's timeline is being dragged, so the scrub follows the pointer
    // even after it leaves the bar (capture-based drag, per FADE_SPEC §5).
    const [timelineDrag, setTimelineDrag] = useState(null)

    // Use the same five-container traversal as profile export, including legacy
    // direct group sounds as well as group categories and characters.
    const iconSounds = useMemo(() => walkSoundContainers({ characters, environmentSounds, groups })
        .flatMap(container => container.sounds).filter(sound => !isSoundBundle(sound) || sound.iconDisplayName), [characters, environmentSounds, groups])

    // Load icons for sounds
    useEffect(() => {
        let cancelled = false
        const loadIcons = async () => {
            const newLoadedIcons = {}

            for (const sound of iconSounds) {
                if (cancelled) return
                if (sound.icon && !loadedIcons[sound.icon]) {
                    try {
                        const iconUrl = await getUploadedFile(sound.icon) || `/assets/${sound.icon}`
                        newLoadedIcons[sound.icon] = iconUrl
                    } catch (error) {
                        console.error('Failed to load icon:', sound.icon, error)
                        newLoadedIcons[sound.icon] = `/assets/${sound.icon}`
                    }
                }
            }

            if (!cancelled && Object.keys(newLoadedIcons).length > 0) {
                setLoadedIcons(prev => ({ ...prev, ...newLoadedIcons }))
            }
        }

        loadIcons()
        return () => { cancelled = true }
    }, [iconSounds])

    // Load form icon
    useEffect(() => {
        const loadFormIcon = async () => {
            if (soundFormData.icon && !iconPreview && !loadedFormIcon) {
                try {
                    const iconUrl = await getUploadedFile(soundFormData.icon) || `/assets/${soundFormData.icon}`
                    setLoadedFormIcon(iconUrl)
                } catch (error) {
                    console.error('Failed to load form icon:', soundFormData.icon, error)
                    setLoadedFormIcon(`/assets/${soundFormData.icon}`)
                }
            }
        }
        
        loadFormIcon()
    }, [soundFormData.icon, iconPreview])

    // Process recolored versions of icons whenever sounds, colors, or icons change
    useEffect(() => {
        let cancelled = false
        const processTints = async () => {
            const tasks = iconSounds.map(async (sound) => {
                if (cancelled) return
                if (!sound.icon || sound.color === '#84cc16') {
                    return
                }

                const key = `${sound.icon}|${sound.color || 'default'}|${sound.brightness || 1}`
                if (tintedIcons[key]) {
                    return
                }

                // Wait for upload resolution before tinting; an assets fallback can
                // otherwise win the cache race against the actual uploaded bytes.
                const sourceUrl = loadedIcons[sound.icon]
                if (!sourceUrl) return
                const tintedUrl = await recolorImageToColor(sourceUrl, sound.color, sound.brightness)
                if (!cancelled && tintedUrl) {
                    setTintedIcons(prev => ({ ...prev, [key]: tintedUrl }))
                }
            })

            await Promise.all(tasks)
        }

        processTints()
        return () => { cancelled = true }
    }, [iconSounds, loadedIcons])

    // Recolor the icon preview in the sound modal when the tint changes
    useEffect(() => {
        let cancelled = false

        const timer = setTimeout(async () => {
            const sourceUrl = iconPreview || loadedFormIcon || (soundFormData.icon ? `/assets/${soundFormData.icon}` : '')
            if (!sourceUrl || soundFormData.color === '#84cc16') {
                setTintedPreview('')
                return
            }

            const tintedUrl = await recolorImageToColor(sourceUrl, soundFormData.color, soundFormData.brightness)
            if (!cancelled && tintedUrl) {
                setTintedPreview(tintedUrl)
            }
        }, 120)

        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [iconPreview, loadedFormIcon, soundFormData.icon, soundFormData.color, soundFormData.brightness])

    // Migrate localStorage files to Tauri file system (only in Tauri environment)
    useEffect(() => {
        const migrateLocalStorageFiles = async () => {
            // Only run migration in Tauri environment
            if (!isTauri) {
                return
            }

            // Check if migration is needed
            const migrationKey = 'localStorageMigrationCompleted'
            if (localStorage.getItem(migrationKey)) {
                return // Migration already completed
            }

            try {
                console.log('Starting localStorage file migration...')
                let migratedCount = 0

                // Only this profile's web audio, and only under its own prefix.
                // The unprefixed `sound_file_*` keys were adopted into the
                // default profile by ensureProfileStore(), so sweeping the bare
                // prefix here would find nothing - and sweeping every profile
                // would move another profile's bytes into this one's directory.
                const scopedAudioPrefix = `profile:${activeProfileId}:sound_file_`
                for (const key of keysWithPrefix(scopedAudioPrefix)) {
                    const fileName = key.slice(scopedAudioPrefix.length)
                    const fileDataUrl = localStorage.getItem(key)

                    if (fileDataUrl) {
                        try {
                            // Convert data URL to blob
                            const response = await fetch(fileDataUrl)
                            const blob = await response.blob()

                            // Convert blob to array buffer
                            const arrayBuffer = await blob.arrayBuffer()
                            const uint8Array = new Uint8Array(arrayBuffer)

                            // Save to Tauri file system, under THIS profile's dir
                            const { writeFile, createDir, mkdir, exists, BaseDirectory } = await import('@tauri-apps/plugin-fs')
                            const uploadDir = getTauriUploadDir()
                            const storagePath = profileUploadPath(activeProfileId, fileName)
                            const dirExists = await exists(uploadDir, { baseDir: BaseDirectory.AppData })
                            if (!dirExists) {
                                try {
                                    if (mkdir) {
                                        await mkdir(uploadDir, { baseDir: BaseDirectory.AppData, recursive: true })
                                    } else {
                                        await createDir(uploadDir, { baseDir: BaseDirectory.AppData, recursive: true })
                                    }
                                } catch (dirErr) {
                                    console.warn('Directory creation note:', dirErr)
                                }
                            }
                            await writeFile(storagePath, uint8Array, { baseDir: BaseDirectory.AppData })

                            console.log(`Migrated file: ${fileName}`)
                            migratedCount++

                            // Remove from localStorage
                            localStorage.removeItem(key)
                        } catch (error) {
                            console.error(`Failed to migrate file ${fileName}:`, error)
                        }
                    }
                }
                
                console.log(`Migration completed. Migrated ${migratedCount} files.`)
                localStorage.setItem(migrationKey, 'true')
            } catch (error) {
                console.error('Migration failed:', error)
            }
        }
        
        migrateLocalStorageFiles()
    }, [])

    // Predefined themes
    const predefinedThemes = {
        'default': { name: t('Default'), primary: '#0f172a' },
        'forest': { name: t('Forest'), primary: '#0d350c' },
        'ocean': { name: t('Ocean'), primary: '#001d4c' },
        'fire': { name: t('Fire'), primary: '#991212' },
        'magic': { name: t('Magic'), primary: '#442981' },
        'gold': { name: t('Gold'), primary: '#8e5a02' }
    }



    // Get correct active IDs based on view mode
    const currentActiveCharId = isSplitView ? activeCharacterId : activeTab
    const currentActiveEnvId = isSplitView ? activeEnvironmentId : activeTab
    const currentActiveGroupId = isSplitView ? activeGroupId : activeTab

    // Get active character, environment category, or custom group
    const activeCharacter = characters.find(char => char.id === currentActiveCharId)
    const activeEnvironmentCategory = environmentSounds.find(cat => cat.category === currentActiveEnvId)
    const activeGroup = groups.find(group => group.id === currentActiveGroupId)
    const activeGroupCategory = groupSelections[currentActiveGroupId]?.category || ''
    const activeGroupCharacterId = groupSelections[currentActiveGroupId]?.characterId || ''
    const setGroupSelection = (field, value, groupId) => {
        if (!groupId) return
        setGroupSelections(previous => ({
            ...previous,
            [groupId]: { ...previous[groupId], [field]: value },
        }))
    }
    const setActiveGroupCategory = (value, groupId = activeGroup?.id) => setGroupSelection('category', value, groupId)
    const setActiveGroupCharacterId = (value, groupId = activeGroup?.id) => setGroupSelection('characterId', value, groupId)
    const activeGroupCategoryObj = (activeGroup?.categories || []).find(cat => cat.category === activeGroupCategory) || null
    const activeGroupCharacter = (activeGroup?.characters || []).find(c => c.id === activeGroupCharacterId) || null

    // Heading name + icon. The icon must come from the same entity as the name,
    // so it is resolved separately from the name rather than in one `||` chain -
    // otherwise a group's icon would show next to a character that has none.
    const activeHeadingEntity = activeCharacter
        || activeEnvironmentCategory
        || (activeGroup?.mode === 'characters' ? activeGroupCharacter : activeGroupCategoryObj)
    const activeHeadingName = activeCharacter
        ? activeCharacter.name
        : activeEnvironmentCategory?.category
            || (activeGroup?.mode === 'characters' ? activeGroupCharacter?.name : activeGroupCategoryObj?.category)
            || activeGroup?.name
    const activeHeadingIsCharacter = Boolean(activeCharacter
        || (activeGroup?.mode === 'characters' && activeGroupCharacter))
    const activeHeadingIcon = activeHeadingEntity?.icon || ''
    // A selected character/category keeps its own default (User / Music); with no
    // child selected the group itself is headed, so fall back to its first letter.
    const renderHeadingIcon = (size) => renderIcon(activeHeadingIcon, {
        size,
        fallback: activeHeadingEntity
            ? (activeHeadingIsCharacter
                ? <User size={size} className="shrink-0" />
                : <Music size={size} className="shrink-0" />)
            : <span className="text-xs font-semibold leading-none">{(activeGroup?.name?.charAt(0) || 'G').toUpperCase()}</span>
    })

    // Select a category inside the currently-open custom group (mirrors the
    // Environment tab's per-category selection).
    const selectGroupCategory = (categoryName) => {
        setActiveGroupCategory(categoryName)
    }

    // Select a character inside the currently-open custom group.
    const selectGroupCharacter = (characterId) => {
        setActiveGroupCharacterId(characterId)
    }

    const enableAudio = () => {
        setAudioEnabled(true)
    }

    const updateMasterVolume = (volume) => {
        const nowEnabled = audioEnabled || volume > 0

        setMasterVolume(volume)

        if (volume > 0 && !audioEnabled) {
            setAudioEnabled(true)
        }

        audioElementsRef.current.forEach((audio) => {
            if (audio && typeof audio.volume !== 'undefined') {
                // Each element carries its own sound's trim, so the target is
                // the master value times that sound's level - not the master
                // value alone. An element created before this existed has no trim
                // and falls back to 100%.
                const target = (nowEnabled ? volume : 0) * (audio._soundVolume ?? 1)
                // Keep _baseVolume in step. It is read back at loop re-entry, so
                // leaving it at its creation value would fade a looping sound back
                // down to the level it started at after a master change.
                audio._baseVolume = target
                rescaleAudioTarget(audio, target)
            }
        })
    }

    // Live per-sound level change from a card slider. Only touches instances of
    // this sound, and uses the same fade-preserving arithmetic as the master
    // slider. Deliberately not updateMasterVolume: that iterates every element
    // and scales by the master ratio, which is a different operation.
    const updateSoundVolume = (soundId, level) => {
        const soundVolume = normalizeSoundVolume(level)

        audioElementsRef.current.forEach((audio) => {
            if (!audio || audio._soundId !== soundId && audio._bundleId !== soundId) {
                return
            }

            if (audio._bundleId === soundId) audio._bundleVolume = soundVolume
            else audio._memberVolume = soundVolume
            audio._soundVolume = (audio._memberVolume ?? soundVolume) * (audio._bundleVolume ?? 1)
            const target = masterVolume * audio._soundVolume
            audio._baseVolume = target
            rescaleAudioTarget(audio, target)
        })
    }

    // Write a field onto one sound wherever it lives, in any of the five
    // container shapes. Sound ids are app-unique, so the first match wins and
    // there is no ambiguity to handle. Branches with no match keep their
    // identity, so only the slice actually holding the sound re-renders.
    const patchSoundById = (soundId, patch) => {
        const visit = (sound) => (sound.id === soundId ? { ...sound, ...patch } : sound)

        setCharacters(prev => mapSoundContainers(prev, visit))
        setEnvironmentSounds(prev => mapSoundContainers(prev, visit))
        setGroups(prev => mapSoundContainers(prev, visit))
    }

    // A card slider drag updates the UI and the audio on every pointermove, but
    // the persisted field is written once on commit. The auto-save effects are
    // undebounced and stringify the whole slice into localStorage synchronously,
    // so persisting per move would make dragging a 90-sound board stutter.
    // `null` means no drag in progress.
    const [cardVolumeDraft, setCardVolumeDraft] = useState(null)

    const previewCardVolume = (soundId, value) => {
        const level = normalizeSoundVolume(value)
        setCardVolumeDraft({ soundId, level })
        updateSoundVolume(soundId, level)
    }

    const commitCardVolume = (soundId, value) => {
        const level = normalizeSoundVolume(value)
        setCardVolumeDraft(null)
        patchSoundById(soundId, { volume: level })
        updateSoundVolume(soundId, level)
    }

    // ---------------------------------------------------------------------
    //  Sound priming
    //
    //  One-shot and session-only by design: nothing is persisted, so there is
    //  deliberately no localStorage key for it. A primed sound fires alongside
    //  the next trigger you play, then the whole set is consumed.
    // ---------------------------------------------------------------------
    const [primedSoundIds, setPrimedSoundIds] = useState(() => new Set())
    // The primed set is ALSO held in a ref, and the ref is the authority.
    // Reading it from state alone is not enough: a trigger captures the set
    // before any awaiting, and two triggers in the same tick (a fast double
    // click, or a click plus a hotkey) would both see the same closure value
    // and play the primes twice. State exists only to trigger the re-render.
    const primedRef = useRef(new Set())
    const [primeHistory, setPrimeHistory] = useState([])
    // Sounds that were consumed by the last trigger. Because the primed set is
    // gone by the time they play, this flash is the only record of what fired.
    const [firedPrimeIds, setFiredPrimeIds] = useState([])
    const primeFlashTimerRef = useRef(null)
    // The currently armed press-and-hold, if any.
    const primeHoldRef = useRef(null)
    // Set when a hold has already primed, so the click its release produces is
    // swallowed instead of also playing the sound.
    const suppressNextClickRef = useRef(false)

    useEffect(() => {
        return () => {
            if (primeFlashTimerRef.current) clearTimeout(primeFlashTimerRef.current)
            if (primeHoldRef.current?.timer) clearTimeout(primeHoldRef.current.timer)
        }
    }, [])

    const isPrimed = (soundId) => primedSoundIds.has(soundId)

    const updatePrimes = (next) => {
        const previous = primedRef.current
        setPrimeHistory(history => [...history, previous])
        primedRef.current = next
        setPrimedSoundIds(next)
    }

    // Priming is a toggle, so the second gesture un-primes. A Set needs a new
    // identity to re-render - never mutate it in place.
    const togglePrime = (soundId) => {
        if (editMode) return
        const next = new Set(primedRef.current)
        if (next.has(soundId)) {
            next.delete(soundId)
        } else {
            next.add(soundId)
        }
        updatePrimes(next)
    }

    // One-shot priming makes mis-primes likely, and un-priming them one card at
    // a time is a bad way to recover mid-session.
    const clearAllPrimes = () => {
        updatePrimes(new Set())
    }

    const undoPriming = () => {
        const restored = new Set([...primeHistory.at(-1)].filter(id => soundById.has(id)))
        primedRef.current = restored
        setPrimedSoundIds(restored)
        setPrimeHistory(history => history.slice(0, -1))
    }

    const flashFiredPrimes = (ids) => {
        if (!ids || ids.length === 0) return
        if (primeFlashTimerRef.current) clearTimeout(primeFlashTimerRef.current)
        setFiredPrimeIds(ids)
        primeFlashTimerRef.current = setTimeout(() => setFiredPrimeIds([]), PRIME_FLASH_MS)
    }

    const cancelPrimeHold = () => {
        const entry = primeHoldRef.current
        if (!entry) return
        if (entry.timer) clearTimeout(entry.timer)
        if (entry.detach) entry.detach()
        primeHoldRef.current = null
    }

    // Arms the press-and-hold used on touch (and on desktop, for consistency).
    // The move/end listeners go on the document rather than the card so that
    // dragging off the card still cancels, and so the card's own pointer
    // handlers stay untouched by this feature.
    const armPrimeHold = (soundId, event) => {
        if (editMode) return
        // Only the primary button arms the hold. A right-click arrives as a
        // pointerdown with button 2 AND as a contextmenu; arming on both would
        // toggle twice, and because priming is a toggle that un-primes - which
        // reads as "priming is broken".
        if (event.button !== 0) return
        cancelPrimeHold()
        // A new press is new intent, so click suppression left over from an
        // earlier hold must not swallow this press's click.
        suppressNextClickRef.current = false

        const entry = { soundId, startX: event.clientX, startY: event.clientY, timer: null }

        const moveHandler = (ev) => {
            const dx = ev.clientX - entry.startX
            const dy = ev.clientY - entry.startY
            if (Math.abs(dx) > PRIME_MOVE_CANCEL_PX || Math.abs(dy) > PRIME_MOVE_CANCEL_PX) {
                cancelPrimeHold()
            }
        }
        const endHandler = () => cancelPrimeHold()
        entry.detach = () => {
            document.removeEventListener('pointermove', moveHandler)
            document.removeEventListener('pointerup', endHandler)
            document.removeEventListener('pointercancel', endHandler)
        }

        entry.timer = setTimeout(() => {
            cancelPrimeHold()
            // Releasing now produces a click; it must not play the sound.
            suppressNextClickRef.current = true
            togglePrime(soundId)
        }, PRIME_HOLD_MS)

        primeHoldRef.current = entry
        document.addEventListener('pointermove', moveHandler)
        document.addEventListener('pointerup', endHandler)
        document.addEventListener('pointercancel', endHandler)
    }

    const toggleFullscreen = async () => {
        if (isTauri) {
            try {
                const { getCurrentWindow } = await import('@tauri-apps/api/window')
                const appWindow = getCurrentWindow()
                const currentlyFullscreen = await appWindow.isFullscreen()
                await appWindow.setFullscreen(!currentlyFullscreen)
                setIsFullscreen(!currentlyFullscreen)
            } catch (error) {
                console.error('Failed to toggle fullscreen:', error)
            }
        } else {
            // Fallback for web browser development
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => console.error(err))
                setIsFullscreen(true)
            } else {
                document.exitFullscreen()
                setIsFullscreen(false)
            }
        }
    }

    // Capture the exact destination when opening, including split-panel targets.
    // An empty group is not a sound container: only its categories/characters are.
    const getSoundDestination = (targetType = tabType, explicitTarget = null) => {
        const target = explicitTarget || (targetType === 'characters'
            ? { containerType: 'character', itemId: currentActiveCharId }
            : targetType === 'environment'
                ? { containerType: 'environment', itemId: currentActiveEnvId }
                : activeGroup?.mode === 'characters'
                    ? { containerType: 'groupCharacter', groupId: activeGroup?.id, itemId: activeGroupCharacterId }
                    : { containerType: 'group', groupId: activeGroup?.id, itemId: activeGroupCategory })
        const kind = target.containerType === 'group' ? 'groupCategory' : target.containerType
        const container = walkSoundContainers({ characters, environmentSounds, groups })
            .find(item => item.kind === kind && item.id === target.itemId && item.groupId === (target.groupId || null))
        if (!container) return null
        if (target.groupId) {
            const group = groups.find(item => item.id === target.groupId)
            if ((group?.mode === 'characters') !== (kind === 'groupCharacter')) return null
        }
        return target
    }
    const canAddSound = !!getSoundDestination()
    const soundDestinationHint = t(tabType === 'characters' || (tabType === 'groups' && activeGroup?.mode === 'characters')
        ? 'Add a character first to add sounds.'
        : 'Add a category first to add sounds.')

    const openAddSoundModal = (overrideType, explicitTarget = null) => {
        // Support overriding the tab type dynamically to handle asynchronous state issues in split view
        const targetTabType = typeof overrideType === 'string' ? overrideType : tabType
        const destination = getSoundDestination(targetTabType, explicitTarget)
        if (!destination) return
        setSplitSoundTarget(destination)
        const defaultLoop = targetTabType === 'environment' || targetTabType === 'groups'

        if (typeof overrideType === 'string') {
            setTabType(overrideType)
        }

        setSoundFormData({
            name: '',
            type: '',
            icon: '',
            iconDisplayName: '',
            file: '',
            files: [],
            color: '#84cc16',
            brightness: 1,
            loop: defaultLoop,
            randomPlay: false,
            glowEnabled: false,
            glowColor: '#84cc16',
            glowProminence: 0.5,
            volume: 1
        })
        setIconPreview('')

        setAudioFiles([])

        setEditingSound(null)
        setShowSoundModal(true)
    }

    const openEditSoundModal = async (sound) => {
        const loopValue = sound.loop !== undefined ? sound.loop : tabType === 'environment'
        // A legacy sound - every shipped ENVIRONMENT sound still uses the single
        // `file` field rather than `files[]` - would otherwise open with no file
        // rows at all, and no file rows means no fades and no Play Until,
        // because those are per-file controls. Synthesise the entry the legacy
        // shape implies, so a legacy sound is editable exactly like a modern
        // one (it carries no `storedName`: a bundled asset is not an upload).
        //
        // ONLY when the sound has no files[] at all. A sound that has both (the
        // legacy field AND the array, which is what a legacy sound becomes once
        // it has been saved) would otherwise get a SECOND row for the very same
        // file - one edited, one vanilla - and every save added another.
        const storedFiles = normalizeStoredFileList(sound.files || [])
        const legacyFile = storedFiles.length === 0 ? legacyFileEntry(sound.file) : null
        // One row per FILE, not per entry. A sound whose file list somehow
        // holds the same file twice (which is what an earlier save bug
        // produced) would otherwise open with two rows for one file - one
        // edited, one vanilla - and React would see two rows with the same
        // key. The first entry wins, because that is the one the user edited.
        const seenFiles = new Set()
        const normalizedFiles = storedFiles
            .concat(legacyFile ? [legacyFile] : [])
            .filter(file => {
                const identity = file.storedName || file.name
                if (seenFiles.has(identity)) return false
                seenFiles.add(identity)
                return true
            })

        setIconPreview('')

        if (normalizedFiles.length > 0) {
            const existingFiles = await Promise.all(normalizedFiles.map(async file => ({
                file: null,
                preview: await getUploadedFile(file.storedName || file.name) || `/assets/${file.displayName || file.name || file.url}`,
                name: file.name || file.storedName,
                // PROVENANCE, copied not derived: a bundled entry must not gain a
                // storedName, or editing the sound would turn its bundled file
                // into a fake upload and break the profile bundle export.
                storedName: file.storedName || '',
                displayName: file.displayName || file.name,
                url: file.url || file.storedName || file.name,
                // The per-file fade values travel with the entry, not off it, so
                // the modal must carry them or every edit would silently reset
                // them to 0.
                fadeIn: file.fadeIn ?? 0,
                fadeOut: file.fadeOut ?? 0,
                playUntil: file.playUntil ?? 0
            })))
            setAudioFiles(existingFiles)
        } else {
            setAudioFiles([])
        }

        if (sound.icon) {
            const iconUrl = await getUploadedFile(sound.icon) || `/assets/${sound.iconDisplayName || sound.icon}`
            setIconPreview(iconUrl)
        } else {
            setIconPreview('')
        }

        setSoundFormData({
            name: sound.name,
            type: soundDisplayType(sound.type, t),
            icon: sound.icon || '',
            // This field marks an UPLOAD to the bundle engine. Copy it only;
            // falling back to a bundled icon's filename breaks profile export.
            iconDisplayName: sound.iconDisplayName || '',
            file: sound.file || '',
            files: normalizedFiles,
            randomPlay: sound.randomPlay || false,
            color: sound.color || '#84cc16',
            brightness: sound.brightness || 1,
            loop: loopValue,
            glowEnabled: sound.glowEnabled || false,
            glowColor: soundGlowColor(sound),
            glowProminence: sound.glowProminence ?? 0.5,
            volume: normalizeSoundVolume(sound.volume)
        })
        setEditingSound(sound)
        setShowSoundModal(true)
    }

    const handleSoundFormChange = (e) => {
        const { name, value, type, checked } = e.target
        setSoundFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }))
    }

    const handleSoundFormSubmit = async (e) => {
        e.preventDefault()

        const hasFiles = audioFiles.length > 0 || soundFormData.files?.length > 0 || soundFormData.file
        if (!soundFormData.name.trim() || !hasFiles) {
            return
        }

        if (!editingSound && !getSoundDestination(tabType, splitSoundTarget)) return

        // Build the persisted file list from audioFiles as the single source of truth
        // so added/removed files during the modal session are never lost. The
        // per-file fade values ride along here; `length`/`error`/`preview` are
        // modal-only measurement state and are deliberately NOT persisted.
        const submitFiles = audioFiles.length > 0
            ? normalizeStoredFileList(audioFiles.map(f => ({
                name: f.name || f.storedName || f.url,
                // PROVENANCE, copied not derived. Inventing it here is what
                // turned every bundled file into a fake upload and broke the
                // profile bundle export for any sound the user had edited.
                storedName: f.storedName || '',
                url: f.url || f.storedName || f.name,
                displayName: f.displayName || f.name,
                fadeIn: f.fadeIn ?? 0,
                fadeOut: f.fadeOut ?? 0,
                playUntil: f.playUntil ?? 0
            })))
            : (soundFormData.files || [])

        const payload = { ...soundFormData, files: submitFiles }
        if (editingSound && payload.type === soundDisplayType(editingSound.type, t)) {
            payload.type = editingSound.type
        }

        // The legacy single-`file` field is superseded by the files[] array, so
        // it is dropped once the array exists. Keeping both meant the modal
        // synthesised a SECOND row for the same file on the next open - one
        // edited, one vanilla - and every save added another one, so the
        // sound's file list grew on every save. `file: undefined` is dropped
        // by JSON.stringify, so nothing is written at all.
        if (submitFiles.length > 0) {
            payload.file = undefined
        }

        if (editingSound) {
            if (bundleChildEditor) {
                bundleChildEditor.save(payload)
                setBundleChildEditor(null)
                setShowSoundModal(false)
                return
            }
            updateSound(editingSound.id, payload)
        } else {
            if (!addSound(payload)) return
        }

        // Commit the removals. A file that left the sound in this modal session
        // gives up its bytes NOW - when the change is actually saved - and only
        // if no OTHER sound still points at them. The edited sound is excluded
        // by id (its old list still names the file until the state lands), but
        // its SIBLINGS in the same container are counted: the copy feature puts
        // copies in one container sharing one storedName, and hiding them
        // deleted the bytes they still used, leaving a silent sound and a
        // profile bundle that refused to export.
        if (editingSound) {
            const submittedNames = new Set(submitFiles.map(f => f.storedName).filter(Boolean))
            const removedNames = (editingSound.files || [])
                .map(f => f.storedName)
                .filter(Boolean)
                .filter(name => !submittedNames.has(name))
            for (const name of removedNames) {
                await removeFileIfUnreferenced(name, null, editingSound.id)
            }
            // The same for a custom icon that was cleared or replaced.
            if (editingSound.icon && editingSound.icon !== payload.icon) {
                await removeFileIfUnreferenced(editingSound.icon, null, editingSound.id)
            }
        }

        setShowSoundModal(false)
    }

    const addSound = (newSoundData) => {
        if (!getSoundDestination(tabType, splitSoundTarget)) return false
        const newId = mintId('sound')
        const normalizedFiles = normalizeStoredFileList(newSoundData.files || [])

        const newSound = {
            id: newId,
            name: newSoundData.name,
            type: newSoundData.type || 'Sound',
            icon: newSoundData.icon,
            iconDisplayName: newSoundData.iconDisplayName || '',
            file: newSoundData.file,
            files: normalizedFiles,
            randomPlay: newSoundData.randomPlay || false,
            color: newSoundData.color,
            brightness: newSoundData.brightness || 1,
            glowEnabled: newSoundData.glowEnabled ?? false,
            glowColor: soundGlowColor(newSoundData),
            glowProminence: newSoundData.glowProminence ?? 0.5,
            loop: newSoundData.loop !== undefined ? newSoundData.loop : (tabType === 'environment' || tabType === 'groups'),
            // This object literal is an explicit allowlist: a field missing here is
            // dropped for every newly created sound, while edits survive it because
            // the edit path spreads. volume has to be listed here or every new sound
            // silently plays at 100%.
            //
            // ⚠️ fadeIn/fadeOut/playUntil are PER FILE and live in `files`, not on
            // the sound. They are normalised by normalizeStoredFileList above, so
            // a new sound's fades survive without being listed here (FADE_SPEC §4
            // row 1 was written before the fields moved onto the file entries).
            volume: normalizeSoundVolume(newSoundData.volume),
            ...(isSoundBundle(newSoundData) ? { kind: 'bundle', sounds: newSoundData.sounds || [], loop: false, type: 'Sound Bundle' } : {})
        }

        if (splitSoundTarget) {
            const targetId = splitSoundTarget.itemId
            if (splitSoundTarget.containerType === 'groupCharacter') {
                setGroups(prev => prev.map(group =>
                    group.id === splitSoundTarget.groupId
                        ? {
                            ...group,
                            characters: (group.characters || []).map(ch =>
                                ch.id === targetId
                                    ? { ...ch, sounds: [...(ch.sounds || []), newSound] }
                                    : ch
                            )
                        }
                        : group
                ))
            } else if (splitSoundTarget.containerType === 'group') {
                setGroups(prev => prev.map(group =>
                    group.id === splitSoundTarget.groupId
                        ? {
                            ...group,
                            categories: (group.categories || []).map(cat =>
                                cat.category === targetId
                                    ? { ...cat, sounds: [...(cat.sounds || []), newSound] }
                                    : cat
                            )
                        }
                        : group
                ))
            } else if (splitSoundTarget.containerType === 'character') {
                setCharacters(prev => prev.map(character =>
                    character.id === targetId
                        ? { ...character, sounds: [...(character.sounds || []), newSound] }
                        : character
                ))
            } else if (splitSoundTarget.containerType === 'environment') {
                setEnvironmentSounds(prev => prev.map(category =>
                    category.category === targetId
                        ? { ...category, sounds: [...(category.sounds || []), newSound] }
                        : category
                ))
            }
        } else if (tabType === 'characters' && activeCharacter) {
            setCharacters(prev => prev.map(character =>
                character.id === currentActiveCharId
                    ? { ...character, sounds: [...(character.sounds || []), newSound] }
                    : character
            ))
        } else if (tabType === 'environment' && activeEnvironmentCategory) {
            setEnvironmentSounds(prev => prev.map(category =>
                category.category === currentActiveEnvId
                    ? { ...category, sounds: [...(category.sounds || []), newSound] }
                    : category
            ))
        } else if (tabType === 'groups' && activeGroup) {
            if (activeGroup.mode === 'characters' && activeGroupCharacter) {
                setGroups(prev => prev.map(group =>
                    group.id === activeGroup.id
                        ? {
                            ...group,
                            characters: (group.characters || []).map(ch =>
                                ch.id === activeGroupCharacterId
                                    ? { ...ch, sounds: [...(ch.sounds || []), newSound] }
                                    : ch
                            )
                        }
                        : group
                ))
            } else if (activeGroupCategoryObj) {
                setGroups(prev => prev.map(group =>
                    group.id === activeGroup.id
                        ? {
                            ...group,
                            categories: (group.categories || []).map(cat =>
                                cat.category === activeGroupCategory
                                    ? { ...cat, sounds: [...(cat.sounds || []), newSound] }
                                    : cat
                            )
                        }
                        : group
                ))
            }
        } else {
            console.error('addSound: no target container for sound', newSound.name)
            return false
        }
        return true
    }

    const updateSound = (soundId, newSoundData) => {
        const normalizedFiles = normalizeStoredFileList(newSoundData.files || [])
        const updatedSound = {
            ...newSoundData,
            iconDisplayName: newSoundData.iconDisplayName || '',
            files: normalizedFiles,
            // Fades are per file and already normalised into `files`; the
            // sound-level duration/fadeIn/fadeOut fields are retired.
            loop: newSoundData.loop !== undefined ? newSoundData.loop : false,
            randomPlay: newSoundData.randomPlay || false,
            volume: normalizeSoundVolume(newSoundData.volume)
        }

        patchSoundById(soundId, updatedSound)
    }

    const moveSound = (draggedId, targetId, containerType, containerId, groupId = null, previewRects = null) => {
        if (!draggedId || !targetId || draggedId === targetId) {
            return
        }

        // Snapshot only on drop; pointer moves do not write state or storage.
        reorderRects.current = null
        if (reorderAnimationEnabled) {
            const elements = [...document.querySelectorAll('[data-sound-layout]')]
            elements.forEach(el => el.getAnimations().forEach(animation => animation.cancel()))
            reorderRects.current = previewRects || new Map(elements.map(el => [el, el.getBoundingClientRect()]))
        }
        const reorder = (list) => {
            const fromIndex = list.findIndex(sound => sound.id === draggedId)
            const toIndex = list.findIndex(sound => sound.id === targetId)
            if (fromIndex === -1 || toIndex === -1) {
                return list
            }
            const newList = [...list]
            const [moved] = newList.splice(fromIndex, 1)
            newList.splice(toIndex, 0, moved)
            return newList
        }

        if (containerType === 'character') {
            setCharacters(prev => prev.map(character =>
                character.id === containerId
                    ? { ...character, sounds: reorder(character.sounds || []) }
                    : character
            ))
        } else if (containerType === 'group') {
            const ownerGroupId = groupId || activeGroup?.id
            setGroups(prev => prev.map(group =>
                group.id === ownerGroupId
                    ? {
                        ...group,
                        categories: (group.categories || []).map(cat =>
                            cat.category === containerId
                                ? { ...cat, sounds: reorder(cat.sounds || []) }
                                : cat
                        )
                    }
                    : group
            ))
        } else if (containerType === 'groupCharacter') {
            const ownerGroupId = groupId || activeGroup?.id
            setGroups(prev => prev.map(group =>
                group.id === ownerGroupId
                    ? {
                        ...group,
                        characters: (group.characters || []).map(ch =>
                            ch.id === containerId
                                ? { ...ch, sounds: reorder(ch.sounds || []) }
                                : ch
                        )
                    }
                    : group
            ))
        } else {
            setEnvironmentSounds(prev => prev.map(category =>
                category.category === containerId
                    ? { ...category, sounds: reorder(category.sounds || []) }
                    : category
            ))
        }
    }

    // -------------------------------------------------------------------------
    // Container addressing (move / copy)
    //
    // A container is addressed by the same 4-tuple dragRef already carries:
    //   { containerType, containerId, groupId }
    //     character      -> containerId = character.id,     groupId = null
    //     environment    -> containerId = category NAME,   groupId = null
    //     group          -> containerId = category NAME,   groupId = owning group id
    //     groupCharacter -> containerId = character.id,     groupId = owning group id
    //     groupTop       -> containerId = group.id,         groupId = owning group id
    //
    // Categories have no id - identity is the display name - so containerId is a
    // name for both category shapes. groupId is never defaulted from activeGroup,
    // unlike moveSound: a cross-container operation cannot depend on which tab
    // happens to be open.
    //
    // `groupTop` is the vestigial top-level `groups[].sounds` array that addGroup
    // allocates and nothing populates. It is carried here so the walkers below are
    // total: they cannot silently miss a shape the codebase itself creates. It is
    // never offered as a picker target.
    // -------------------------------------------------------------------------

    const sameContainer = (a, b) =>
        !!a && !!b &&
        a.containerType === b.containerType &&
        a.containerId === b.containerId &&
        (a.groupId || null) === (b.groupId || null)

    // Every container that can hold a sound, flattened. Walks all FIVE shapes:
    // characters, environment categories, group categories, group characters and
    // the vestigial groups[].sounds. Order is fixed and matches transferContainers,
    // which relies on first-hit-wins being deterministic.
    const allSoundContainers = () => {
        const containers = []
        characters.forEach(character => {
            containers.push({
                containerType: 'character',
                containerId: character.id,
                groupId: null,
                label: character.name, icon: character.icon,
                sounds: character.sounds || []
            })
        })
        environmentSounds.forEach(category => {
            containers.push({
                containerType: 'environment',
                containerId: category.category,
                groupId: null,
                label: category.category, icon: category.icon,
                sounds: category.sounds || []
            })
        })
        groups.forEach(group => {
            ;(group.categories || []).forEach(cat => {
                containers.push({
                    containerType: 'group',
                    containerId: cat.category,
                    groupId: group.id, groupName: group.name, groupIcon: group.icon,
                    label: cat.category, icon: cat.icon,
                    sounds: cat.sounds || []
                })
            })
            ;(group.characters || []).forEach(ch => {
                containers.push({
                    containerType: 'groupCharacter',
                    containerId: ch.id,
                    groupId: group.id, groupName: group.name, groupIcon: group.icon,
                    label: ch.name, icon: ch.icon,
                    sounds: ch.sounds || []
                })
            })
            containers.push({
                containerType: 'groupTop',
                containerId: group.id,
                groupId: group.id,
                label: group.name, icon: group.icon,
                sounds: group.sounds || []
            })
        })
        return containers
    }

    // id -> sound, for resolving the primed set back to objects when it fires.
    // Built from allSoundContainers() so all FIVE container shapes are covered;
    // a hand-rolled walker over the four "real" ones silently misses sounds.
    const soundById = useMemo(() => {
        const map = new Map()
        allSoundContainers().forEach(container => {
            container.sounds.forEach(sound => {
                if (sound && sound.id && !map.has(sound.id)) map.set(sound.id, sound)
            })
        })
        return map
    }, [characters, environmentSounds, groups])

    const bundleSoundIndex = useMemo(() => soundIndex(allSoundContainers()), [characters, environmentSounds, groups])

    const openNewSoundBundle = ref => {
        setSplitSoundTarget({ containerType: ref.containerType, itemId: ref.containerId, groupId: ref.groupId || null })
        setBundleEditor({ id: mintId('bundle'), kind: 'bundle', name: '', type: 'Sound Bundle',
            icon: 'Music2', color: '#84cc16', brightness: 1, volume: 1, loop: false, sounds: [] })
    }
    const saveSoundBundle = (bundle, changes) => {
        const index = soundIndex(allSoundContainers())
        changes = { ...changes }
        for (const member of liveBundleMembers(bundle)) {
            const original = member.linkSyncId && index.bySync.get(member.linkSyncId)
            if (original) changes[original.id] = { ...changes[original.id], bundleLinkKey: original.bundleLinkKey || member.linkSyncId }
        }
        for (const id of Object.keys(changes)) if (!index.byId.has(id)) throw new Error('A linked sound was removed while you were editing. Reopen the bundle and try again.')
        if (!bundleEditor.syncId && !getSoundDestination(tabType, splitSoundTarget)) throw new Error('Choose a destination for this bundle.')
        const patch = sound => sound.id === bundle.id ? { ...sound, ...bundle } : changes[sound.id] ? { ...sound, ...changes[sound.id] } : sound
        setCharacters(previous => mapSoundContainers(previous, patch))
        setEnvironmentSounds(previous => mapSoundContainers(previous, patch))
        setGroups(previous => mapSoundContainers(previous, patch))
        if (!bundleEditor.syncId) addSound(bundle)
        for (const [id, fields] of Object.entries(changes)) if ('volume' in fields) updateSoundVolume(id, fields.volume)
        for (const member of liveBundleMembers(bundle)) if (!member.linkSyncId) updateSoundVolume(member.id, member.volume)
        updateSoundVolume(bundle.id, bundle.volume)
        setBundleEditor(null)
    }

    // -- File ownership ------------------------------------------------------
    //
    // Copy shares the source's audio reference, so two sounds can legitimately
    // name the same storedName. Before that, every storedName had exactly one
    // owner, which is why container deletion could remove files unconditionally.
    //
    // It can no longer. Deleting the container that holds the original would
    // otherwise delete the bytes the copy is still pointing at: the card stays,
    // the play button goes quiet, and nothing warns the user.
    //
    // This guard fails safe by construction - it can only ever PREVENT a delete,
    // so the worst outcome is an orphaned file (wasted bytes, recoverable) rather
    // than silent audio loss. That asymmetry is the whole argument for shipping it.

    const soundReferencesFile = (sound, storedName) =>
        (sound.files || []).some(file => (file.storedName || file.name || file.url) === storedName) ||
        // A custom icon is a stored file too, and dies by the identical mechanism.
        // Safe to compare against emoji/lucide names: they never equal a
        // storedName, which always carries the `icon_<rand>_<name>` shape.
        sound.icon === storedName ||
        isSoundBundle(sound) && liveBundleMembers(sound).some(member => soundReferencesFile(member, storedName))

    // `excludeRef` is the container whose claim on the file is ending, so its own
    // sounds do not count as "somewhere else". A whole group is excluded with a
    // 'groupTop' ref, which covers every category and character inside it.
    const isExcludedContainer = (container, excludeRef) => {
        if (!excludeRef) return false
        if (excludeRef.builtinSection) return container.containerType === excludeRef.builtinSection && !container.groupId
        if (sameContainer(container, excludeRef)) return true
        return excludeRef.containerType === 'groupTop' && container.groupId === excludeRef.containerId
    }

    // `excludeSoundId` is the ONE sound whose claim is ending. It is the right
    // granularity for a file removed in the edit modal: the sound being edited
    // still lists the file until it is saved, so it has to be ignored - but its
    // SIBLINGS in the same container must NOT be. The copy feature puts copies
    // of a sound in the SAME container, sharing one storedName, and excluding
    // the whole container hid them: removing a file from one copy deleted the
    // bytes the other copies still pointed at, leaving a sound whose audio was
    // gone - silent, and a profile bundle that refused to export.
    const isFileReferencedElsewhere = (storedName, excludeRef, excludeSoundId) => {
        if (!storedName) return false
        return allSoundContainers().some(container =>
            !isExcludedContainer(container, excludeRef) &&
            container.sounds.some(sound =>
                sound.id !== excludeSoundId &&
                soundReferencesFile(sound, storedName))
        )
    }

    const removeFileIfUnreferenced = (storedName, excludeRef, excludeSoundId) => {
        if (!storedName) return
        if (isFileReferencedElsewhere(storedName, excludeRef, excludeSoundId)) return
        return removeUploadedFile(storedName)
    }

    // Stop playback and release every file the given sounds reference, skipping
    // anything another sound still points at. Names are de-duplicated because two
    // sounds in one container can share a file (copy within a container).
    const removeContainerFiles = (sounds, excludeRef) => {
        const names = new Set()
        ;(sounds || []).forEach(sound => {
            stopSoundInstances(sound.id)
            if (isSoundBundle(sound)) removeContainerFiles(liveBundleMembers(sound), excludeRef)
            ;(sound.files || []).forEach(file => names.add(file.storedName || file.name || file.url))
            if (sound.icon) names.add(sound.icon)
        })
        names.forEach(name => removeFileIfUnreferenced(name, excludeRef))
    }

    // Copy naming. `Fireball` -> `Fireball (copy)` -> `Fireball (copy 2)`, taking
    // the first free suffix IN THE DESTINATION ONLY. The same name legitimately
    // exists in several containers already - that is the point of copying - so a
    // global uniqueness check would walk to `Fireball (copy 97)`.
    // Every transfer is calculated before touching state. These three setters
    // share one React commit and the atomic board save, including destination creation.
    const commitTransfer = request => {
        try {
            const result = applyTransfer(transferBoardRef.current, request, { mint: mintId })
            setCharacters(result.board.characters)
            setEnvironmentSounds(result.board.environmentSounds)
            setGroups(result.board.groups)
            // A moved wrapper is no longer at its old selection. Keep the same
            // container visible at its new location; copies leave the source open.
            if (request.scope === 'container' && request.mode === 'move') {
                const ref = result.destinationRef
                const character = ['character', 'groupCharacter'].includes(ref.containerType)
                const root = !ref.groupId
                setTabType(root ? (character ? 'characters' : 'environment') : 'groups')
                setActiveTab(root ? ref.containerId : ref.groupId)
                if (character) setActiveCharacterId(ref.containerId)
                else setActiveEnvironmentId(ref.containerId)
                if (!root) {
                    setActiveGroupId(ref.groupId)
                    if (character) setActiveGroupCharacterId(ref.containerId, ref.groupId)
                    else setActiveGroupCategory(ref.containerId, ref.groupId)
                }
                const selection = root ? { kind: 'top', id: ref.containerId }
                    : { kind: 'group', groupId: ref.groupId, itemId: ref.containerId }
                if (character) { setSplitCharSource(root ? 'top' : ref.groupId); setSplitCharSelection(selection) }
                else { setSplitEnvSource(root ? 'top' : ref.groupId); setSplitEnvSelection(selection) }
            }
            setTransferError('')
            return true
        } catch (error) {
            setTransferError(error.message)
            return false
        }
    }

    const transferSound = (soundId, targetRef, mode, sourceRef = null) => {
        const source = sourceRef || transferContainers(transferBoardRef.current)
            .find(row => row.sounds.some(sound => sound.id === soundId))?.ref
        return commitTransfer({ source, target: targetRef, mode, scope: 'sound', soundId })
    }

    const openMoveCopyModal = (sound, containerType, containerId, splitTarget = null) => {
        setMoveCopySoundId(sound.id)
        setMoveCopySource({ containerType, containerId, groupId: splitTarget?.groupId || null })
        setMoveCopyScope('sound')
        setTransferError('')
        setShowMoveCopyModal(true)
    }

    const openContainerTransfer = ref => {
        setMoveCopySoundId(null)
        setMoveCopySource(ref)
        setMoveCopyScope('sounds')
        setTransferError('')
        setIsPanelOpen(false)
        setShowMoveCopyModal(true)
    }

    const closeMoveCopyModal = () => {
        setShowMoveCopyModal(false)
        setMoveCopySoundId(null)
        setMoveCopySource(null)
        setTransferError('')
    }

    const handleMoveCopyTransfer = (target, mode, create = null) => {
        if (commitTransfer({ source: moveCopySource, target, mode, create,
            scope: moveCopyScope, soundId: moveCopySoundId })) closeMoveCopyModal()
    }

    const activeTransferRef = activeCharacter
        ? { containerType: 'character', containerId: activeCharacter.id, groupId: null }
        : activeEnvironmentCategory
            ? { containerType: 'environment', containerId: activeEnvironmentCategory.category, groupId: null }
            : activeGroup?.mode === 'characters' && activeGroupCharacter
                ? { containerType: 'groupCharacter', containerId: activeGroupCharacter.id, groupId: activeGroup.id }
                : activeGroupCategoryObj
                    ? { containerType: 'group', containerId: activeGroupCategoryObj.category, groupId: activeGroup.id }
                    : null
    const renderPrimeButton = (sounds, label) => {
        if (editMode) return null
        const ids = (sounds || []).filter(sound => !sound.deletedAt).map(sound => sound.id)
        if (!ids.length) return null
        return (
            <button type="button" disabled={ids.every(isPrimed)}
                onClick={() => updatePrimes(new Set([...primedRef.current, ...ids]))}
                className="min-h-[44px] px-2 rounded-lg bg-dark-700 text-xs text-amber-400 disabled:opacity-50 shrink-0">
                {label}
            </button>
        )
    }

    const renderUndoPriming = () => primeHistory.length > 0 && !editMode && (
        <button type="button" onClick={undoPriming} aria-label={t("Undo priming")} title={t("Undo priming")}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-dark-700 text-amber-400">
            <Undo2 size={18} />
        </button>
    )

    const renderTransferButton = ref => editMode && ref && (
        <>
        <button type="button" data-add-bundle title={t("Add Sound Bundle")} onClick={() => openNewSoundBundle(ref)}
            className="min-h-[44px] shrink-0 rounded-lg bg-dark-700 px-2 text-xs text-lime-400 hover:bg-dark-600">{t("+ Bundle")}</button>
        <button type="button" data-transfer-current data-transfer-container={JSON.stringify(ref)}
            title={t("Move or Copy Container")} aria-label={t("Move or Copy Container")}
            onClick={() => openContainerTransfer(ref)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-dark-700 text-lime-400 hover:bg-dark-600 shrink-0">
            <ArrowRightLeft size={16} />
        </button>
        </>
    )
    // Esc closes the picker. Registered in the capture phase so it runs before the
    // drawer's own Escape handler (App.jsx:722, bubble phase on document): stopping
    // propagation here means the event never reaches the drawer, so on mobile a
    // single Esc dismisses the picker and not the drawer behind it.
    useEffect(() => {
        if (!showMoveCopyModal) {
            return
        }
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                closeMoveCopyModal()
            }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
            document.removeEventListener('keydown', onKeyDown, true)
        }
    }, [showMoveCopyModal])

    const deleteSound = (soundId) => {
        stopSoundInstances(soundId)

        const isCharacterSound = characters.some(character =>
            (character.sounds || []).some(sound => sound.id === soundId)
        )

        if (isCharacterSound) {
            setCharacters(prev => prev.map(character =>
                (character.sounds || []).some(sound => sound.id === soundId)
                    ? {
                        ...character,
                        sounds: (character.sounds || []).filter(sound => sound.id !== soundId)
                    }
                    : character
            ))
        } else {
            const isGroupSound = groups.some(group =>
                (group.categories || []).some(cat =>
                    (cat.sounds || []).some(sound => sound.id === soundId)
                ) || (group.characters || []).some(ch =>
                    (ch.sounds || []).some(sound => sound.id === soundId)
                )
            )
            if (isGroupSound) {
                setGroups(prev => prev.map(group => ({
                    ...group,
                    categories: (group.categories || []).map(cat => ({
                        ...cat,
                        sounds: (cat.sounds || []).filter(sound => sound.id !== soundId)
                    })),
                    characters: (group.characters || []).map(ch => ({
                        ...ch,
                        sounds: (ch.sounds || []).filter(sound => sound.id !== soundId)
                    }))
                })))
            } else {
                setEnvironmentSounds(prev => prev.map(category => ({
                    ...category,
                    sounds: (category.sounds || []).filter(sound => sound.id !== soundId)
                })))
            }
        }
    }

    const handleDeleteSound = (soundId) => {
        setItemToDelete(soundId)
        setDeleteType('sound')
        setShowDeleteConfirm(true)
    }

    const confirmDelete = () => {
        if (!itemToDelete) {
            return
        }

        if (deleteType === 'sound') {
            deleteSound(itemToDelete)
        } else if (deleteType === 'character') {
            deleteCharacter(itemToDelete)
        } else if (deleteType === 'category') {
            deleteCategory(itemToDelete)
        } else if (deleteType === 'group') {
            deleteGroup(itemToDelete)
        } else if (deleteType === 'builtinGroup') {
            if (!deleteBuiltinGroup(itemToDelete)) return
        } else if (deleteType === 'groupCategory') {
            deleteGroupCategory(itemToDelete, pendingDeleteGroupId)
        } else if (deleteType === 'groupCharacter') {
            deleteGroupCharacter(itemToDelete, pendingDeleteGroupId)
        }

        setShowDeleteConfirm(false)
        setItemToDelete(null)
        setDeleteType('')
        setPendingDeleteGroupId(null)
    }

    const toStoredFileName = (prefix, fileName) => {
        const safeName = (fileName || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_')
        const randomSuffix = Math.random().toString(36).slice(2, 10)
        return `${prefix}_${randomSuffix}_${safeName}`
    }

    const handleIconUpload = (e) => {
        const file = e.target.files[0]
        e.target.value = '' // Re-selecting the same file must fire change again.
        if (file) setPendingIconFile(file)
    }

    const confirmPreparedIcon = async (blob, displayName) => {
        const storedName = toStoredFileName('icon', displayName)
        // Do not point the editor at bytes until the write has actually succeeded.
        await storeUploadedFile(storedName, blob, { throwOnError: true })
        setTintedPreview('')
        setLoadedFormIcon('')
        setIconPreview(getObjectUrlForBlob(storedName, blob))
        setSoundFormData(prev => ({ ...prev, icon: storedName, iconDisplayName: displayName }))
        setPendingIconFile(null)
    }

    // Reuse a single object URL per file name so blob: URLs don't accumulate
    const getObjectUrlForBlob = (key, blob) => {
        if (!objectUrlsActive.current) return null
        const existing = objectUrlCache.current.get(key)
        if (existing) {
            return existing
        }
        const url = URL.createObjectURL(blob)
        objectUrlCache.current.set(key, url)
        return url
    }

    const revokeObjectUrl = (key) => {
        const url = objectUrlCache.current.get(key)
        if (url) {
            URL.revokeObjectURL(url)
            objectUrlCache.current.delete(key)
        }
    }

    // uploads/<profileId>/<fileName>. Every Tauri audio read, write and remove goes
    // through here, so a per-profile prefix is a one-function change rather than
    // an edit at every call site (PROFILE_SYNC_SPEC.md §0.2). Note the caller's
    // `activeProfileId` is fixed for this mount - a switch remounts the app.
    const getTauriStoragePath = (fileName) => profileUploadPath(activeProfileId, fileName)
    const getTauriUploadDir = () => (activeProfileId ? `${TAURI_STORAGE_DIR}/${activeProfileId}` : TAURI_STORAGE_DIR)

    const ensureUploadDir = async () => {
        const { exists, mkdir, createDir, BaseDirectory } = await import('@tauri-apps/plugin-fs')
        const dir = getTauriUploadDir()
        const dirExists = await exists(dir, { baseDir: BaseDirectory.AppData })
        if (dirExists) return
        try {
            // Some versions of the plugin use mkdir, older ones use createDir
            if (mkdir) {
                await mkdir(dir, { baseDir: BaseDirectory.AppData, recursive: true })
            } else {
                await createDir(dir, { baseDir: BaseDirectory.AppData, recursive: true })
            }
        } catch (dirErr) {
            console.warn('Directory creation note:', dirErr)
        }
    }

    const storeUploadedFile = async (fileName, file, { throwOnError = false } = {}) => {
        try {
            if (isTauri) {
                // Tauri environment - use file system
                const { writeFile, BaseDirectory } = await import('@tauri-apps/plugin-fs')
                const arrayBuffer = await file.arrayBuffer()
                const uint8Array = new Uint8Array(arrayBuffer)
                // Adopt any pre-profile uploads before writing. A brand-new file
                // does not strictly need this, but sharing the await means one
                // migration gate covers every Tauri file path.
                await ensureUploadsMigrated(activeProfileId)
                const storagePath = getTauriStoragePath(fileName)

                // Safely check if directory exists before trying to create it
                await ensureUploadDir()

                await writeFile(storagePath, uint8Array, { baseDir: BaseDirectory.AppData })
            } else {
                await webUploads.write(activeProfileId, fileName, file)
                setSaveError(null)
            }
        } catch (error) {
            console.error('Failed to save file locally:', error)
            if (!isTauri) reportSaveFailure(`the uploaded file "${fileName}"`, error)
            // Web writes already rejected before the strict icon path was
            // added. Preserve that behaviour for existing audio callers too.
            if (throwOnError || !isTauri) throw error
        }
    }

    const getUploadedFile = async (fileName) => {
        try {
            if (isTauri) {
                // Tauri environment - use file system
                const { exists, BaseDirectory } = await import('@tauri-apps/plugin-fs')
                // The one-time uploads migration must finish before we go
                // looking for the file: without it a user who already had audio
                // keeps a board whose files are all unreachable, because the
                // path below now carries a profile segment the bytes on disk do
                // not. Idempotent and structural - see profileStorage.js.
                await ensureUploadsMigrated(activeProfileId)
                const storagePath = getTauriStoragePath(fileName)
                const fileExists = await exists(storagePath, { baseDir: BaseDirectory.AppData })

                if (fileExists) {
                    // Instead of reading heavy files into memory, stream them via absolute path
                    const { appDataDir, join } = await import('@tauri-apps/api/path')
                    const { convertFileSrc } = await import('@tauri-apps/api/core')

                    const baseDir = await appDataDir()
                    const absolutePath = await join(baseDir, storagePath)

                    return convertFileSrc(absolutePath)
                }
            } else {
                const blob = await webUploads.read(activeProfileId, fileName)
                if (blob) return getObjectUrlForBlob(fileName, blob)
            }
        } catch (error) {
            console.error('Failed to read local file:', error)
        }
        return null
    }

    const handleMultipleAudioUpload = (e) => {
        const files = Array.from(e.target.files)
        if (files.length > 0) {
            const newFiles = files.map(file => {
                const storedName = toStoredFileName('sound', file.name)
                return {
                    file,
                    preview: getObjectUrlForBlob(storedName, file),
                    name: storedName,
                    storedName,
                    displayName: file.name,
                    url: storedName
                }
            })

            setAudioFiles(prev => [...prev, ...newFiles])

            setSoundFormData(prev => ({
                ...prev,
                files: [...normalizeStoredFileList(prev.files || []), ...newFiles.map(file => ({
                    name: file.storedName,
                    storedName: file.storedName,
                    url: file.url,
                    displayName: file.displayName,
                    fadeIn: 0,
                    fadeOut: 0,
                    playUntil: 0
                }))]
            }))

            files.forEach((file, index) => {
                storeUploadedFile(newFiles[index].storedName, file)
            })
        }
    }

    // --- per-file fade field editing ---------------------------------------
    // Fields live on the audioFiles entries themselves (FADE_SPEC §4), edited
    // live while dragging/typing and committed to storage on Save.

    const fileLengthSeconds = (storedName) => Number(fileLengths[storedName] || 0)

    const handleFileLengthMeasured = (storedName, duration) => {
        if (!storedName || !Number.isFinite(duration) || duration <= 0) return
        setFileLengths(prev => ({ ...prev, [storedName]: duration }))
    }

    // A file whose metadata never arrives cannot offer fades (FADE_SPEC §9), but
    // "not measured yet" and "cannot be measured" are NOT the same thing: the
    // first is a few milliseconds on every file, the second is a broken
    // reference. Marking the failure explicitly is what lets the row say
    // "Measuring..." first instead of flashing a scary error at every open.
    const handleFileLengthFailed = (storedName) => {
        if (!storedName) return
        setFileLengths(prev => (typeof prev[storedName] === 'number' ? prev : { ...prev, [storedName]: 'failed' }))
    }

    const handleFileFadeChange = (storedName, field, value) => {
        const v = Number(value)
        if (!Number.isFinite(v) || v < 0) return
        const len = fileLengthSeconds(storedName)
        setAudioFiles(prev => prev.map(f =>
            (f && (f.storedName || f.name) === storedName) ? { ...f, [field]: Math.min(v, len || Infinity) } : f))
    }

    const handleTimelineChange = (storedName, fraction) => {
        const len = fileLengthSeconds(storedName)
        if (!len || fraction < 0 || fraction > 1) return
        handleFileFadeChange(storedName, 'playUntil', Math.round((len * fraction) * 100) / 100)
    }

    const removeAudioFile = (index) => {
        const fileToRemove = audioFiles[index]

        setAudioFiles(prev => prev.filter((_, i) => i !== index))
        setFileLengths(prev => { const next = { ...prev }; delete next[fileToRemove.storedName]; return next })

        setSoundFormData(prev => ({
            ...prev,
            files: prev.files.filter((_, i) => i !== index)
        }))

        // The BYTES are not deleted here. The file leaves the sound's list
        // immediately, but the sound is not saved until Save is pressed - and
        // deleting the bytes at that moment meant that closing the modal
        // without saving left the sound pointing at a file that no longer
        // existed: the sound was silent and the profile bundle refused to
        // export. The bytes go when the change is committed (see
        // handleSoundFormSubmit).
    }

    const clearMultipleAudioUpload = () => {
        setAudioFiles([])
        setFileLengths({})
        setSoundFormData(prev => ({ ...prev, files: [] }))
    }

    const clearIconUpload = () => {
        setIconPreview('')
        setSoundFormData(prev => ({ ...prev, icon: '', iconDisplayName: '' }))
    }

    const openAddCharacterModal = () => {
        setGroupEditTargetId(null)
        setCharacterFormData({ name: '', icon: '' })
        setEditingCharacter(null)
        setShowCharacterModal(true)
    }

    const handleCharacterFormChange = (e) => {
        const { name, value } = e.target
        setCharacterFormData(prev => ({
            ...prev,
            [name]: value
        }))
    }

    const handleCharacterFormSubmit = (e) => {
        e.preventDefault()

        const trimmedName = characterFormData.name.trim()

        if (!trimmedName) {
            return
        }

        const groupCtx = groupEditTargetId
            ? groups.find(g => g.id === groupEditTargetId)
            : (tabType === 'groups' && activeGroup ? activeGroup : null)

        if (groupCtx) {
            const scopeChars = groupCtx.characters || []
            const nameTaken = scopeChars.some(ch =>
                ch.name === trimmedName && (!editingCharacter || ch.id !== editingCharacter.id)
            )
            if (nameTaken) {
                alert(t("A character named \"{}\" already exists in this group.", trimmedName))
                return
            }
        } else {
            const nameTaken = characters.some(character =>
                character.name === trimmedName && (!editingCharacter || character.id !== editingCharacter.id)
            )
            if (nameTaken) {
                alert(t("A character named \"{}\" already exists.", trimmedName))
                return
            }
        }

        if (editingCharacter) {
            if (groupCtx) {
                updateGroupCharacter(editingCharacter.id, trimmedName, groupCtx.id, characterFormData.icon)
            } else {
                updateCharacter(editingCharacter.id, characterFormData)
            }
        } else {
            if (groupCtx) {
                addGroupCharacter(characterFormData, groupCtx.id)
            } else {
                addCharacter(characterFormData)
            }
        }

        setShowCharacterModal(false)
        setEditingCharacter(null)
        setGroupEditTargetId(null)
    }

    const updateCharacter = (characterId, characterData) => {
        setCharacters(prev => prev.map(character =>
            character.id === characterId
                ? { ...character, name: characterData.name.trim(), icon: characterData.icon ?? character.icon ?? '' }
                : character
        ))
    }

    const addCharacter = (characterData) => {
        const newId = mintId('char')

        const newCharacter = {
            id: newId,
            name: characterData.name.trim(),
            icon: characterData.icon || '',
            sounds: []
        }

        setCharacters(prev => [...prev, newCharacter])
        setActiveTab(newId)
        if (isSplitView) setActiveCharacterId(newId)
    }

    const addGroupCharacter = (characterData, groupId = null) => {
        const targetGroup = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!targetGroup) return
        const newId = mintId('gchar')

        const newCharacter = {
            id: newId,
            name: characterData.name.trim(),
            icon: characterData.icon || '',
            sounds: []
        }

        setGroups(prev => prev.map(group =>
            group.id === targetGroup.id
                ? { ...group, characters: [...(group.characters || []), newCharacter] }
                : group
        ))
        setActiveGroupCharacterId(newId, targetGroup.id)
    }

    const updateGroupCharacter = (characterId, newName, groupId = null, newIcon) => {
        const targetGroup = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!targetGroup) return
        setGroups(prev => prev.map(group =>
            group.id === targetGroup.id
                ? {
                    ...group,
                    characters: (group.characters || []).map(ch =>
                        ch.id === characterId
                            ? { ...ch, name: newName, ...(newIcon !== undefined ? { icon: newIcon } : {}) }
                            : ch
                    )
                }
                : group
        ))
    }

    const handleDeleteCharacter = (characterId) => {
        if (tabType === 'groups' && activeGroup) {
            setItemToDelete(characterId)
            setDeleteType('groupCharacter')
            setShowDeleteConfirm(true)
        } else {
            setItemToDelete(characterId)
            setDeleteType('character')
            setShowDeleteConfirm(true)
        }
    }

    const deleteCharacter = (characterId) => {
        const character = characters.find(c => c.id === characterId)
        if (character) {
            removeContainerFiles(character.sounds, { containerType: 'character', containerId: characterId, groupId: null })
        }

        setCharacters(prev => prev.filter(character => character.id !== characterId))

        if (activeTab === characterId) {
            setActiveTab('')
        }
        if (activeCharacterId === characterId) {
            setActiveCharacterId('')
        }
    }

    const deleteGroupCharacter = (characterId, groupId = null) => {
        const targetGroup = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!targetGroup) return
        const character = (targetGroup.characters || []).find(c => c.id === characterId)
        if (character) {
            removeContainerFiles(character.sounds, { containerType: 'groupCharacter', containerId: characterId, groupId: targetGroup.id })
        }

        setGroups(prev => prev.map(group =>
            group.id === targetGroup.id
                ? { ...group, characters: (group.characters || []).filter(ch => ch.id !== characterId) }
                : group
        ))
        if (activeGroupCharacterId === characterId) {
            setActiveGroupCharacterId('')
        }
    }

    const openAddCategoryModal = () => {
        setGroupEditTargetId(null)
        setCategoryFormData({ name: '', icon: '' })
        setEditingCategory(null)
        setShowCategoryModal(true)
    }

    const handleCategoryFormChange = (e) => {
        const { name, value } = e.target
        setCategoryFormData(prev => ({
            ...prev,
            [name]: value
        }))
    }

    const renderSettingsSoundIcon = sound => {
        if (isSoundBundle(sound) && !sound.iconDisplayName) return renderIcon(sound.icon || 'Music2', { size: 16 })
        const SoundIcon = getSoundIcon(sound.type)
        return sound.icon ? <img alt="" className="h-4 w-4 shrink-0 object-contain"
            src={tintedIcons[`${sound.icon}|${sound.color || 'default'}|${sound.brightness || 1}`] || loadedIcons[sound.icon] || `/assets/${sound.icon}`} /> :
            <SoundIcon size={16} className="shrink-0" aria-hidden="true" />
    }

    const openSettingsModal = () => {
        setProfileImport(null)
        setCustomThemeDraft(null)
        setHotkeyDraft(null)
        const savedSettings = readProfileValue(activeProfileId, 'backgroundSettings')
        if (savedSettings) {
            const settings = safeParse(savedSettings, {})
            backgroundSettingsRef.current = settings
            setBackgroundSettings(settings)
        }
        setShowSettingsModal(true)
    }

    const restoreDefaults = () => {
        const mergedCharacters = mergeShippedDefaults(characters, data.characters, 'id')
        const mergedEnvironment = mergeShippedDefaults(environmentSounds, data.environmentSounds, 'category')
        setCharacters(mergedCharacters)
        setEnvironmentSounds(mergedEnvironment)
        setDeletedBuiltinGroups([])
        // The lazy selection effect only fills an EMPTY active id, so a selection
        // that no longer exists would leave the grid blank - repair it here.
        setActiveCharacterId(prev => (mergedCharacters.some(c => c.id === prev) ? prev : mergedCharacters[0]?.id || ''))
        setActiveEnvironmentId(prev => (mergedEnvironment.some(e => e.category === prev) ? prev : mergedEnvironment[0]?.category || ''))
        setShowRestoreConfirm(false)
    }

    const updateBackgroundSettings = changes => {
        const newSettings = { ...backgroundSettingsRef.current, ...changes }
        backgroundSettingsRef.current = newSettings
        setBackgroundSettings(newSettings)
        applyBackgroundSettings(newSettings)
        try {
            writeProfileValue(activeProfileId, 'backgroundSettings', JSON.stringify(newSettings))
        } catch (err) {
            reportSaveFailure('background settings', err)
        }
    }

    const handleBackgroundSettingsChange = (key, value) => updateBackgroundSettings({ [key]: value })

    const handleBoxSizeChange = (newSize) => {
        setBoxSize(newSize)
        try {
            writeProfileValue(activeProfileId, 'boxSize', newSize.toString())
        } catch (err) {
            console.error('Failed to save box size:', err)
        }
    }

    // Normalize a color to a safe 6-digit hex string, supporting 3-digit (#abc) input.
    // Returns a fallback (#090d16) for any invalid value so theme utilities never
    // produce NaN colors or crash on an object/empty input.
    const normalizeHex = (color) => {
        if (typeof color !== 'string') {
            return '#090d16'
        }
        let hex = color.replace('#', '').trim()
        if (hex.length === 3) {
            hex = hex.split('').map(ch => ch + ch).join('')
        }
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
            return '#090d16'
        }
        return `#${hex.toLowerCase()}`
    }

    const generateThemePalette = (baseColor) => {
        const primary = normalizeHex(baseColor)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)

        const compR = 255 - r
        const compG = 255 - g
        const compB = 255 - b
        const complementary = `#${compR.toString(16).padStart(2, '0')}${compG.toString(16).padStart(2, '0')}${compB.toString(16).padStart(2, '0')}`

        const triadic1 = adjustHue(primary, 120)
        const triadic2 = adjustHue(primary, 240)

        const darker = darkenColor(primary, 0.3)
        const lighter = lightenColor(primary, 0.2)

        return {
            primary,
            complementary,
            triadic1,
            triadic2,
            darker,
            lighter,
            text: getTextColor(primary),
            border: getBorderColor(primary)
        }
    }

    const adjustHue = (color, degrees) => {
        const primary = normalizeHex(color)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)

        const newR = Math.min(255, Math.max(0, r + degrees / 3))
        const newG = Math.min(255, Math.max(0, g + degrees / 3))
        const newB = Math.min(255, Math.max(0, b + degrees / 3))

        return `#${Math.round(newR).toString(16).padStart(2, '0')}${Math.round(newG).toString(16).padStart(2, '0')}${Math.round(newB).toString(16).padStart(2, '0')}`
    }

    const darkenColor = (color, amount) => {
        const primary = normalizeHex(color)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)

        return `#${Math.round(r * (1 - amount)).toString(16).padStart(2, '0')}${Math.round(g * (1 - amount)).toString(16).padStart(2, '0')}${Math.round(b * (1 - amount)).toString(16).padStart(2, '0')}`
    }

    const lightenColor = (color, amount) => {
        const primary = normalizeHex(color)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)

        return `#${Math.round(r + (255 - r) * amount).toString(16).padStart(2, '0')}${Math.round(g + (255 - g) * amount).toString(16).padStart(2, '0')}${Math.round(b + (255 - b) * amount).toString(16).padStart(2, '0')}`
    }

    const getTextColor = (color) => {
        const primary = normalizeHex(color)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)
        const brightness = (r * 299 + g * 587 + b * 114) / 1000
        return brightness > 128 ? '#000000' : '#ffffff'
    }

    const getBorderColor = (color) => {
        const primary = normalizeHex(color)
        const hex = primary.replace('#', '')
        const r = parseInt(hex.substring(0, 2), 16)
        const g = parseInt(hex.substring(2, 4), 16)
        const b = parseInt(hex.substring(4, 6), 16)
        const brightness = (r * 299 + g * 587 + b * 114) / 1000

        if (brightness > 128) {
            return darkenColor(primary, 0.2)
        } else {
            return lightenColor(primary, 0.2)
        }
    }

    const applyTheme = (theme) => {
        const root = document.documentElement

        root.style.setProperty('--theme-bg-primary', '#090d16')
        root.style.setProperty('--theme-bg-secondary', '#0f172a')
        root.style.setProperty('--theme-bg-drawer', '#060a12')
        root.style.setProperty('--theme-accent', '#84cc16')
        root.style.setProperty('--theme-text', '#f8fafc')
        root.style.setProperty('--theme-border', '#334155')

        if (theme && theme !== 'default') {
            const primaryColor = (typeof theme === 'string') ? theme : (theme.primary ?? '#090d16')
            const palette = generateThemePalette(primaryColor)

            root.style.setProperty('--theme-bg-primary', palette.darker)
            root.style.setProperty('--theme-bg-secondary', palette.primary)
            root.style.setProperty('--theme-bg-drawer', darkenColor(palette.darker, 0.4))
            root.style.setProperty('--theme-accent', palette.complementary)
            root.style.setProperty('--theme-text', palette.text)
            root.style.setProperty('--theme-border', palette.border)
        }
    }

    const applyBackgroundSettings = (settings) => {
        const appContainer = document.querySelector('.app-container')
        if (!appContainer) {
            return
        }

        appContainer.classList.remove('bg-cover', 'bg-center', 'bg-no-repeat')
        appContainer.style.backgroundImage = ''
        appContainer.style.backgroundColor = ''

        switch (settings.type) {
            case 'color':
                appContainer.classList.add('bg-dark-900')
                if (settings.theme === 'default') {
                    applyTheme('default')
                } else if (predefinedThemes[settings.theme]) {
                    applyTheme(predefinedThemes[settings.theme].primary)
                } else {
                    applyTheme(settings.theme)
                }
                break

            case 'image':
                applyTheme('#090d16')

                if (settings.imagePreview) {
                    appContainer.classList.remove('bg-dark-900', 'bg-dark-800', 'bg-dark-700')
                    appContainer.classList.add('bg-cover', 'bg-center', 'bg-no-repeat')
                    appContainer.style.backgroundImage = `url(${settings.imagePreview})`
                    appContainer.style.backgroundColor = 'transparent'

                    const img = new Image()
                    img.onerror = () => {
                        appContainer.style.backgroundImage = ''
                        appContainer.style.backgroundColor = ''
                        appContainer.classList.remove('bg-cover', 'bg-center', 'bg-no-repeat')
                        appContainer.classList.add('bg-dark-900')
                    }
                    img.src = settings.imagePreview
                }
                break

            default:
                appContainer.classList.add('bg-dark-900')
                applyTheme('default')
        }

        const header = document.querySelector('.app-header')
        if (header) {
            if (settings.type === 'image' && settings.imagePreview) {
                header.style.backgroundColor = 'rgba(15, 23, 42, 0.8)'
            } else {
                header.style.backgroundColor = ''
            }
        }
    }

    const handleImageUpload = (e) => {
        const file = e.target.files[0]
        if (file) {
            if (!file.type.startsWith('image/')) {
                alert(t("Please select an image file"))
                return
            }

            if (file.size > 5 * 1024 * 1024) {
                alert(t("Image file size must be less than 5MB"))
                return
            }

            handleBackgroundSettingsChange('type', 'image')
            handleBackgroundSettingsChange('isLoading', true)

            const reader = new FileReader()
            reader.onload = (event) => {
                const updatedSettings = {
                    ...backgroundSettingsRef.current,
                    imagePreview: event.target.result,
                    imageFile: null,
                    isLoading: false
                }
                backgroundSettingsRef.current = updatedSettings
                setBackgroundSettings(updatedSettings)
                applyBackgroundSettings(updatedSettings)
                try {
                    writeProfileValue(activeProfileId, 'backgroundSettings', JSON.stringify(updatedSettings))
                } catch (err) {
                    console.error('Failed to save background settings:', err)
                }
            }
            reader.onerror = () => {
                alert(t("Error loading image file"))
                const errorSettings = {
                    ...backgroundSettingsRef.current,
                    isLoading: false
                }
                backgroundSettingsRef.current = errorSettings
                setBackgroundSettings(errorSettings)
                try {
                    writeProfileValue(activeProfileId, 'backgroundSettings', JSON.stringify(errorSettings))
                } catch (err) {
                    console.error('Failed to save background settings:', err)
                }
            }
            reader.readAsDataURL(file)
        }
    }

    const handleCategoryFormSubmit = (e) => {
        e.preventDefault()

        const trimmedName = categoryFormData.name.trim()

        if (!trimmedName) {
            return
        }

        const groupCtx = groupEditTargetId
            ? groups.find(g => g.id === groupEditTargetId)
            : (tabType === 'groups' && activeGroup ? activeGroup : null)

        const scopeCategories = groupCtx ? (groupCtx.categories || []) : environmentSounds
        const nameTaken = scopeCategories.some(category =>
            category.category === trimmedName && (!editingCategory || category.category !== editingCategory.category)
        )

        if (nameTaken) {
            alert(t("A category named \"{}\" already exists.", trimmedName))
            return
        }

        if (editingCategory) {
            if (groupCtx) {
                updateGroupCategory(editingCategory.category, trimmedName, groupCtx.id, categoryFormData.icon)
            } else {
                updateCategory(editingCategory.category, trimmedName, categoryFormData.icon)
            }
        } else {
            if (groupCtx) {
                addGroupCategory(categoryFormData, groupCtx.id)
            } else {
                addCategory(categoryFormData)
            }
        }

        setShowCategoryModal(false)
        setEditingCategory(null)
        setGroupEditTargetId(null)
    }

    const updateCategory = (oldName, newName, newIcon) => {
        const withIcon = (entry) => (newIcon !== undefined ? { ...entry, icon: newIcon } : entry)
        if (tabType === 'groups' && activeGroup) {
            setGroups(prev => prev.map(group =>
                group.id === activeGroup.id
                    ? {
                        ...group,
                        categories: (group.categories || []).map(cat =>
                            cat.category === oldName ? withIcon({ ...cat, category: newName }) : cat
                        )
                    }
                    : group
            ))
            if (activeGroupCategory === oldName) setActiveGroupCategory(newName)
        } else {
            setEnvironmentSounds(prev => prev.map(category =>
                category.category === oldName
                    ? withIcon({ ...category, category: newName })
                    : category
            ))

            if (activeTab === oldName) setActiveTab(newName)
            if (activeEnvironmentId === oldName) setActiveEnvironmentId(newName)
        }
    }

    const addCategory = (categoryData) => {
        const newCategory = {
            category: categoryData.name.trim(),
            icon: categoryData.icon || '',
            sounds: []
        }
        if (tabType === 'groups' && activeGroup) {
            setGroups(prev => prev.map(group =>
                group.id === activeGroup.id
                    ? { ...group, categories: [...(group.categories || []), newCategory] }
                    : group
            ))
            setActiveGroupCategory(newCategory.category)
        } else {
            setEnvironmentSounds(prev => [...prev, newCategory])
            setActiveTab(newCategory.category)
            if (isSplitView) setActiveEnvironmentId(newCategory.category)
        }
    }

    const handleDeleteCategory = (categoryName) => {
        setItemToDelete(categoryName)
        setDeleteType(tabType === 'groups' ? 'groupCategory' : 'category')
        setShowDeleteConfirm(true)
    }

    const deleteCategory = (categoryName) => {
        const category = environmentSounds.find(e => e.category === categoryName)
        if (category) {
            removeContainerFiles(category.sounds, { containerType: 'environment', containerId: categoryName, groupId: null })
        }

        setEnvironmentSounds(prev => prev.filter(category => category.category !== categoryName))
        if (activeTab === categoryName) setActiveTab('')
        if (activeEnvironmentId === categoryName) setActiveEnvironmentId('')
    }

    const handleEditCharacter = (characterId) => {
        if (tabType === 'groups' && activeGroup) {
            const character = (activeGroup.characters || []).find(c => c.id === characterId)
            if (!character) return
            setCharacterFormData({ name: character.name, icon: character.icon || '' })
            setEditingCharacter(character)
            setShowCharacterModal(true)
        } else {
            const character = characters.find(c => c.id === characterId)
            if (!character) return
            setCharacterFormData({ name: character.name, icon: character.icon || '' })
            setEditingCharacter(character)
            setShowCharacterModal(true)
        }
    }

    const handleEditCategory = (categoryName) => {
        const category = tabType === 'groups'
            ? (activeGroup?.categories || []).find(c => c.category === categoryName)
            : environmentSounds.find(e => e.category === categoryName)
        if (!category) {
            return
        }

        setCategoryFormData({ name: categoryName, icon: category.icon || '' })
        setEditingCategory(category)
        setShowCategoryModal(true)
    }

    const openAddGroupModal = () => {
        setGroupFormData({ name: '', icon: '' })
        setEditingGroup(null)
        setShowGroupModal(true)
    }

    const handleGroupFormChange = (e) => {
        const { name, value } = e.target
        setGroupFormData(prev => ({
            ...prev,
            [name]: value
        }))
    }

    const handleGroupFormSubmit = (e) => {
        e.preventDefault()

        const trimmedName = groupFormData.name.trim()
        if (!trimmedName) {
            return
        }

        const nameTaken = groups.some(g =>
            g.name === trimmedName && (!editingGroup || g.id !== editingGroup.id)
        )
        if (nameTaken) {
            alert(t("A group named \"{}\" already exists.", trimmedName))
            return
        }

        if (editingGroup) {
            updateGroup(editingGroup.id, trimmedName, groupFormData.icon)
        } else {
            addGroup(groupFormData)
        }

        setShowGroupModal(false)
        setEditingGroup(null)
    }

    const updateGroup = (groupId, newName, newIcon) => {
        setGroups(prev => prev.map(group =>
            group.id === groupId
                ? (newIcon !== undefined ? { ...group, name: newName, icon: newIcon } : { ...group, name: newName })
                : group
        ))

        if (activeTab === groupId) setActiveTab(groupId)
        if (activeGroupId === groupId) setActiveGroupId(groupId)
    }

    const addGroup = (groupData) => {
        const newId = mintId('group')

        const newGroup = {
            id: newId,
            name: groupData.name.trim(),
            icon: groupData.icon || '',
            mode: 'environment',
            sounds: [],
            categories: [],
            characters: []
        }
        setGroups(prev => [...prev, newGroup])
    }

    const handleDeleteGroup = (groupId) => {
        setItemToDelete(groupId)
        setDeleteType('group')
        setShowDeleteConfirm(true)
    }

    const requestDeleteBuiltinGroup = (type) => {
        setItemToDelete(type)
        setDeleteType('builtinGroup')
        setShowDeleteConfirm(true)
    }

    const deleteBuiltinGroup = (type) => {
        const isCharacters = type === 'characters'
        const contents = isCharacters ? characters : environmentSounds
        const nextRecords = reconcileRecords(isCharacters ? characterRecords : environmentRecords, [])
        const deletions = normalizeDeletedBuiltinGroups([...activeGroupDeletions, type])
        try {
            writeProfileValues(activeProfileId, {
                [isCharacters ? 'ttrpg_characters' : 'ttrpg_environment']: JSON.stringify(nextRecords),
                [DELETED_BUILTIN_GROUPS_KEY]: JSON.stringify(deletions),
            })
        } catch (error) {
            reportSaveFailure('group deletion', error)
            return false
        }

        if (tabType === type) {
            const otherVisible = isCharacters ? environmentGroupVisible : charactersGroupVisible
            switchTab(otherVisible ? (isCharacters ? 'environment' : 'characters') : 'groups')
        }
        if (isCharacters) {
            setCharacterRecords(nextRecords)
            setActiveCharacterId('')
        } else {
            setEnvironmentRecords(nextRecords)
            setActiveEnvironmentId('')
        }
        setDeletedBuiltinGroups(deletions)
        removeContainerFiles(contents.flatMap(item => item.sounds || []), { builtinSection: isCharacters ? 'character' : 'environment' })
        return true
    }

    const deleteGroup = (groupId) => {
        const group = groups.find(g => g.id === groupId)
        if (group) {
            // 'groupTop' is the exclude-ref that means "this whole group", so the
            // group's own categories and characters do not count as other owners.
            removeContainerFiles(
                [...(group.sounds || []), ...(group.categories || []).flatMap(cat => cat.sounds || []), ...(group.characters || []).flatMap(ch => ch.sounds || [])],
                { containerType: 'groupTop', containerId: groupId, groupId: groupId }
            )
        }

        setGroups(prev => prev.filter(group => group.id !== groupId))
        if (activeTab === groupId) setActiveTab('')
        if (activeGroupId === groupId) setActiveGroupId('')
    }

    const deleteGroupCategory = (categoryName, groupId = null) => {
        const group = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!group) {
            return
        }
        const category = (group.categories || []).find(c => c.category === categoryName)
        if (category) {
            removeContainerFiles(category.sounds, { containerType: 'group', containerId: categoryName, groupId: group.id })
        }

        setGroups(prev => prev.map(g =>
            g.id === group.id
                ? { ...g, categories: (g.categories || []).filter(c => c.category !== categoryName) }
                : g
        ))
        if (activeGroupCategory === categoryName) {
            const remaining = (group.categories || []).filter(c => c.category !== categoryName)
            setActiveGroupCategory(remaining[0]?.category || '')
        }
    }

    const addGroupCategory = (categoryData, groupId = null) => {
        const targetGroup = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!targetGroup) {
            return
        }
        const newCategory = {
            category: categoryData.name.trim(),
            icon: categoryData.icon || '',
            sounds: []
        }
        setGroups(prev => prev.map(group =>
            group.id === targetGroup.id
                ? { ...group, categories: [...(group.categories || []), newCategory] }
                : group
        ))
        setActiveGroupCategory(newCategory.category, targetGroup.id)
    }

    const updateGroupCategory = (oldName, newName, groupId = null, newIcon) => {
        const targetGroup = groupId ? groups.find(g => g.id === groupId) : activeGroup
        if (!targetGroup) {
            return
        }
        setGroups(prev => prev.map(group =>
            group.id === targetGroup.id
                ? {
                    ...group,
                    categories: (group.categories || []).map(cat =>
                        cat.category === oldName ? (newIcon !== undefined ? { ...cat, category: newName, icon: newIcon } : { ...cat, category: newName }) : cat
                    )
                }
                : group
        ))
        if (activeGroupCategory === oldName) {
            setActiveGroupCategory(newName)
        }
    }

    const handleEditGroup = (groupId) => {
        const group = groups.find(g => g.id === groupId)
        if (!group) {
            return
        }

        setGroupFormData({ name: group.name, icon: group.icon || '' })
        setEditingGroup(group)
        setShowGroupModal(true)
    }

    const removeUploadedFile = async (fileName) => {
        try {
            if (isTauri) {
                // Tauri environment - use file system
                const { remove, exists, BaseDirectory } = await import('@tauri-apps/plugin-fs')
                await ensureUploadsMigrated(activeProfileId)
                const storagePath = getTauriStoragePath(fileName)
                const fileExists = await exists(storagePath, { baseDir: BaseDirectory.AppData })
                if (fileExists) {
                    await remove(storagePath, { baseDir: BaseDirectory.AppData })
                }
            } else {
                await webUploads.remove(activeProfileId, fileName)
            }
            revokeObjectUrl(fileName)
        } catch (error) {
            console.error('Failed to remove local file:', error)
        }
    }

    const playSound = async (sound, options = {}) => {
        if (editMode) return

        if (isSoundBundle(sound)) {
            const { members, missing } = bundlePlayback(sound, bundleSoundIndex)
            setPlaybackNotice(missing.length ? t('{}: {} missing linked sound(s) skipped. Open the bundle to relink or remove them.', sound.name, missing.length) : '')
            const request = playbackRequests.begin(sound.id, options.primeGroupId)
            const pendingId = mintId('bundleplay')
            setPendingBundles(previous => ({ ...previous, [pendingId]: sound.id }))
            let prepared = 0, release
            const allPrepared = new Promise(resolve => { release = resolve })
            try {
                await Promise.all(members.map(({ sound: member }) => playSound(member, {
                    ...options, bundleId: sound.id, bundleVolume: normalizeSoundVolume(sound.volume),
                    current: () => request.current() && options.current?.() !== false,
                    prepared: () => { if (++prepared === members.length) release() }, allPrepared,
                })))
            } finally {
                request.finish()
                setPendingBundles(previous => {
                    const next = { ...previous }
                    delete next[pendingId]
                    return next
                })
            }
            return
        }

        if (!audioEnabled) {
            enableAudio()
        }

        const soundKey = sound.id
        const memberVolume = normalizeSoundVolume(sound.volume)
        const soundVolume = memberVolume * (options.bundleVolume ?? 1)
        const baseVolume = masterVolume * soundVolume
        const normalizedFiles = normalizeStoredFileList(sound.files || [])
        let fileToPlay

        if (normalizedFiles.length > 0) {
            if (sound.randomPlay && normalizedFiles.length > 1) {
                const randomIndex = Math.floor(Math.random() * normalizedFiles.length)
                fileToPlay = normalizedFiles[randomIndex]
            } else {
                fileToPlay = normalizedFiles[0]
            }
        } else {
            fileToPlay = { name: sound.file, displayName: sound.file, url: sound.file }
        }

        const fileNameKey = fileToPlay.storedName || fileToPlay.name || fileToPlay.url || ''
        const displayName = fileToPlay.displayName || fileToPlay.name || fileToPlay.url || ''

        let soundUrl
        let createdBlobUrl = null
        const request = playbackRequests.begin(soundKey, options.primeGroupId)
        try {
            const storedFile = fileNameKey ? await getUploadedFile(fileNameKey) : null
            if (storedFile) {
                soundUrl = storedFile
            } else if (fileToPlay.file instanceof Blob) {
                soundUrl = URL.createObjectURL(fileToPlay.file)
                createdBlobUrl = soundUrl
            } else if (displayName) {
                const fallbackKey = fileToPlay.url || fileToPlay.storedName || fileToPlay.name
                const fallbackFile = fallbackKey ? await getUploadedFile(fallbackKey) : null
                soundUrl = fallbackFile || `/assets/${displayName}`
            } else {
                soundUrl = `/assets/${fileNameKey}`
            }

            if (!request.current() || !objectUrlsActive.current || options.current?.() === false ||
                readProfileIndex().activeProfileId !== activeProfileId) {
                if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl)
                request.finish()
                return
            }
        } catch (error) {
            request.finish()
            throw error
        } finally {
            options.prepared?.()
        }
        try {
            await options.allPrepared
            if (!request.current() || !objectUrlsActive.current || options.current?.() === false ||
                readProfileIndex().activeProfileId !== activeProfileId) {
                if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl)
                return
            }
        } finally { request.finish() }
        const audio = new Audio(soundUrl)
        audio.loop = false
        // The sound's own level is a trim on the master volume. Record both parts
        // on the element: `_soundVolume` lets the master slider recompute the
        // product for THIS sound later, and `_baseVolume` is the target fades run
        // to, so a fade-in ends at the sound's level rather than at master.
        audio.volume = baseVolume
        audio._blobUrl = createdBlobUrl
        audio._soundId = soundKey
        audio._soundVolume = soundVolume
        audio._memberVolume = memberVolume
        audio._bundleVolume = options.bundleVolume ?? 1
        audio._bundleId = options.bundleId || null
        audio._baseVolume = baseVolume
        // Sounds started together by one primed trigger share a token, so the
        // card's stop button can stop the whole group rather than one of them.
        audio._primeGroup = options.primeGroupId || null

        const audioInstanceKey = `${soundKey}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        audioElementsRef.current.set(audioInstanceKey, audio)

        setSoundInstances(prev => ({
            ...prev,
            [audioInstanceKey]: true
        }))

        const cleanupAudio = (instanceKey, audioEl) => {
            audioEl._loopRecovery?.dispose()
            audioEl._loopRecovery = null
            if (audioEl.fadeInInterval) {
                clearInterval(audioEl.fadeInInterval)
            }
            if (audioEl.fadeOutInterval) {
                clearInterval(audioEl.fadeOutInterval)
            }
            if (audioEl.loopWatch) {
                clearInterval(audioEl.loopWatch)
                audioEl.loopWatch = null
            }
            if (audioEl.timer) {
                clearTimeout(audioEl.timer)
            }

            if (audioEl._blobUrl) {
                URL.revokeObjectURL(audioEl._blobUrl)
                audioEl._blobUrl = null
            }

            audioElementsRef.current.delete(instanceKey)

            setSoundInstances(prev => {
                const newState = { ...prev }
                delete newState[instanceKey]
                return newState
            })
        }

        if (fileToPlay.fadeIn > 0) {
            applyFadeIn(audio, baseVolume, fileToPlay.fadeIn)
        }

        if (!sound.loop) {
            // Non-looping: stop at the audible end. The fade-out measures back
            // from audibleEnd = min(real file length, playUntil) (§2.1), so a
            // fade-out scheduled past the file's own end is unrepresentable —
            // Z15's four no-ops cannot occur. The length is the element's real,
            // measured length, never user-typed `duration`.
            const scheduleStop = () => {
                const len = Number.isFinite(audio.duration) && audio.duration > 0
                    ? audio.duration
                    : null
                const pu = normalizeFadeSeconds(fileToPlay.playUntil || 0)
                const end = len ? Math.min(len, pu || len) : (pu > 0 ? pu : null)
                if (!end) return // nothing to measure against: `ended` tears down naturally
                if (fileToPlay.fadeOut > 0) {
                    const fadeStart = Math.max(0, end - fileToPlay.fadeOut)
                    audio.timer = setTimeout(() => {
                        fadeOutAudio(audio, fileToPlay.fadeOut, () => {
                            audio.pause()
                            cleanupAudio(audioInstanceKey, audio)
                        })
                    }, fadeStart * 1000)
                } else if (pu > 0 && pu < len) {
                    audio.timer = setTimeout(() => {
                        audio.pause()
                        audio.currentTime = 0
                        cleanupAudio(audioInstanceKey, audio)
                    }, pu * 1000)
                }
                // Otherwise the element reaches its natural end and the `ended`
                // handler below tears it down.
            }
            audio.addEventListener('loadedmetadata', scheduleStop, { once: true })
            if (Number.isFinite(audio.duration) && audio.duration > 0) scheduleStop()
            // Natural end also tears the element down (when no timer fired).
            audio.addEventListener('ended', () => {
                cleanupAudio(audioInstanceKey, audio)
            })
        } else {
            // Looping: segment loop to `playUntil` (whole file when it is 0),
            // and fade-in re-runs at every seam — `firstLoopPlay` is removed so
            // "fade back in" is possible at each loop boundary (§7). The rewind
            // point is min(playUntil, file length), replacing the old
            // max(duration - 0.25, duration * 0.98) fixed point.
            //
            // The seam is driven by a 50 ms watchdog rather than `timeupdate`.
            // timeupdate only fires about four times a second, so on a 0.58 s
            // loop the element can reach its natural end before the event ever
            // reports a position past the seam; the element then needs a
            // `play()` to resume, and a refused resume leaves it PAUSED while
            // the fade-in keeps ramping to the target - a loop that looks fine
            // but is silent, with no seam left to re-apply the fade. Checking
            // the clock ourselves keeps the rewind inside continuous playback.
            // The seam, per �7.2: `fadeOut` measures back from the LOOP POINT,
            // not from the file end, so a loop with a fade-out ramps down INTO
            // the seam instead of being cut off by it. `fadeIn` ramps back up
            // after the rewind. Without the fade-out half, �7.4's advice to
            // "add a fade-out to soften the seam" would be advice the code
            // does not honour - the seam would cut to silence either way.
            const seamTarget = () => audio._baseVolume ?? baseVolume
            const loopRecovery = createLoopRecovery(audio, { onError: error => {
                console.error('Loop resume failed:', error)
                cleanupAudio(audioInstanceKey, audio)
            } })
            audio._loopRecovery = loopRecovery
            const atSeam = () => {
                loopRecovery.arm()
                audio.currentTime = 0
                audio._seamFadeOut = false
                if (audio.fadeOutInterval) {
                    clearInterval(audio.fadeOutInterval)
                    audio.fadeOutInterval = null
                }
                if (fileToPlay.fadeIn > 0) {
                    // Volume forced to 0 then ramped back up at every seam.
                    // Read the target back off the element so a mid-loop
                    // master move lands on the next seam too (Z9's guard,
                    // now per-seam instead of once).
                    applyFadeIn(audio, seamTarget(), fileToPlay.fadeIn)
                } else {
                    // A fade-out with no fade-in must not end the sound: the
                    // seam faded down to silence, so the level has to come
                    // back, or the loop would be silent from the first repeat.
                    audio.volume = seamTarget()
                }
                // The paused flag can change after the seek settles. Event and
                // watchdog checks cover that deferred pause as well as an end.
                loopRecovery.check()
            }
            const seekTo = () => {
                if (audio.stopped) {
                    return
                }
                loopRecovery.check()
                if (audio.seeking) return
                if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
                    return
                }
                const len = audio.duration
                const pu = normalizeFadeSeconds(fileToPlay.playUntil || 0)
                const loopPoint = pu > 0 ? Math.min(pu, len) : len
                const fo = normalizeFadeSeconds(fileToPlay.fadeOut || 0)
                if (fo > 0 && !audio._seamFadeOut) {
                    const fadeStart = Math.max(0, loopPoint - fo)
                    if (audio.currentTime >= fadeStart) {
                        // Ramp down over the time that is actually left, so the
                        // ramp lands ON the seam rather than past it. The
                        // 20 ms of slack covers the watchdog's own granularity.
                        audio._seamFadeOut = true
                        fadeOutAudio(audio, Math.max(0.05, loopPoint - audio.currentTime - 0.02), null)
                    }
                }
                if (audio.currentTime >= loopPoint) {
                    atSeam()
                }
            }
            audio.loopWatch = setInterval(seekTo, 50)

            // Backstop only: if the watchdog was starved past the end anyway,
            // resume rather than let the sound die at the seam.
            audio.addEventListener('ended', () => {
                if (audio.stopped) {
                    cleanupAudio(audioInstanceKey, audio)
                    return
                }
                // A queued ended event may arrive after the watchdog already
                // rewound. Recover that seek without restarting its fade twice.
                if (audio.ended || audio.currentTime >= audibleEnd(audio.duration, fileToPlay.playUntil)) atSeam()
                else loopRecovery.check()
            })
        }

        return audio.play()
            .then(() => {
                if (audio.stopped) {
                    audio.pause()
                    audio.currentTime = 0
                    cleanupAudio(audioInstanceKey, audio)
                }
            })
            .catch(error => {
                if (audio.stopped) {
                    cleanupAudio(audioInstanceKey, audio)
                    return
                }
                console.error('Error playing sound:', error, soundUrl)
                cleanupAudio(audioInstanceKey, audio)
                if (options.current) throw error
            })
    }

    const isSoundPlaying = (soundId) => {
        return Object.values(pendingBundles).includes(soundId) || Array.from(audioElementsRef.current.values()).some(audio => audio._soundId === soundId || audio._bundleId === soundId)
    }

    // Instantly stop an audio instance and remove it from tracking
    const stopAudioInstance = (instanceKey, audio) => {
        if (!audio) {
            return
        }

        audio.stopped = true
        audio._loopRecovery?.dispose()
        audio._loopRecovery = null

        if (audio.fadeInInterval) {
            clearInterval(audio.fadeInInterval)
            audio.fadeInInterval = null
        }
        if (audio.fadeOutInterval) {
            clearInterval(audio.fadeOutInterval)
            audio.fadeOutInterval = null
        }
        if (audio.loopWatch) {
            clearInterval(audio.loopWatch)
            audio.loopWatch = null
        }
        if (audio.timer) {
            clearTimeout(audio.timer)
            audio.timer = null
        }

        audio.volume = 0
        audio.pause()
        audio.currentTime = 0

        if (audio._blobUrl) {
            URL.revokeObjectURL(audio._blobUrl)
            audio._blobUrl = null
        }

        audioElementsRef.current.delete(instanceKey)

        setSoundInstances(prev => {
            const newState = { ...prev }
            delete newState[instanceKey]
            return newState
        })
    }

    // Stop every playing instance of a sound, regardless of edit mode
    const stopSoundInstances = (soundId) => {
        setPendingBundles(previous => Object.fromEntries(Object.entries(previous).filter(([, id]) => id !== soundId)))
        playbackRequests.stopSound(soundId)
        Array.from(audioElementsRef.current.entries())
            .filter(([, audio]) => audio._soundId === soundId || audio._bundleId === soundId)
            .forEach(([instanceKey, audio]) => {
                stopAudioInstance(instanceKey, audio)
            })
    }

    const stopSound = (sound) => {
        stopSoundInstances(sound.id)
    }

    const stopAllAudio = () => {
        setPendingBundles({})
        playbackRequests.stopAll()
        const audioInstances = Array.from(audioElementsRef.current.entries())

        audioInstances.forEach(([instanceKey, audio]) => {
            stopAudioInstance(instanceKey, audio)
        })
    }

    // Stop one trigger. If this sound was started as part of a primed group, the
    // whole group stops - one card is one action to the user, even when it made
    // three sounds. A sound playing on its own still stops just its own
    // instances, and stopAllSounds is unaffected either way.
    const stopTrigger = (sound) => {
        const entries = Array.from(audioElementsRef.current.entries())
        const own = entries.filter(([, audio]) => audio._soundId === sound.id || audio._bundleId === sound.id)
        const groupId = own.map(([, audio]) => audio._primeGroup).find(Boolean)
        if (!groupId) {
            stopSound(sound)
            return
        }
        playbackRequests.stopGroup(groupId)
        entries
            .filter(([, audio]) => audio._primeGroup === groupId)
            .forEach(([instanceKey, audio]) => stopAudioInstance(instanceKey, audio))
    }

    // The single trigger chokepoint. Card click, keyboard and any future hotkey
    // all come through here, so priming has exactly one place to test.
    const playWithPrimes = async (sound, current) => {
        if (editMode) return
        // Read AND clear the authoritative ref synchronously, before the first
        // await. Reading from state instead would let a second trigger fired in
        // the same tick read the pre-consume value and replay the primes. The
        // badges vanish immediately too, which is what one-shot should look like.
        const ids = Array.from(primedRef.current)
        setPrimeHistory([])
        primedRef.current = new Set()
        setPrimedSoundIds(new Set())

        const primeGroupId = ids.length > 0 ? mintId('primegroup') : null
        const requests = [playSound(sound, { primeGroupId, current })]
        flashFiredPrimes(ids.filter(id => id !== sound.id && soundById.has(id)))

        for (const id of ids) {
            // Priming a sound and then playing that sound must not double it.
            if (id === sound.id) continue
            const primed = soundById.get(id)
            // A primed sound that has since been deleted, or whose file cannot be
            // resolved, is skipped rather than allowed to break the primary
            // trigger. Not awaited: the primes are meant to fire alongside.
            if (!primed) continue
            requests.push(playSound(primed, { primeGroupId, current }).catch(() => {}))
        }
        await Promise.all(requests)
    }

    const soundTargets = hotkeyTargets(allSoundContainers())
    const macroRuns = useMacroRuns({
        sounds: soundTargets,
        canRun: () => !editMode && readProfileIndex().activeProfileId === activeProfileId,
        play: playWithPrimes,
        stop: stopSoundInstances,
        stopAll: stopAllAudio,
    })
    useEffect(() => {
        if (editMode) macroRuns.cancelAll()
    }, [editMode, macroRuns.cancelAll])

    const stopAllSounds = () => {
        macroRuns.cancelAll()
        stopAllAudio()
    }
    const saveMacros = payload => {
        const next = requireMacros(payload)
        writeProfileValue(activeProfileId, MACROS_KEY, JSON.stringify(next))
        for (const id of macroRuns.running) {
            const previous = macroState.payload.macros.find(row => row.id === id)
            const replacement = next.macros.find(row => row.id === id)
            if (JSON.stringify(previous) !== JSON.stringify(replacement)) macroRuns.cancel(id)
        }
        setMacroState(inspectMacros(next))
    }
    const hotkeyTargetList = [...soundTargets, ...macroState.payload.macros.map(macro => ({
        macro, sound: { id: macro.id, name: macro.name }, label: `Macro / ${macro.name}`, target: { macroId: macro.id },
    }))]
    const fireControl = resolved => {
        if (resolved.macro) macroRuns.run(resolved.macro)
        else playWithPrimes(resolved.sound).catch(err => console.error('Hotkey playback failed:', err))
    }
    const controlRevision = () => JSON.stringify([
        readProfileIndex().activeProfileId,
        readProfileValue(activeProfileId, HOTKEYS_KEY),
        readProfileValue(activeProfileId, MACROS_KEY),
        soundTargets.map(entry => [entry.target, entry.sound.syncId]),
    ])
    const previewControls = file => {
        if (readProfileIndex().activeProfileId !== activeProfileId) throw new Error('The active profile changed. Reopen Settings.')
        if (hotkeyState.error || macroState.error) {
            throw new Error('Repair the existing controls before importing.')
        }
        const current = { hotkeys: hotkeyState.payload, macros: macroState.payload }
        return { revision: controlRevision(), plan: planControlImport(file, current, soundTargets, () => mintId('control')) }
    }
    const applyControls = ({ revision, plan }) => {
        if (controlRevision() !== revision || readProfileIndex().activeProfileId !== activeProfileId) {
            throw new Error('The profile or its controls changed. Preview the import again.')
        }
        writeProfileValues(activeProfileId, {
            [HOTKEYS_KEY]: JSON.stringify(plan.hotkeys),
            [MACROS_KEY]: JSON.stringify(plan.macros),
        })
        macroRuns.cancelAll()
        setHotkeyState(inspectHotkeys(plan.hotkeys))
        setMacroState(inspectMacros(plan.macros))
    }
    const exportControls = async () => {
        if (bundleBusy) return false
        if (hotkeyState.error || macroState.error) throw new Error('Repair saved hotkeys or macros before exporting.')
        setBundleBusy('export')
        try {
            const bytes = encodeControls(refreshHotkeys(hotkeyState.payload, hotkeyTargetList), macroState.payload, soundTargets)
            const filename = `SpellCaster-controls.${CONTROL_EXTENSION}`
            if (isTauri) {
                const path = await pickSavePath(filename, CONTROL_EXTENSION, 'SpellCaster controls')
                if (!path) return false
                const { writeFile, readFile } = await import('@tauri-apps/plugin-fs')
                await grantPickedPath(path)
                await runBundleStep(() => writeFile(path, bytes), 'Writing controls')
                const saved = await runBundleStep(() => readFile(path), 'Verifying controls')
                if (saved.length !== bytes.length || saved.some((byte, index) => byte !== bytes[index])) {
                    throw new Error('The controls file could not be verified after saving.')
                }
            } else {
                const url = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }))
                const link = document.createElement('a')
                link.href = url
                link.download = filename
                document.body.appendChild(link)
                link.click()
                link.remove()
                setTimeout(() => URL.revokeObjectURL(url), 60000)
            }
            return true
        } finally {
            setBundleBusy(null)
        }
    }
    const readControlBytes = async selected => {
        if (bundleBusy) return null
        setBundleBusy('import')
        try {
            if (!isTauri) return new Uint8Array(await runBundleStep(() => selected.arrayBuffer(), 'Reading controls'))
            const path = await pickOpenPath(CONTROL_EXTENSION, 'SpellCaster controls')
            if (!path) return null
            const { readFile } = await import('@tauri-apps/plugin-fs')
            await grantPickedPath(path)
            return await runBundleStep(() => readFile(path), 'Reading controls')
        } finally {
            setBundleBusy(null)
        }
    }
    // All interactive overlays share this gate. Reading the active index also
    // blocks the interval between a synchronous switch and React's remount.
    const hotkeyBlocked = editMode || isPanelOpen || showSoundModal || pendingIconFile ||
        showCharacterModal || showCategoryModal || showGroupModal || showMoveCopyModal ||
        showSettingsModal || showHelpGuide || !!bundleEditor || showAboutModal || showRestoreConfirm || showDeleteConfirm || !!bundleBusy
    const globalHotkeys = useGlobalShortcuts({ native: isTauri, profileId: activeProfileId,
        rows: hotkeyState.payload.bindings.filter(row => row.global && resolveHotkey(row, hotkeyTargetList)),
        blocked: hotkeyBlocked,
        onTrigger: id => {
            if (hotkeyBlocked || dragRef.current || readProfileIndex().activeProfileId !== activeProfileId ||
                globalHotkeys.focused() && document.activeElement?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return
            const binding = hotkeyState.payload.bindings.find(row => row.id === id)
            const resolved = binding && resolveHotkey(binding, hotkeyTargetList)
            if (resolved) fireControl(resolved)
        } })
    const globalShortcutErrors = Object.entries(globalHotkeys.errors).filter(([id]) => id === '__system' || hotkeyState.payload.bindings.some(row => row.id === id && row.global))
    useEffect(() => {
        const key = event => {
            if (hotkeyBlocked || dragRef.current || readProfileIndex().activeProfileId !== activeProfileId ||
                !hotkeyEventAllowed(event)) return
            if (globalHotkeys.owns(event)) { event.preventDefault(); return }
            const binding = hotkeyState.payload.bindings.find(row => hotkeySignature(row) === hotkeySignature({ code: event.code, modifiers: hotkeyModifiers(event) }))
            const resolved = binding && resolveHotkey(binding, hotkeyTargetList)
            if (!resolved) return
            event.preventDefault()
            fireControl(resolved)
        }
        document.addEventListener('keydown', key)
        return () => document.removeEventListener('keydown', key)
    })

    useEffect(() => {
        if ((tabType === 'characters' && !charactersGroupVisible) || (tabType === 'environment' && !environmentGroupVisible) ||
            (tabType === 'groups' && !groups.length && defaultTab !== 'groups')) {
            setTabType(defaultTab)
            setActiveTab('')
        } else if (tabType === 'characters' && characters.length > 0 && !activeTab) {
            setActiveTab(characters[0].id)
        } else if (tabType === 'environment' && environmentSounds.length > 0 && !activeTab) {
            setActiveTab(environmentSounds[0].category)
        } else if (tabType === 'groups' && groups.length > 0 && !activeTab) {
            setActiveTab(groups[0].id)
        }
    }, [tabType, characters, environmentSounds, groups, activeTab, charactersGroupVisible, environmentGroupVisible, defaultTab])

    // Keep the selected group-category valid for the currently-open group:
    // default to the first category whenever the stored selection is missing.
    useEffect(() => {
        if (tabType === 'groups' && activeGroup) {
            const mode = activeGroup.mode || 'environment'
            if (mode === 'environment') {
                const cats = activeGroup.categories || []
                if (cats.length && !cats.some(c => c.category === activeGroupCategory)) {
                    setActiveGroupCategory(cats[0].category)
                } else if (!cats.length && activeGroupCategory) {
                    setActiveGroupCategory('')
                }
            } else {
                const chars = activeGroup.characters || []
                if (chars.length && !chars.some(c => c.id === activeGroupCharacterId)) {
                    setActiveGroupCharacterId(chars[0].id)
                } else if (!chars.length && activeGroupCharacterId) {
                    setActiveGroupCharacterId('')
                }
            }
        }
    }, [tabType, activeGroup, activeGroupCategory, activeGroupCharacterId])

    // Toggle a group's mode between 'environment' and 'characters', CONVERTING
    // the existing entries to the target representation:
    //   environment -> characters: each category becomes a character (name + sounds kept)
    //   characters  -> environment: each character becomes a category (name + sounds kept)
    // The source array is cleared, so a group holds one representation at a time;
    // names and sounds survive the round-trip (only container ids are regenerated).
    const toggleGroupMode = (groupId) => {
        setGroups(prev => prev.map(group => {
            if (group.id !== groupId) return group
            const convertingToCharacters = group.mode !== 'characters'
            if (convertingToCharacters) {
                const converted = (group.categories || []).map(cat => ({
                    id: mintId('gchar'),
                    name: cat.category,
                    // The icon carries across the conversion. An empty icon stays
                    // empty, so the row then falls back to the default for its new
                    // representation (User for characters, Music for categories).
                    icon: cat.icon || '',
                    sounds: cat.sounds || []
                }))
                return {
                    ...group,
                    mode: 'characters',
                    categories: [],
                    characters: [...(group.characters || []), ...converted]
                }
            } else {
                const converted = (group.characters || []).map(ch => ({
                    id: mintId('gcat'),
                    category: ch.name,
                    icon: ch.icon || '',
                    sounds: ch.sounds || []
                }))
                return {
                    ...group,
                    mode: 'environment',
                    characters: [],
                    categories: [...(group.categories || []), ...converted]
                }
            }
        }))
    }

    // Set when a localStorage write fails, so the user is told instead of
    // silently losing the change on the next reload.
    const [saveError, setSaveError] = useState(null)

    useEffect(() => {
        if (isTauri) return
        let mounted = true
        migrateWebUploads(activeProfileId).catch(error => {
            console.error('Browser upload migration failed; original files retained:', error)
            if (mounted) setSaveError(`Existing uploads could not be moved to browser file storage. Originals were retained. ${error.message}`)
        })
        return () => { mounted = false }
    }, [activeProfileId])

    // Declared as a function so it is hoisted and usable by the earlier
    // file-upload helper below.
    function reportSaveFailure(scope, err) {
        console.error(`Failed to save ${scope}:`, err)
        setSaveError(describeSaveFailure(scope, err))
    }

    // Save one React commit as one board transaction. The fixed profile ID and
    // full remount still prevent writes into a different profile on switching.
    useEffect(() => {
        try {
            writeProfileValues(activeProfileId, {
                ttrpg_characters: JSON.stringify(characterRecords),
                ttrpg_environment: JSON.stringify(environmentRecords),
                ttrpg_groups: JSON.stringify(groupRecords),
                [DELETED_BUILTIN_GROUPS_KEY]: activeGroupDeletions.length ? JSON.stringify(activeGroupDeletions) : null,
            })
            if (deletedBuiltinGroups.length !== activeGroupDeletions.length) setDeletedBuiltinGroups(activeGroupDeletions)
            setSaveError(null)
        } catch (err) {
            reportSaveFailure('your board', err)
        }
    }, [characterRecords, environmentRecords, groupRecords])
    useEffect(() => {
        if (characters.length > 0 && !activeCharacterId) {
            setActiveCharacterId(characters[0].id)
        }
        if (environmentSounds.length > 0 && !activeEnvironmentId) {
            setActiveEnvironmentId(environmentSounds[0].category)
        }
        if (groups.length > 0 && !activeGroupId) {
            setActiveGroupId(groups[0].id)
        }
    }, [characters, environmentSounds, groups, activeCharacterId, activeEnvironmentId, activeGroupId])

    useEffect(() => {
        const savedSettings = readProfileValue(activeProfileId, 'backgroundSettings')
        if (savedSettings) {
            const settings = safeParse(savedSettings, {})
            backgroundSettingsRef.current = settings
            setBackgroundSettings(settings)
            applyBackgroundSettings(settings)
        }
    }, [])

    // Preview with DOM transforms only. React's stored lists change once, on drop.
    const beginSoundDrag = (event, draggedId, containerType, containerId, groupId) => {
        if (dragRef.current || event.isPrimary === false) return
        event.preventDefault()
        const card = event.currentTarget
        const source = card.closest('[data-sound-layout]')
        const grid = source?.parentElement
        if (!grid) return
        const nodes = [...grid.children].filter(el => el.hasAttribute('data-sound-layout'))
        const from = nodes.indexOf(source)
        if (from < 0) return
        nodes.forEach(el => el.getAnimations().forEach(a => a.cancel()))
        const rects = nodes.map(el => el.getBoundingClientRect())
        const gridRect = grid.getBoundingClientRect()
        let scroller = grid.parentElement
        while (scroller && !(/auto|scroll/.test(window.getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) scroller = scroller.parentElement
        const anchor = scroller?.style.overflowAnchor
        const state = { draggedId, from, target: from, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false, valid: false, cancel: null,
            sourceRef: { containerType, containerId, groupId: groupId || null }, transferTarget: null, tray: false }
        const startX = event.clientX, startY = event.clientY
        let ghost = null, placeholder = null, frame = null, ended = false
        try { card.setPointerCapture(event.pointerId) } catch { /* capture may be unavailable */ }
        const update = () => {
            if (!state.active || ended) return
            ghost.style.transform = `translate3d(${state.x - startX}px, ${state.y - startY}px, 0)`
            const now = grid.getBoundingClientRect()
            const ox = now.left - gridRect.left, oy = now.top - gridRect.top
            const clip = scroller?.getBoundingClientRect() || { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
            state.valid = state.x >= Math.max(now.left, clip.left) && state.x <= Math.min(now.right, clip.right) && state.y >= Math.max(now.top, clip.top) && state.y <= Math.min(now.bottom, clip.bottom)
            if (!state.valid && !state.tray && (state.y < 90 || state.x < 12 || state.x > window.innerWidth - 12)) {
                state.tray = true; setDropTrayOpen(true)
            }
            const hit = document.elementFromPoint(state.x, state.y)?.closest('[data-transfer-drop]')
            let drop = null
            try { if (hit) drop = JSON.parse(hit.dataset.transferDrop) } catch { /* stale destination */ }
            if (sameTransferRef(drop, state.sourceRef)) drop = null
            state.transferTarget = drop
            document.querySelectorAll('[data-transfer-hover]').forEach(el => {
                if (el !== hit || !drop) { el.removeAttribute('data-transfer-hover'); el.style.outline = '' }
            })
            if (hit && drop) { hit.setAttribute('data-transfer-hover', ''); hit.style.outline = '2px solid var(--theme-accent)' }
            let target = from, nearest = Infinity
            if (state.valid) rects.forEach((r, i) => {
                const distance = Math.hypot(state.x - (r.left + ox + r.width / 2), state.y - (r.top + oy + r.height / 2))
                if (distance < nearest) { nearest = distance; target = i }
            })
            placeholder.style.visibility = state.valid && !drop ? 'visible' : 'hidden'
            const slot = rects[target]
            placeholder.style.left = `${slot.left + ox}px`
            placeholder.style.top = `${slot.top + oy}px`
            if (target === state.target) return
            state.target = target
            const order = nodes.filter(el => el !== source)
            order.splice(target, 0, source)
            for (const [index, el] of order.entries()) {
                if (el === source) continue
                const original = rects[nodes.indexOf(el)], destination = rects[index]
                const dx = destination.left - original.left, dy = destination.top - original.top
                const transform = `translate(${dx}px, ${dy}px)`
                if (el.style.transform === transform || (!el.style.transform && dx === 0 && dy === 0)) continue
                const before = el.getBoundingClientRect()
                el.getAnimations().forEach(a => a.cancel())
                el.style.transform = transform
                if (reorderAnimationEnabled) el.animate([
                    { transform: `translate(${before.left - original.left - ox}px, ${before.top - original.top - oy}px)` }, { transform }
                ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
            }
        }
        const tick = () => {
            if (ended) return
            if (!grid.isConnected) { state.cancel(); return }
            if (scroller) {
                const r = scroller.getBoundingClientRect()
                if (state.x >= r.left && state.x <= r.right && state.y >= r.top && state.y <= r.bottom) {
                    const speed = state.y < r.top + 40 ? -Math.min(14, (r.top + 40 - state.y) / 3) : state.y > r.bottom - 40 ? Math.min(14, (state.y - r.bottom + 40) / 3) : 0
                    scroller.scrollTop += speed
                }
            }
            const tray = document.querySelector('[data-transfer-drop-list]')
            if (tray) {
                const r = tray.getBoundingClientRect()
                if (state.x >= r.left && state.x <= r.right && state.y >= r.top && state.y <= r.bottom) {
                    tray.scrollTop += state.y < r.top + 28 ? -8 : state.y > r.bottom - 28 ? 8 : 0
                }
            }
            update()
            frame = window.requestAnimationFrame(tick)
        }
        const finish = commit => {
            if (ended) return
            ended = true
            window.cancelAnimationFrame(frame)
            document.removeEventListener('pointermove', move)
            document.removeEventListener('pointerup', up)
            document.removeEventListener('pointercancel', cancel)
            document.removeEventListener('keydown', key, true)
            window.removeEventListener('blur', cancel)
            window.removeEventListener('resize', cancel)
            const transfer = commit && state.active && state.transferTarget
            const changed = commit && state.active && !transfer && state.valid && state.target !== from
            const before = changed ? new Map(nodes.map(el => [el, el === source ? ghost.getBoundingClientRect() : el.getBoundingClientRect()])) : null
            for (const el of nodes) {
                el.getAnimations().forEach(a => a.cancel())
                el.style.transform = ''
            }
            source.style.visibility = ''
            ghost?.remove()
            placeholder?.remove()
            try { card.releasePointerCapture(event.pointerId) } catch { /* capture may already be released */ }
            dragRef.current = null
            setDraggedSoundId(null)
            setDropTrayOpen(false)
            document.querySelectorAll('[data-transfer-hover]').forEach(el => { el.removeAttribute('data-transfer-hover'); el.style.outline = '' })
            if (transfer) transferSound(draggedId, state.transferTarget, 'move', state.sourceRef)
            if (changed) moveSound(draggedId, nodes[state.target].dataset.soundLayout, containerType, containerId, groupId, before)
            if (scroller) window.requestAnimationFrame(() => { scroller.style.overflowAnchor = anchor })
        }
        const move = e => {
            if (e.pointerId !== state.pointerId) return
            state.x = e.clientX; state.y = e.clientY
            if (!state.active && Math.abs(state.x - startX) + Math.abs(state.y - startY) < 4) return
            e.preventDefault()
            if (!state.active) {
                state.active = true
                ghost = source.cloneNode(true)
                ghost.removeAttribute('data-sound-layout')
                ghost.setAttribute('data-sound-drag-ghost', '')
                ghost.dataset.pointerId = String(state.pointerId)
                ghost.setAttribute('aria-hidden', 'true')
                ghost.inert = true
                ghost.querySelectorAll('[data-sound-card]').forEach(el => el.removeAttribute('data-sound-card'))
                ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
                Object.assign(ghost.style, { position: 'fixed', left: rects[from].left + 'px', top: rects[from].top + 'px', width: rects[from].width + 'px', height: rects[from].height + 'px', zIndex: '1000', pointerEvents: 'none', margin: '0', opacity: '0.95' })
                placeholder = document.createElement('div')
                placeholder.setAttribute('data-sound-drag-placeholder', '')
                Object.assign(placeholder.style, { position: 'fixed', width: rects[from].width + 'px', height: rects[from].height + 'px', pointerEvents: 'none', zIndex: '30', border: '2px dashed var(--theme-accent)', borderRadius: '12px' })
                document.body.append(placeholder, ghost)
                source.style.visibility = 'hidden'
                if (scroller) scroller.style.overflowAnchor = 'none'
                setDraggedSoundId(draggedId)
                frame = window.requestAnimationFrame(tick)
            }
            update()
        }
        const up = e => { if (e.pointerId === state.pointerId) { state.x = e.clientX; state.y = e.clientY; update(); finish(true) } }
        const cancel = e => { if (!e || e.pointerId === undefined || e.pointerId === state.pointerId) finish(false) }
        const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false) } }
        state.cancel = () => finish(false)
        dragRef.current = state
        document.addEventListener('pointermove', move, { passive: false })
        document.addEventListener('pointerup', up)
        document.addEventListener('pointercancel', cancel)
        document.addEventListener('keydown', key, true)
        window.addEventListener('blur', cancel)
        window.addEventListener('resize', cancel)
    }

    // Render individual sound card
    const renderSoundCard = (sound, containerType, containerId, splitTarget = null) => {
        const displayName = soundDisplayName(sound, t)
        const actionSize = isMobile
            ? Math.round(Math.max(22, 26 * boxSize))
            : Math.round(Math.min(44, Math.max(22, 30 * boxSize)))
        const actionIconSize = isMobile
            ? Math.round(Math.max(8, 10 * boxSize))
            : Math.round(Math.min(24, Math.max(12, 16 * boxSize)))
        const isPlaying = isSoundPlaying(sound.id)
        const IconComponent = getSoundIcon(sound.type)
        const isDragging = draggedSoundId === sound.id
        // Show the in-flight drag value so the slider tracks the pointer, and fall
        // back to the persisted field (absent === 100%).
        const cardVolume = cardVolumeDraft && cardVolumeDraft.soundId === sound.id
            ? cardVolumeDraft.level
            : normalizeSoundVolume(sound.volume)
        const cardVolumePercent = Math.round(cardVolume * 100)
const isPrimedCard = !editMode && isPrimed(sound.id)
const wasFired = !editMode && firedPrimeIds.includes(sound.id)

        return (
            <div
                key={sound.id}
                data-sound-layout={sound.id}
                // Two levels: the outer div is the grid cell and owns the volume row,
                // the inner one is the card's positioning context so the edit-mode
                // buttons keep anchoring to the card rather than to the taller stack.
                className="group relative shrink-0 flex flex-col gap-1"
                style={{ width: `${140 * boxSize}px` }}
            >
                <div className="relative">
                    <div
                        data-sound-card
                        data-sound-id={sound.id}
                        data-primed={isPrimedCard ? 'true' : undefined}
                        data-fired={wasFired ? 'true' : undefined}
                        role="button"
                        tabIndex={editMode ? -1 : 0}
                        aria-disabled={editMode}
                        aria-pressed={isPrimedCard}
                        draggable={false}
                        onPointerDown={(e) => {
                            armPrimeHold(sound.id, e)
                            if (editMode && e.button === 0) beginSoundDrag(e, sound.id, containerType, containerId, splitTarget?.groupId || null)
                        }}
                        onClick={() => {
                            if (editMode) return
                            // A hold that already primed must not also play: the
                            // release produces this click.
                            if (suppressNextClickRef.current) {
                                suppressNextClickRef.current = false
                                return
                            }
                            playWithPrimes(sound).catch(err => console.error('Sound playback failed:', err))
                        }}
                        onKeyDown={(e) => {
                            if (editMode) return
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                playWithPrimes(sound).catch(err => console.error('Sound playback failed:', err))
                            }
                        }}
                        // Desktop priming gesture. preventDefault() is required
                        // either way: these cards are div role="button", not
                        // <button>, so there is no native behaviour to suppress
                        // and the WebView2/browser menu opens over the app.
                        // Touch is excluded because the long-press has already
                        // primed by then, and toggling twice would un-prime.
                        onContextMenu={(e) => {
                            e.preventDefault()
                            if (editMode || e.pointerType === 'touch') return
                            togglePrime(sound.id)
                        }}
                        className={`w-full aspect-square bg-dark-700 border rounded-xl hover:bg-dark-600 transition-all duration-200 flex flex-col items-center justify-center overflow-hidden ${isPlaying && !editMode ? 'ring-2 ring-lime-500' : ''
                            } ${isDragging ? 'opacity-40' : ''} ${editMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                        style={{
                            backgroundColor: 'var(--theme-bg-secondary)',
                            borderColor: sound.color,
                            padding: `${8 * boxSize}px`,
                            borderRadius: '12px',
                            touchAction: editMode ? 'none' : undefined,
                            // A long press on touch would otherwise raise the OS
                            // text-selection callout, and text selection is never
                            // wanted on a button-like card.
                            userSelect: 'none',
                            WebkitTouchCallout: 'none',
                            ...getGlowEffectStyle(sound)
                        }}
                    >
                        <div
                            className="flex flex-col items-center justify-center w-full"
                            style={{
                                marginBottom: `${4 * boxSize}px`
                            }}
                        >
                            {isSoundBundle(sound) && !sound.iconDisplayName ? renderIcon(sound.icon || 'Music2', { fallback: <Music2 size={40 * boxSize} />, size: 40 * boxSize }) : sound.icon ? (
                                <img
                                    src={tintedIcons[`${sound.icon}|${sound.color || 'default'}|${sound.brightness || 1}`] || loadedIcons[sound.icon] || `/assets/${sound.icon}`}
                                    alt={displayName}
                                    className="mb-1 object-contain shrink-0"
                                    style={{
                                        width: `${48 * boxSize}px`,
                                        height: `${48 * boxSize}px`
                                    }}
                                />
                            ) : (
                                <IconComponent
                                    size={40 * boxSize}
                                    className="mb-1 shrink-0"
                                    style={sound.color === 'transparent' ? {
                                        filter: `brightness(0) saturate(100%) invert(1) sepia(1) saturate(10) hue-rotate(${getHueRotateFromColor(sound.color)}deg) brightness(${sound.brightness || 1})`
                                    } : sound.color !== '#84cc16' ? {
                                        filter: `sepia(0.5) saturate(200%) hue-rotate(${getHueRotateFromColor(sound.color)}deg) brightness(${sound.brightness || 1})`
                                    } : {}}
                                />
                            )}

                            <div
                                className="font-medium text-center truncate w-full px-1 shrink-0"
                                style={{
                                    fontSize: `${16 * boxSize}px`,
                                    lineHeight: `${24 * boxSize}px`
                                }}
                            >
                                {displayName}
                            </div>
                            <div data-sound-type
                                className="text-slate-400 text-center truncate w-full px-1 shrink-0"
                                style={{
                                    fontSize: `${11 * boxSize}px`,
                                    lineHeight: `${16 * boxSize}px`
                                }}
                            >
                                {isSoundBundle(sound) ? t("{} sounds · Bundle", liveBundleMembers(sound).length) : soundDisplayType(sound.type, t)}
                            </div>

                            {/* Loop Indicator */}
                            {!editMode && sound.loop && (
                                <InfinityIcon
                                    className="absolute text-blue-500"
                                    size={12 * boxSize}
                                    style={{
                                        bottom: `${8 * boxSize}px`,
                                        right: `${8 * boxSize}px`
                                    }}
                                    title={t("Looping enabled")}
                                />
                            )}

                            {/* Multi-file Indicator */}
                            {!editMode && sound.files && sound.files.length > 1 && (
                                <Shuffle
                                    className="absolute text-purple-500"
                                    size={12 * boxSize}
                                    style={{
                                        top: `${8 * boxSize}px`,
                                        right: `${8 * boxSize}px`
                                    }}
                                    title={t("{} files available", sound.files.length)}
                                />
                            )}

                            {/* Primed indicator. Top-left is the one free corner:
                                bottom-right is the loop badge, top-right the
                                multi-file badge and bottom-left the stop button,
                                and top-left only carries the delete button in
                                edit mode - where priming is disabled anyway. */}
                            {isPrimedCard && (
                                <span
                                    data-prime-badge={sound.id}
                                    className="absolute top-1 left-1 z-10 flex items-center rounded-full bg-amber-500 text-dark-900 font-semibold px-1.5 py-0.5 pointer-events-none"
                                    style={{ fontSize: `${9 * boxSize}px` }}
                                    title={t("Primed: plays alongside the next sound you play")}
                                >
                                    <Zap size={10 * boxSize} className="shrink-0 mr-0.5" />
                                    {t("Primed")}
                                </span>
                            )}

                            {/* Primed / just-fired tint. A separate overlay element
                                rather than a ring class on the card: the card
                                already carries lime rings for playing and
                                drag-over, and two ring-colour classes on one
                                element resolve by stylesheet order, not by the
                                order they appear in the class attribute. */}
                            {(isPrimedCard || wasFired) && (
                                <div
                                    data-prime-overlay={sound.id}
                                    aria-hidden="true"
                                    className={`absolute inset-0 rounded-xl border-2 pointer-events-none ${isPrimedCard ? 'border-amber-400' : 'border-amber-200 opacity-60'}`}
                                />
                            )}

                            {/* Stop Button */}
                            {isPlaying && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        stopTrigger(sound)
                                    }}
                                    className="absolute bottom-2 left-2 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10"
                                    title={t("Stop Sound")}
                                >
                                    <Square size={12} />
                                </button>
                            )}
                        </div>
                    </div>

                {/* Edit Mode Actions */}
                {editMode && (
                    <>
                        <button
                            onClick={() => handleDeleteSound(sound.id)}
                            className={`absolute top-1 left-1 p-0.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 ${isMobile ? 'flex items-center justify-center opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                            style={{ width: actionSize, height: actionSize }}
                            title={t("Delete Sound")}
                        >
                            <Trash2 size={actionIconSize} />
                        </button>
                        <button
                            onClick={async () => { if (splitTarget) setSplitSoundTarget(splitTarget); if (isSoundBundle(sound)) setBundleEditor(sound); else await openEditSoundModal(sound) }}
                            className={`absolute top-1 right-1 p-0.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors z-10 ${isMobile ? 'flex items-center justify-center opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                            style={{ width: actionSize, height: actionSize }}
                            title={isSoundBundle(sound) ? t("Edit Sound Bundle") : t("Edit Sound")}
                        >
                            <Edit size={actionIconSize} />
                        </button>
                        {/* Bottom-centre: both top corners are taken by delete and
                            edit. Anchored to this stack, not the card, so it does
                            not inherit the card's pointerdown drag handler. */}
                        <button
                            onClick={() => openMoveCopyModal(sound, containerType, containerId, splitTarget)}
                            className={`absolute bottom-1 left-1/2 -translate-x-1/2 p-0.5 rounded-full bg-purple-600 text-white hover:bg-purple-700 transition-colors z-10 ${isMobile ? 'flex items-center justify-center opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                            style={{ width: actionSize, height: actionSize }}
                            title={t("Move or Copy Sound")}
                        >
                            <ArrowRightLeft size={actionIconSize} />
                        </button>
                    </>
                )}
                </div>

                {/* Per-sound volume. Sits OUTSIDE the role="button" card, for two
                    reasons: it never inherits the card's click (so dragging it cannot
                    play the sound) or its edit-mode pointerdown drag, and it keeps
                    an interactive control out of a button role. Adjusts the level of
                    sounds that are already playing or looping. */}
                <div className="flex items-center gap-1 px-0.5 shrink-0">
                    <span
                        className="text-[9px] text-slate-500 tabular-nums w-6 shrink-0 text-right"
                        aria-hidden="true"
                    >
                        {cardVolumePercent}%
                    </span>
                    <input
                        type="range"
                        data-sound-volume={sound.id}
                        min="0"
                        max="1"
                        step="0.01"
                        value={cardVolume}
                        aria-label={t("{} volume", displayName)}
                        aria-valuenow={cardVolumePercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        title={t("{} volume: {}% (trim on the master volume)", displayName, cardVolumePercent)}
                        onChange={(e) => previewCardVolume(sound.id, e.target.value)}
                        onPointerUp={(e) => commitCardVolume(sound.id, e.target.value)}
                        onKeyUp={(e) => commitCardVolume(sound.id, e.target.value)}
                        onBlur={(e) => commitCardVolume(sound.id, e.target.value)}
                        className="slider slider-compact h-3 min-w-0 flex-1 cursor-pointer"
                    />
                </div>
            </div>
        )
    }

    const renderBuiltinGroupTab = (type, { selected, onSelect, split = false }) => {
        const isCharacters = type === 'characters'
        if (!(isCharacters ? charactersGroupVisible : environmentGroupVisible)) return null
        const name = builtinGroupName(type)
        const label = split ? t(isCharacters ? 'Default Characters' : 'Default Environments') : name
        return <div key={type} className="flex shrink-0 items-center gap-1">
            <button type="button" data-tab={split ? undefined : type} data-builtin-group={type} onClick={onSelect}
                className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium ${isMobile ? 'min-h-11' : ''} ${selected ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}>
                <span className="flex items-center gap-1.5">
                    {renderIcon(isCharacters ? charSectionIcon : envSectionIcon, { size: 14, fallback: isCharacters ? <User size={14} /> : <Music size={14} /> })}
                    <span className={isMobile ? 'max-w-[120px] truncate' : 'truncate'}>{label}</span>
                </span>
            </button>
            {editMode && <button type="button" data-delete-builtin-group={type} title={t("Delete Group: {}", name)} aria-label={t("Delete group {}", name)}
                onClick={() => requestDeleteBuiltinGroup(type)}
                className="flex min-h-8 min-w-8 items-center justify-center rounded-lg bg-dark-700 text-red-400 hover:bg-red-700 hover:text-white">
                <Trash2 size={14} />
            </button>}
        </div>
    }

    const helpExamples = () => {
        const containers = allSoundContainers()
        const character = containers.find(row => ['character', 'groupCharacter'].includes(row.containerType))
        const category = containers.find(row => row.containerType === 'environment' && row.label === 'Environmental Effects')
            || containers.find(row => ['environment', 'group'].includes(row.containerType))
        const groupNames = [charactersGroupVisible && t('Characters'), environmentGroupVisible && t('Environment')].filter(Boolean)
        const exampleSounds = category?.sounds.filter(sound => !isSoundBundle(sound)).slice(0, 2).map(sound => soundDisplayName(sound, t))
        return {
            Group: groupNames.length === 2 ? t('{} and {}', ...groupNames) : groupNames[0] || groups[0]?.name,
            Character: character && t('{} in {}', character.label, character.groupName || t('Characters')),
            Category: category && t('{} in {}', category.label, category.groupName || t('Environment')),
            'Sound Bundle': exampleSounds?.length === 2
                ? t('Example only · A bundle in {} could play {} together.', category.label, t('{} and {}', ...exampleSounds))
                : t('Example only · A Storm bundle could play rain and thunder together.'),
        }
    }

    // Render complete section panel (Sidebar + Grid)
    const renderPanelSection = (type) => {
        const isCharSection = type === 'characters'
        const selection = isCharSection ? splitCharSelection : splitEnvSelection

        const setSelection = (sel) => {
            if (isCharSection) setSplitCharSelection(sel)
            else setSplitEnvSelection(sel)
        }

        const chosenSource = isCharSection ? splitCharSource : splitEnvSource
        const builtinVisible = isCharSection ? charactersGroupVisible : environmentGroupVisible

        // Switch which source this panel shows ('top' or a group id). Clears the
        // member selection so the grid resets to its placeholder until a member
        // is picked.
        const selectPanelSource = (s) => {
            if (isCharSection) setSplitCharSource(s)
            else setSplitEnvSource(s)
            setSelection(null)
        }

        // Group sections for this panel: characters panel lists groups in
        // 'characters' mode (their characters), environment panel lists groups
        // in 'environment' mode (their categories). Every group of the matching
        // mode is listed (even empty ones) so freshly created groups appear and
        // can be populated via the edit-mode add buttons.
        const groupSections = groups
            .filter(g => isCharSection
                ? g.mode === 'characters'
                : (g.mode || 'environment') !== 'characters')
            .map(g => ({ group: g, items: isCharSection ? (g.characters || []) : (g.categories || []) }))
        const source = chosenSource === 'top' && !builtinVisible ? (groupSections[0]?.group.id ?? null) : chosenSource
        const sourceGroup = groups.find(g => g.id === source)

        // Resolve the container the grid should show + how sound ops route.
        const resolveActive = () => {
            if (!selection) return null
            if (selection.kind === 'group') {
                const group = groups.find(grp => grp.id === selection.groupId)
                if (!group) return null
                if (isCharSection) {
                    const item = (group.characters || []).find(ch => ch.id === selection.itemId)
                    if (!item) return null
                    return {
                        displayName: item.name,
                        sounds: item.sounds || [],
                        containerType: 'groupCharacter',
                        containerId: item.id,
                        groupName: group.name,
                        splitTarget: { groupId: group.id, containerType: 'groupCharacter', itemId: item.id }
                    }
                }
                const item = (group.categories || []).find(cat => cat.category === selection.itemId)
                if (!item) return null
                return {
                    displayName: item.category,
                    sounds: item.sounds || [],
                    containerType: 'group',
                    containerId: item.category,
                    groupName: group.name,
                    splitTarget: { groupId: group.id, containerType: 'group', itemId: item.category }
                }
            }
            if (isCharSection) {
                const item = characters.find(c => c.id === selection.id)
                if (!item) return null
                return {
                    displayName: item.name,
                    sounds: item.sounds || [],
                    containerType: 'character',
                    containerId: item.id,
                    splitTarget: { groupId: null, containerType: 'character', itemId: item.id }
                }
            }
            const item = environmentSounds.find(e => e.category === selection.id)
            if (!item) return null
            return {
                displayName: item.category,
                sounds: item.sounds || [],
                containerType: 'environment',
                containerId: item.category,
                splitTarget: { groupId: null, containerType: 'environment', itemId: item.category }
            }
        }
        const activeItem = resolveActive()

        // Edit target helpers: groupId is null for top-level items. These never
        // consult tabType/activeGroup so split view routing is unambiguous.
        const handlePanelEditItem = (groupId, itemId) => {
            if (groupId) {
                if (isCharSection) {
                    const group = groups.find(g => g.id === groupId)
                    const ch = (group?.characters || []).find(c => c.id === itemId)
                    if (!ch) return
                    setGroupEditTargetId(groupId)
                    setCharacterFormData({ name: ch.name, icon: ch.icon || '' })
                    setEditingCharacter(ch)
                    setShowCharacterModal(true)
                } else {
                    const group = groups.find(g => g.id === groupId)
                    const cat = (group?.categories || []).find(c => c.category === itemId)
                    if (!cat) return
                    setGroupEditTargetId(groupId)
                    setCategoryFormData({ name: itemId, icon: cat.icon || '' })
                    setEditingCategory(cat)
                    setShowCategoryModal(true)
                }
            } else if (isCharSection) {
                const character = characters.find(c => c.id === itemId)
                if (!character) return
                setGroupEditTargetId(null)
                setCharacterFormData({ name: character.name, icon: character.icon || '' })
                setEditingCharacter(character)
                setShowCharacterModal(true)
            } else {
                const category = environmentSounds.find(e => e.category === itemId)
                if (!category) return
                setGroupEditTargetId(null)
                setCategoryFormData({ name: itemId, icon: category.icon || '' })
                setEditingCategory(category)
                setShowCategoryModal(true)
            }
        }

        const handlePanelDeleteItem = (groupId, itemId) => {
            setPendingDeleteGroupId(groupId)
            setItemToDelete(itemId)
            setDeleteType(groupId
                ? (isCharSection ? 'groupCharacter' : 'groupCategory')
                : (isCharSection ? 'character' : 'category'))
            setShowDeleteConfirm(true)
        }

        const handlePanelAddSound = () => {
            if (!activeItem) return
            openAddSoundModal(activeItem.containerType === 'group' || activeItem.containerType === 'groupCharacter'
                ? 'groups'
                : isCharSection ? 'characters' : 'environment', activeItem.splitTarget)
        }

        const handlePanelAddItem = () => {
            setGroupEditTargetId(source === 'top' ? null : source)
            if (isCharSection) {
                setCharacterFormData({ name: '', icon: '' })
                setEditingCharacter(null)
                setShowCharacterModal(true)
            } else {
                setCategoryFormData({ name: '', icon: '' })
                setEditingCategory(null)
                setShowCategoryModal(true)
            }
        }

        const isTopActive = (id) => selection?.kind === 'top' && selection.id === id
        const isGroupItemActive = (groupId, itemId) =>
            selection?.kind === 'group' && selection.groupId === groupId && selection.itemId === itemId

        const hasAnyItems = isCharSection
            ? characters.length > 0 || groupSections.length > 0
            : environmentSounds.length > 0 || groupSections.length > 0

        return (
            <div className="flex flex-col md:flex-row gap-4 h-full">
                {/* Mini Sidebar */}
                <div className="w-full md:w-64 shrink-0 bg-dark-800 rounded-xl p-4 flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-semibold">{isCharSection ? t("Characters") : t("Environments")}</h2>
                        <button
                            onClick={() => setEditMode(!editMode)}
                            className={`px-3 py-2 rounded-lg transition-colors ${editMode ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                }`}
                            title={t("Toggle Edit Mode")}
                        >
                            <Edit size={16} />
                        </button>
                    </div>

                    {/* Source Pill Row: default members + matching groups, like the single-view tab bar */}
                    <div
                        ref={isCharSection ? splitCharTabBarRef : splitEnvTabBarRef}
                        className={`flex space-x-2 mb-4 overflow-x-auto flex-nowrap ${(isCharSection ? splitCharTabBarScrollable : splitEnvTabBarScrollable) ? '' : 'no-scrollbar'}`}
                    >
                        {renderBuiltinGroupTab(type, { selected: source === 'top', onSelect: () => selectPanelSource('top'), split: true })}
                        {groupSections.map(section => (
                            <button
                                key={section.group.id}
                                onClick={() => selectPanelSource(section.group.id)}
                                className={`shrink-0 px-3 py-2 rounded-lg text-sm font-medium ${source === section.group.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                    }`}
                            >
                                <span className="flex items-center gap-1.5">
                                    {renderIcon(section.group.icon, {
                                        size: 14,
                                        fallback: <span className="text-[10px] font-semibold leading-none">{(section.group.name.charAt(0) || 'G').toUpperCase()}</span>
                                    })}
                                    <span className="truncate">{section.group.name}</span>
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Panel-Specific Edit Actions */}
                    {editMode && source && (
                        <div className="flex flex-col gap-2 mb-4 pb-4 border-b border-dark-700">
                            {!activeItem && <p className="text-xs text-slate-400">{isCharSection ? t("Add a character first to add sounds.") : t("Add a category first to add sounds.")}</p>}
                            {isCharSection ? (
                                <>
                                    <button
                                        onClick={handlePanelAddItem}
                                        className="flex items-center space-x-2 px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-slate-200"
                                    >
                                        <User size={16} />
                                        <span>{t("Add Character")}</span>
                                    </button>
                                    <button
                                        onClick={handlePanelAddSound}
                                        disabled={!activeItem}
                                        title={activeItem ? undefined : (isCharSection ? t("Add a character first to add sounds.") : t("Add a category first to add sounds."))}
                                        className="flex items-center space-x-2 px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Plus size={16} />
                                        <span>{t(selection?.kind === 'group' && activeItem ? 'Add Sound' : 'Add Sound to Character')}</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handlePanelAddItem}
                                        className="flex items-center space-x-2 px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-slate-200"
                                    >
                                        <Folder size={16} />
                                        <span>{t("Add Category")}</span>
                                    </button>
                                    <button
                                        onClick={handlePanelAddSound}
                                        disabled={!activeItem}
                                        title={activeItem ? undefined : (isCharSection ? t("Add a character first to add sounds.") : t("Add a category first to add sounds."))}
                                        className="flex items-center space-x-2 px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Plus size={16} />
                                        <span>{t(selection?.kind === 'group' && activeItem ? 'Add Sound' : 'Add Sound to Environment')}</span>
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    <div className="space-y-2 flex-1 min-h-0 overflow-y-auto">
                        {!hasAnyItems && (
                            <p className="text-center text-xs text-slate-500 px-2 py-4">
                                {t(source ? (isCharSection ? 'No characters yet. Toggle Edit Mode to add one.' : 'No categories yet. Toggle Edit Mode to add one.') : 'No groups of this type.')}
                            </p>
                        )}
                        {source === 'top' ? (
                            <>
                                {isCharSection && characters.map(c => (
                                    <div key={c.id} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'character', containerId: c.id, groupId: null })}
                                            onClick={() => setSelection({ kind: 'top', id: c.id })}
                                            className={`w-full text-left px-4 py-3 rounded-lg text-base flex items-center space-x-3 transition-colors ${isTopActive(c.id) ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(c.icon, { fallback: <User className="shrink-0" size={16} /> })}
                                            <span className="truncate">{c.name}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handlePanelDeleteItem(null, c.id)}
                                                    className={`absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                    title={t("Delete Character")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handlePanelEditItem(null, c.id)}
                                                    className={`absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                    title={t("Edit Character")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}
                                {!isCharSection && environmentSounds.map(e => (
                                    <div key={e.category} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'environment', containerId: e.category, groupId: null })}
                                            onClick={() => setSelection({ kind: 'top', id: e.category })}
                                            className={`w-full text-left px-4 py-3 rounded-lg text-base flex items-center space-x-3 transition-colors ${isTopActive(e.category) ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(e.icon, { fallback: <Music className="shrink-0" size={16} /> })}
                                            <span className="truncate">{e.category}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handlePanelDeleteItem(null, e.category)}
                                                    className={`absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                    title={t("Delete Category")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handlePanelEditItem(null, e.category)}
                                                    className={`absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                    title={t("Edit Category")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </>
                        ) : (
                            <>
                                {sourceGroup && (isCharSection ? (sourceGroup.characters || []) : (sourceGroup.categories || [])).length === 0 && (
                                    <p className="text-center text-xs text-slate-500 px-2 py-2">
                                        {isCharSection ? t("No characters in this group.") : t("No categories in this group.")}
                                    </p>
                                )}
                                {sourceGroup && (isCharSection ? (sourceGroup.characters || []) : (sourceGroup.categories || [])).map(item => {
                                    const itemId = isCharSection ? item.id : item.category
                                    const isActive = isGroupItemActive(source, itemId)
                                    return (
                                        <div key={itemId} className="relative group">
                                            <button
                                                data-transfer-drop={JSON.stringify({ containerType: isCharSection ? 'groupCharacter' : 'group', containerId: itemId, groupId: source })}
                                                onClick={() => setSelection({ kind: 'group', groupId: source, itemId })}
                                                className={`w-full text-left px-4 py-3 rounded-lg text-base flex items-center space-x-3 transition-colors ${isActive ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                    } ${editMode ? 'pt-8' : ''}`}
                                            >
                                                {renderIcon(item.icon, { fallback: isCharSection ? <User className="shrink-0" size={16} /> : <Music className="shrink-0" size={16} /> })}
                                                <span className="truncate">{isCharSection ? item.name : item.category}</span>
                                            </button>
                                            {editMode && (
                                                <>
                                                    <button
                                                        onClick={() => handlePanelDeleteItem(source, itemId)}
                                                        className={`absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                        title={isCharSection ? t("Delete Character") : t("Delete Category")}
                                                    >
                                                        <Trash2 size={12} />
                                                    </button>
                                                    <button
                                                        onClick={() => handlePanelEditItem(source, itemId)}
                                                        className={`absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors ${isMobile ? 'opacity-100' : 'flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                                        title={isCharSection ? t("Edit Character") : t("Edit Category")}
                                                    >
                                                        <Edit size={12} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    )
                                })}
                            </>
                        )}
                    </div>
                </div>

                {/* Sound Grid */}
                <div className="flex-1 min-h-0 min-w-0 bg-dark-800 rounded-xl p-4 overflow-y-auto" data-transfer-drop={activeItem ? JSON.stringify({ containerType: activeItem.containerType, containerId: activeItem.containerId, groupId: activeItem.splitTarget?.groupId || null }) : undefined}>
                    <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-lg font-semibold text-slate-200 truncate">
                        {activeItem
                            ? (activeItem.groupName ? `${activeItem.groupName}, ${activeItem.displayName}` : activeItem.displayName)
                            : (isCharSection ? t("Select Character") : t("Select Category"))}
                    </h2>
                    <div className="flex gap-1 shrink-0">
                        {renderPrimeButton(activeItem?.sounds, t("Prime all"))}
                        {renderTransferButton(activeItem ? { containerType: activeItem.containerType, containerId: activeItem.containerId, groupId: activeItem.splitTarget?.groupId || null } : null)}
                        {editMode && sourceGroup && <button data-transfer-group title={t("Move or Copy Group")} onClick={() => openContainerTransfer({ containerType: 'groupRoot', containerId: sourceGroup.id, groupId: sourceGroup.id })} className="px-2 py-1 rounded-lg bg-dark-700 text-xs text-lime-400">{t("Group")}</button>}
                    </div>
                    </div>
                    <div className="flex flex-wrap gap-4" data-transfer-drop={activeItem ? JSON.stringify({ containerType: activeItem.containerType, containerId: activeItem.containerId, groupId: activeItem.splitTarget?.groupId || null }) : undefined}>
                        {activeItem?.sounds?.map(sound => renderSoundCard(
                            sound,
                            activeItem.containerType,
                            activeItem.containerId,
                            activeItem.splitTarget || null
                        ))}
                    </div>
                </div>
            </div>
        )
    }

    // The import summary the banner below renders. Kept out of the JSX because it
    // is three sentences of pluralisation, and a bundle with no audio files is a
    // perfectly normal thing to import (§7 - a board of shipped sounds has none).
    const importNoticeSummary = (() => {
        if (!importNotice) return null
        const added = importNotice.imported || 0
        const skipped = importNotice.skipped || 0
        const parts = []
        parts.push(t(added === 1 ? '{} file added' : '{} files added', added))
        if (skipped > 0) parts.push(t('{} already present', skipped))
        const dropped = (importNotice.dropped || []).length
        if (dropped > 0) {
            parts.push(t(dropped === 1 ? '{} sound skipped: this app does not have the audio for it' : '{} sounds skipped: this app does not have the audio for them', dropped))
        }
        if (importNotice.dataVersionSkew) {
            parts.push(t("the bundle's data version ({}) was migrated forward to this app's ({})", importNotice.dataVersionSkew.bundle, importNotice.dataVersionSkew.app))
        }
        return parts.join('; ') + '.'
    })()

    return (
        <div className="app-container h-screen flex flex-col bg-dark-900 text-slate-200">
            {/* The two top banners, in one wrapper.

                The wrapper exists for one reason: on Android the webview is edge to
                edge (targetSdk 36), so whatever is FIRST in this flex column is drawn
                under the status bar. Every other edge of this app compensates for
                that - the mobile header with max(env(safe-area-inset-top), 12px), the
                scroll containers with the bottom inset - and these two did not. That
                put the import banner's Dismiss button in the strip the status bar
                swallows touches, so on Android it could not be closed at all.

                The padding goes on the wrapper rather than on either banner, because
                "which one is first" is a runtime fact: an import can show the summary
                with no save error, and a failed write can show the alert with no
                summary. One wrapper is the only place that question does not have to
                be asked twice. It is a no-op on desktop, where the inset is 0. */}
            {(importNotice || saveError || macroRuns.error || globalShortcutErrors.length > 0) && (
                <div
                    className="shrink-0"
                    style={isMobile ? { paddingTop: 'env(safe-area-inset-top)' } : undefined}
                >
                    {playbackNotice && <p role="alert" className="px-3 py-2 text-amber-300">{playbackNotice}<button type="button" onClick={() => setPlaybackNotice('')} className="ml-3 underline">{t("Dismiss")}</button></p>}
                    {macroRuns.error && !showSettingsModal && <p role="alert" className="px-3 py-2 text-amber-300">{macroRuns.error}</p>}
                    {/* Import summary. It renders on the mount AFTER the import's remount,
                        because that is the only place a message about it can survive: the
                        Settings modal it was triggered from is gone by then (§9.2). */}
                    {importNotice && (
                        <div role="status" data-import-notice className="flex items-start gap-3 px-4 py-2.5 bg-lime-800 text-white">
                            <Upload size={18} className="shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold truncate">
                                    {importNotice.mode === 'merge' ? t("Merged") : t("Imported")} &quot;{importNotice.profileName}&quot;
                                </p>
                                <p className="text-xs opacity-90 break-words">{importNoticeSummary}</p>
                                {(importNotice.files || []).length > 0 && (
                                    <details className="mt-1 text-xs opacity-90">
                                        <summary className="cursor-pointer select-none">
                                            {t(importNotice.files.length === 1 ? '{} file in the bundle' : '{} files in the bundle', importNotice.files.length)}
                                        </summary>
                                        <ul className="mt-1 space-y-0.5 break-words">
                                            {importNotice.files.map(f => (
                                                <li key={f.path} className="flex gap-2">
                                                    <span className="shrink-0 opacity-75">{f.status}</span>
                                                    <span className="truncate">{f.label || f.path}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </div>
                            <button
                                onClick={() => setImportNotice(null)}
                                className="shrink-0 min-h-[44px] min-w-[44px] -my-2 flex items-center justify-center rounded-lg hover:bg-lime-900 transition-colors"
                                title={t("Dismiss")}
                                aria-label={t("Dismiss import summary")}
                            >
                                <X size={18} />
                            </button>
                        </div>
                    )}
                    {globalShortcutErrors.length > 0 && <div role="alert" data-global-shortcut-error className="flex items-center gap-3 px-4 py-2 bg-amber-900 text-amber-100">
                        <p className="flex-1 min-w-0 text-sm break-words">{globalShortcutErrors[0][1]}</p>
                        <button className="min-h-[44px] px-3 rounded-lg bg-dark-800 shrink-0 text-sm" onClick={() => { setSettingsSection('Hotkeys'); setShowSettingsModal(true) }}>{t("Review hotkeys")}</button>
                    </div>}
                    {/* Save failure banner: a failed localStorage write is otherwise invisible */}
                    {saveError && (
                        <div role="alert" className="flex items-start gap-3 px-4 py-2.5 bg-red-700 text-white">
                            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold">{t("Change not saved")}</p>
                                <p className="text-xs opacity-90 break-words">{saveError} {t("It will be lost when you close the app.")}</p>
                            </div>
                            <button
                                onClick={() => setSaveError(null)}
                                className="shrink-0 min-h-[44px] min-w-[44px] -my-2 flex items-center justify-center rounded-lg hover:bg-red-800 transition-colors"
                                title={t("Dismiss")}
                                aria-label={t("Dismiss save error")}
                            >
                                <X size={18} />
                            </button>
                        </div>
                    )}
                </div>
            )}
            {/* Header */}
            <header className="app-header shrink-0 bg-dark-800 border-b border-dark-700">
                {/* Mobile Header */}
                {isMobile ? (
                    <div className="w-full px-4 pb-2 pt-3" style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center space-x-2">
                                <img src="/assets/Icon.png" alt={t("App Icon")} className="h-10 w-10 shrink-0" />
                                <h1 title="The SpellCaster" className="min-w-0 truncate text-2xl font-fantaisie tracking-wider">The SpellCaster</h1>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                                {/* Priming is one-shot, so mis-primes are likely and
                                    un-priming one card at a time is a poor way out. */}
                                {renderUndoPriming()}
                                {primedSoundIds.size > 0 && (
                                    <button
                                        onClick={clearAllPrimes}
                                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors"
                                        title={t("Clear {} primed sound(s)", primedSoundIds.size)}
                                    >
                                        <RotateCcw size={18} />
                                    </button>
                                )}
                                <button
                                    onClick={stopAllSounds}
                                    disabled={Object.keys(soundInstances).length === 0 && Object.keys(pendingBundles).length === 0 && macroRuns.running.length === 0}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:bg-dark-700 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
                                    title={t("Stop All Sounds")}
                                >
                                    <Square size={18} />
                                </button>
                                <button
                                    onClick={openSettingsModal}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-dark-700 text-slate-300 hover:bg-dark-600 transition-colors"
                                    data-open-settings title={t("Settings")}
                                >
                                    <Settings size={18} />
                                </button>
                                <button type="button" title={t("Help")} aria-label={t("Help")} data-open-help onClick={() => setShowHelpGuide(true)} className="min-h-[44px] min-w-[44px] rounded-lg bg-dark-700 hover:bg-dark-600 transition-colors text-lg font-bold text-slate-200">?</button>
                            </div>
                        </div>
                        <div className="flex items-center justify-center gap-2 mt-2">
                            <Volume2 size={16} className="text-slate-300 shrink-0 -mr-1" />
                            <input
                                type="number"
                                min="0"
                                max="100"
                                inputMode="numeric"
                                value={volumeFocused ? volumeInput : Math.round(masterVolume * 100)}
                                onFocus={() => {
                                    setVolumeInput(Math.round(masterVolume * 100).toString())
                                    setVolumeFocused(true)
                                }}
                                onChange={(e) => {
                                    const raw = e.target.value
                                    setVolumeInput(raw)
                                    const parsed = parseInt(raw, 10)
                                    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                        updateMasterVolume(parsed / 100)
                                    }
                                }}
                                onBlur={() => {
                                    setVolumeFocused(false)
                                    const parsed = parseInt(volumeInput, 10)
                                    const clamped = Number.isNaN(parsed) ? 100 : Math.max(0, Math.min(100, parsed))
                                    updateMasterVolume(clamped / 100)
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.currentTarget.blur()
                                    }
                                }}
                                className="no-spin text-xs text-slate-400 bg-transparent w-[3ch] p-0 text-right shrink-0"
                                title={t("Volume: {}%", Math.round(masterVolume * 100))}
                            />
                            <span className="text-xs text-slate-400 shrink-0 -ml-1">%</span>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.01"
                                value={masterVolume}
                                onChange={(e) => updateMasterVolume(parseFloat(e.target.value))}
                                className="slider min-h-[44px] w-[90px]"
                                title={t("Volume: {}%", Math.round(masterVolume * 100))}
                            />
                            <div className="w-px h-6 bg-dark-600 shrink-0"></div>
                            <ZoomIn size={16} className="text-slate-300 shrink-0 -mr-1" />
                            <input
                                type="number"
                                min="50"
                                max="200"
                                inputMode="numeric"
                                value={boxSizeFocused ? boxSizeInput : Math.round(boxSize * 100)}
                                onFocus={() => {
                                    setBoxSizeInput(Math.round(boxSize * 100).toString())
                                    setBoxSizeFocused(true)
                                }}
                                onChange={(e) => {
                                    const raw = e.target.value
                                    setBoxSizeInput(raw)
                                    const parsed = parseInt(raw, 10)
                                    if (!Number.isNaN(parsed) && parsed >= 50 && parsed <= 200) {
                                        handleBoxSizeChange(parsed / 100)
                                    }
                                }}
                                onBlur={() => {
                                    setBoxSizeFocused(false)
                                    const parsed = parseInt(boxSizeInput, 10)
                                    const clamped = Number.isNaN(parsed) ? 50 : Math.max(50, Math.min(200, parsed))
                                    handleBoxSizeChange(clamped / 100)
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.currentTarget.blur()
                                    }
                                }}
                                className="no-spin text-xs text-slate-400 bg-transparent w-[3ch] p-0 text-right shrink-0"
                                title={t("Box Size: {}%", Math.round(boxSize * 100))}
                            />
                            <span className="text-xs text-slate-400 shrink-0 -ml-1">%</span>
                            <input
                                type="range"
                                min="0.5"
                                max="2.0"
                                step="0.1"
                                value={boxSize}
                                onChange={(e) => handleBoxSizeChange(parseFloat(e.target.value))}
                                className="slider min-h-[44px] w-[90px]"
                                title={t("Box Size: {}%", Math.round(boxSize * 100))}
                            />
                        </div>
                    </div>
                ) : (
                /* Desktop Header */
                <div className="w-full px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            <div className="flex items-center space-x-2 shrink-0">
                                <img src="/assets/Icon.png" alt={t("App Icon")} className="h-8 w-8" />
                                <h1 className="text-2xl font-fantaisie tracking-wider whitespace-nowrap">The SpellCaster</h1>
                            </div>

                            {/* Split View Toggle - Responsive Layout */}
                            <div className="h-6 w-px bg-dark-600 mx-1 hidden md:block"></div>
                            <div className="flex items-center space-x-2 bg-dark-900 px-2.5 py-1 rounded-lg border border-dark-600 shrink-0">
                                <span className="text-xs font-medium text-slate-300 leading-tight text-center hidden sm:inline">
                                    {t("Split View")}
                                </span>
                                <span className="text-xs font-medium text-slate-300 sm:hidden">{t("Split View")}</span>
                                <button
                                    type="button"
                                    data-split-view aria-label={t("Split View")}
                                    onClick={() => setIsSplitView(!isSplitView)}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 ${isSplitView ? 'bg-lime-600' : 'bg-dark-600'
                                        }`}
                                >
                                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${isSplitView ? 'translate-x-5' : 'translate-x-1'
                                        }`} />
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            {/* Volume Slider */}
                            <div className="flex items-center space-x-2">
                                <Volume2 size={20} className="text-slate-300" />
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.01"
                                    value={masterVolume}
                                    onChange={(e) => updateMasterVolume(parseFloat(e.target.value))}
                                    className="slider w-24"
                                    title={t("Volume: {}%", Math.round(masterVolume * 100))}
                                />
                                <div className="flex items-center">
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={volumeFocused ? volumeInput : Math.round(masterVolume * 100)}
                                        onFocus={() => {
                                            setVolumeInput(Math.round(masterVolume * 100).toString())
                                            setVolumeFocused(true)
                                        }}
                                        onChange={(e) => {
                                            const raw = e.target.value
                                            setVolumeInput(raw)
                                            const parsed = parseInt(raw, 10)
                                            if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
                                                updateMasterVolume(parsed / 100)
                                            }
                                        }}
                                        onBlur={() => {
                                            setVolumeFocused(false)
                                            const parsed = parseInt(volumeInput, 10)
                                            const clamped = Number.isNaN(parsed) ? 100 : Math.max(0, Math.min(100, parsed))
                                            updateMasterVolume(clamped / 100)
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.currentTarget.blur()
                                            }
                                        }}
                                        className="w-14 bg-dark-700 border border-dark-600 rounded-lg px-2 py-1 text-sm text-slate-300 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                        title={t("Volume (%)")}
                                    />
                                    <span className="text-sm text-slate-400 ml-1">%</span>
                                </div>
                            </div>

                            {/* Box Size Slider */}
                            <div className="flex items-center space-x-2">
                                <ZoomIn size={20} className="text-slate-300" />
                                <input
                                    type="range"
                                    min="0.5"
                                    max="2.0"
                                    step="0.1"
                                    value={boxSize}
                                    onChange={(e) => handleBoxSizeChange(parseFloat(e.target.value))}
                                    className="slider w-20"
                                    title={t("Box Size: {}%", Math.round(boxSize * 100))}
                                />
                                <div className="flex items-center">
                                    <input
                                        type="number"
                                        min="50"
                                        max="200"
                                        value={boxSizeFocused ? boxSizeInput : Math.round(boxSize * 100)}
                                        onFocus={() => {
                                            setBoxSizeInput(Math.round(boxSize * 100).toString())
                                            setBoxSizeFocused(true)
                                        }}
                                        onChange={(e) => {
                                            const raw = e.target.value
                                            setBoxSizeInput(raw)
                                            const parsed = parseInt(raw, 10)
                                            if (!Number.isNaN(parsed) && parsed >= 50 && parsed <= 200) {
                                                handleBoxSizeChange(parsed / 100)
                                            }
                                        }}
                                        onBlur={() => {
                                            setBoxSizeFocused(false)
                                            const parsed = parseInt(boxSizeInput, 10)
                                            const clamped = Number.isNaN(parsed) ? 50 : Math.max(50, Math.min(200, parsed))
                                            handleBoxSizeChange(clamped / 100)
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.currentTarget.blur()
                                            }
                                        }}
                                        className="w-14 bg-dark-700 border border-dark-600 rounded-lg px-2 py-1 text-sm text-slate-300 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                        title={t("Box Size (%)")}
                                    />
                                    <span className="text-sm text-slate-400 ml-1">%</span>
                                </div>
                            </div>

                            {renderUndoPriming()}
                            {/* Clear Primed Sounds Button */}
                            {primedSoundIds.size > 0 && (
                                <button
                                    onClick={clearAllPrimes}
                                    className="px-4 py-2 rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors flex items-center gap-2"
                                    title={t("Clear {} primed sound(s)", primedSoundIds.size)}
                                >
                                    <RotateCcw size={20} />
                                    <span className="text-sm tabular-nums">{primedSoundIds.size}</span>
                                </button>
                            )}

                            {/* Stop All Sounds Button */}
                            <button
                                onClick={stopAllSounds}
                                disabled={Object.keys(soundInstances).length === 0 && Object.keys(pendingBundles).length === 0 && macroRuns.running.length === 0}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:bg-dark-700 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
                                title={t("Stop All Sounds")}
                            >
                                <Square size={20} />
                            </button>

                            {/* Fullscreen Button */}
                            <button
                                onClick={toggleFullscreen}
                                className={`px-4 py-2 rounded-lg transition-colors ${
                                    isFullscreen 
                                    ? 'bg-lime-600 text-white hover:bg-lime-700' 
                                    : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                }`}
                                title={isFullscreen ? t("Exit Fullscreen") : t("Enter Fullscreen")}
                            >
                                <Maximize size={20} />
                            </button>

                            {/* Settings Button */}
                            <button
                                onClick={openSettingsModal}
                                className="px-4 py-2 rounded-lg bg-dark-700 text-slate-300 hover:bg-dark-600 transition-colors"
                                data-open-settings title={t("Settings")}
                            >
                                <Settings size={20} />
                            </button>
                            <button type="button" title={t("Help")} aria-label={t("Help")} data-open-help onClick={() => setShowHelpGuide(true)} className="min-h-11 min-w-11 rounded-lg bg-dark-700 hover:bg-dark-600 transition-colors text-xl font-bold text-slate-200">?</button>
                        </div>
                    </div>
                </div>
                )}
            </header>

            {/* Main Content */}
            <div className={`flex flex-col flex-1 overflow-y-auto w-full ${isMobile ? 'px-3 py-3' : 'px-6 py-6'}`} style={isMobile ? { paddingBottom: 'env(safe-area-inset-bottom)' } : undefined}>
                {/* Edit Mode Controls (Hidden in Split View, hidden on mobile - handled by chip bar) */}
                {editMode && !isSplitView && !isMobile && (
                    <div className="mb-6 p-3 bg-lime-600 text-white rounded-lg w-full mx-auto">
                        <div className="flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center space-x-2">
                                <Settings size={16} />
                                <span className="font-medium">{t("Edit Mode Active")}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={openAddGroupModal}
                                    className="flex items-center space-x-2 px-3 py-1 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                >
                                    <Folder size={16} />
                                    <span>{t("Add Group")}</span>
                                </button>
                                {tabType === 'characters' && (
                                    <button
                                        onClick={openAddCharacterModal}
                                        className="flex items-center space-x-2 px-3 py-1 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                    >
                                        <User size={16} />
                                        <span>{t("Add Character")}</span>
                                    </button>
                                )}
                                {tabType === 'groups' && activeGroup?.mode === 'characters' && (
                                    <button
                                        onClick={openAddCharacterModal}
                                        className="flex items-center space-x-2 px-3 py-1 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                    >
                                        <User size={16} />
                                        <span>{t("Add Character")}</span>
                                    </button>
                                )}
                                {(tabType === 'environment' || (tabType === 'groups' && activeGroup && activeGroup.mode !== 'characters')) && (
                                    <button
                                        onClick={openAddCategoryModal}
                                        className="flex items-center space-x-2 px-3 py-1 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                    >
                                        <Folder size={16} />
                                        <span>{t("Add Category")}</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => openAddSoundModal()}
                                    disabled={!canAddSound}
                                    title={canAddSound ? undefined : soundDestinationHint}
                                    className="flex items-center space-x-2 px-3 py-1 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Plus size={16} />
                                    <span>{t("Add Sound")}</span>
                                </button>
                            </div>
                        </div>
                        <div className="text-sm mt-1">{canAddSound ? t("Sounds are disabled in edit mode") : soundDestinationHint}</div>
                    </div>
                )}

                {isSplitView ? (
                    /* SPLIT VIEW LAYOUT */
                    <div className="flex flex-col space-y-4 flex-1 min-h-0">
                        <div className="flex flex-col xl:flex-row gap-6 flex-1 min-h-0 divide-y xl:divide-y-0 xl:divide-x divide-dark-700">
                            <div className="flex-1 min-w-0 min-h-0 pr-0 xl:pr-4">
                                {renderPanelSection('characters')}
                            </div>
                            <div className="flex-1 min-w-0 min-h-0 pt-6 xl:pt-0 xl:pl-4">
                                {renderPanelSection('environment')}
                            </div>
                        </div>
                    </div>
                ) : (
                    /* STANDARD SINGLE TAB VIEW LAYOUT */
                    <div className={isMobile ? 'flex flex-col gap-4 min-h-full' : 'flex flex-col lg:flex-row gap-6 flex-1 min-h-0'}>
                        {/* Mobile: Collapsible left navigation panel + grid */}
                        {isMobile && (
                            <div className="flex gap-3 items-stretch flex-1 min-h-full">
                                {/* Collapsed icon rail */}
                                <div className="bg-dark-800 rounded-xl p-2 flex flex-col items-center gap-2 shrink-0 w-14">
                                    <button
                                        onClick={() => setIsPanelOpen(true)}
                                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-dark-700 text-slate-300 hover:bg-dark-600 transition-colors"
                                        title={t("Open navigation")}
                                    >
                                        <Menu size={20} />
                                    </button>
                                    <div className="w-px h-2 bg-dark-600"></div>
                                    <div data-mobile-container-rail className="flex flex-col items-center gap-1.5">
                                        {(tabType === 'characters' ? characters
                                            : tabType === 'environment' ? environmentSounds
                                                : activeGroup?.mode === 'characters' ? activeGroup.characters || []
                                                    : activeGroup?.categories || []).map(item => {
                                            const isCharacter = tabType === 'characters' || activeGroup?.mode === 'characters'
                                            const id = isCharacter ? item.id : item.category
                                            const label = isCharacter ? item.name : item.category
                                            const selected = tabType !== 'groups' ? activeTab === id
                                                : isCharacter ? activeGroupCharacterId === id : activeGroupCategory === id
                                            const select = () => {
                                                if (tabType !== 'groups') selectItem(tabType, id)
                                                else if (isCharacter) selectGroupCharacter(id)
                                                else selectGroupCategory(id)
                                            }
                                            return (
                                                <button key={id} type="button" onClick={select} title={label}
                                                    aria-label={label} aria-pressed={selected}
                                                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors ${selected ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-400 hover:bg-dark-600'}`}>
                                                    {renderIcon(item.icon, { size: 18, fallback: isCharacter ? <User size={18} /> : <Music size={18} /> })}
                                                </button>
                                            )
                                        })}
                                    </div>
                                    {editMode && (
                                        <button type="button" onClick={openAddGroupModal} title={t("Add New Group")} aria-label={t("Add New Group")}
                                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-lime-600 text-white hover:bg-lime-700 transition-colors">
                                            <Plus size={18} />
                                        </button>
                                    )}
                                </div>

                                {/* Sound grid takes the rest */}
                                <div className="flex-1 min-w-0 flex flex-col">
                                    <div className="flex-1 min-w-0 bg-dark-800 rounded-xl p-3" data-transfer-drop={activeTransferRef ? JSON.stringify(activeTransferRef) : undefined} style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}>
                                        <div className="flex items-center justify-between mb-3">
                                            <h2
                                                onClick={() => {
                                                    if (!editMode || isPanelOpen) return
                                                    if (activeCharacter) {
                                                        handleEditCharacter(activeCharacter.id)
                                                    } else if (activeEnvironmentCategory?.category) {
                                                        handleEditCategory(activeEnvironmentCategory.category)
                                                    } else if (activeGroup?.mode === 'characters' && activeGroupCharacter) {
                                                        handleEditCharacter(activeGroupCharacter.id)
                                                    } else if (activeGroupCategoryObj) {
                                                        handleEditCategory(activeGroupCategoryObj.category)
                                                    } else if (activeGroup) {
                                                        handleEditGroup(activeGroup.id)
                                                    }
                                                }}
                                                className={`flex items-center gap-2 min-w-0 text-sm font-semibold ${editMode ? 'cursor-pointer text-lime-400' : ''}`}
                                            >
                                                {renderHeadingIcon(16)}
                                                <span className="truncate">{activeHeadingName}</span>
                                            </h2>
                                            <div className="flex items-center gap-2 shrink-0">
                                                {renderPrimeButton(activeHeadingEntity?.sounds, t("Prime all"))}
                                                {renderTransferButton(activeTransferRef)}
                                                {editMode && tabType === 'groups' && activeGroup && <button data-transfer-group title={t("Move or Copy Group")} onClick={() => openContainerTransfer({ containerType: 'groupRoot', containerId: activeGroup.id, groupId: activeGroup.id })} className="p-2 rounded-lg bg-dark-700 text-xs text-lime-400">{t("Group")}</button>}
                                                <button
                                                    onClick={() => { if (!isPanelOpen) setEditMode(!editMode) }}
                                                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors z-30 ${editMode ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'} ${isPanelOpen ? 'pointer-events-none opacity-40' : ''}`}
                                                    title={editMode ? t("Exit Edit Mode") : t("Enter Edit Mode")}
                                                >
                                                    <Edit size={16} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-4" data-transfer-drop={activeTransferRef ? JSON.stringify(activeTransferRef) : undefined}>
                                            {(activeCharacter?.sounds || activeEnvironmentCategory?.sounds || (activeGroup?.mode === 'characters' ? activeGroupCharacter?.sounds : activeGroupCategoryObj?.sounds) || []).map(sound => renderSoundCard(
                                                sound,
                                                activeCharacter ? 'character' : activeEnvironmentCategory ? 'environment' : (activeGroup?.mode === 'characters' ? 'groupCharacter' : 'group'),
                                                activeCharacter ? activeCharacter.id : activeEnvironmentCategory?.category || (activeGroup?.mode === 'characters' ? activeGroupCharacter?.id : activeGroupCategory)
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Drawer panel overlay */}
                                {isPanelOpen && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setIsPanelOpen(false)}
                                            aria-hidden="true"
                                        ></div>
                                        <div
                                            ref={drawerRef}
                                            role="dialog"
                                            aria-modal="true"
                                            aria-label={t("Navigation")}
                                            className="fixed top-0 left-0 bottom-0 w-[80%] max-w-[320px] bg-dark-950 z-50 shadow-2xl flex flex-col drawer-slide"
                                            style={{ paddingTop: 'max(env(safe-area-inset-top), 8px)', opacity: 0.9 }}>
                                            <div className="flex items-center justify-between p-3 border-b border-dark-700">
                                                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">{t("Navigate")}</h3>
                                                <button
                                                    ref={drawerCloseButtonRef}
                                                    onClick={() => setIsPanelOpen(false)}
                                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-dark-700 transition-colors"
                                                    title={t("Close")}
                                                    aria-label={t("Close navigation")}
                                                >
                                                    <X size={20} />
                                                </button>
                                            </div>

                                            <div className="p-3">
                                                <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar flex-nowrap">
                                                    {renderBuiltinGroupTab('characters', { selected: tabType === 'characters', onSelect: () => switchTab('characters') })}
                                                    {renderBuiltinGroupTab('environment', { selected: tabType === 'environment', onSelect: () => switchTab('environment') })}
                                                    {groups.map(group => (
                                                            <div key={group.id} className="relative shrink-0">
                                                                <button
                                                                    onClick={() => selectGroup(group.id)}
                                                                    className={`shrink-0 px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] ${tabType === 'groups' && activeTab === group.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                                        }`}
                                                                >
                                                                <span className="flex items-center gap-1.5">
                                                                        {renderIcon(group.icon, {
                                                                            size: 14,
                                                                            fallback: <span className="text-[10px] font-semibold leading-none">{(group.name.charAt(0) || 'G').toUpperCase()}</span>
                                                                        })}
                                                                        <span className="truncate max-w-[120px] pr-1">{group.name}</span>
                                                                </span>
                                                                </button>
                                                                {editMode && (
                                                                    <button
                                                                        onClick={() => handleDeleteGroup(group.id)}
                                                                        className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                                        title={t("Delete Group: {}", group.name)}
                                                                        aria-label={t("Delete group {}", group.name)}
                                                                    >
                                                                        <Trash2 size={10} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ))}
                                                </div>

                                                {editMode && (tabType !== 'groups' || activeGroup) && (
                                                    <div className="space-y-2 mb-3">
                                                        {!canAddSound && <p className="px-4 text-xs text-slate-400">{soundDestinationHint}</p>}
                                                        {charactersGroupVisible && <CollectionIconEditor
                                                            label={t("Characters icon")}
                                                            value={charSectionIcon}
                                                            fallback={<User size={14} />}
                                                            onChange={updateCharSectionIcon}
                                                        />}
                                                        {environmentGroupVisible && <CollectionIconEditor
                                                            label={t("Environment icon")}
                                                            value={envSectionIcon}
                                                            fallback={<Music size={14} />}
                                                            onChange={updateEnvSectionIcon}
                                                        />}
                                                    </div>
                                                )}

                                                {editMode && tabType === 'groups' && activeGroup && (
                                                    <div className="flex mb-3 rounded-lg overflow-hidden border border-dark-600">
                                                        <button
                                                            onClick={() => { toggleGroupMode(activeGroup.id) }}
                                                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium min-h-[44px] transition-colors ${activeGroup.mode === 'characters' ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                                                        >
                                                            <User size={14} />
                                                            <span>{t("Character Pack")}</span>
                                                        </button>
                                                        <button
                                                            onClick={() => { toggleGroupMode(activeGroup.id) }}
                                                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium min-h-[44px] transition-colors ${activeGroup.mode !== 'characters' ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                                                        >
                                                            <Music size={14} />
                                                            <span>{t("Environment Pack")}</span>
                                                        </button>
                                                    </div>
                                                )}
                                                {editMode && (tabType !== 'groups' || activeGroup) && (
                                                    <div className="space-y-2 mb-3">
                                                        {!canAddSound && <p className="px-4 text-xs text-slate-400">{soundDestinationHint}</p>}
                                                        {tabType === 'characters' ? (
                                                            <>
                                                                <button
                                                                    onClick={openAddCharacterModal}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px]"
                                                                >
                                                                    <User size={16} className="shrink-0" />
                                                                    <span>{t("Add Character")}</span>
                                                                </button>
                                                                <button
                                                                    onClick={() => openAddSoundModal('characters')}
                                                                    disabled={!canAddSound}
                                                                    title={canAddSound ? undefined : soundDestinationHint}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed"
                                                                >
                                                                    <Plus size={16} className="shrink-0" />
                                                                    <span>{t("Add Sound")}</span>
                                                                </button>
                                                            </>
                                                        ) : tabType === 'groups' && activeGroup?.mode === 'characters' ? (
                                                            <>
                                                                <button
                                                                    onClick={openAddCharacterModal}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px]"
                                                                >
                                                                    <User size={16} className="shrink-0" />
                                                                    <span>{t("Add Character")}</span>
                                                                </button>
                                                                <button
                                                                    onClick={() => openAddSoundModal('groups')}
                                                                    disabled={!canAddSound}
                                                                    title={canAddSound ? undefined : soundDestinationHint}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed"
                                                                >
                                                                    <Plus size={16} className="shrink-0" />
                                                                    <span>{t("Add Sound")}</span>
                                                                </button>
                                                            </>
                                                        ) : tabType === 'groups' ? (
                                                            <>
                                                                <button
                                                                    onClick={openAddCategoryModal}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px]"
                                                                >
                                                                    <Folder size={16} className="shrink-0" />
                                                                    <span>{t("Add Category")}</span>
                                                                </button>
                                                                <button
                                                                    onClick={() => openAddSoundModal('groups')}
                                                                    disabled={!canAddSound}
                                                                    title={canAddSound ? undefined : soundDestinationHint}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed"
                                                                >
                                                                    <Plus size={16} className="shrink-0" />
                                                                    <span>{t("Add Sound")}</span>
                                                                </button>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <button
                                                                    onClick={openAddCategoryModal}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px]"
                                                                >
                                                                    <Folder size={16} className="shrink-0" />
                                                                    <span>{t("Add Category")}</span>
                                                                </button>
                                                                <button
                                                                    onClick={() => openAddSoundModal('environment')}
                                                                    disabled={!canAddSound}
                                                                    title={canAddSound ? undefined : soundDestinationHint}
                                                                    className="w-full flex items-center space-x-3 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors text-sm text-lime-400 font-medium min-h-[44px] disabled:opacity-50 disabled:cursor-not-allowed"
                                                                >
                                                                    <Plus size={16} className="shrink-0" />
                                                                    <span>{t("Add Sound")}</span>
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex-1 overflow-y-auto no-scrollbar px-3 pb-4 space-y-1.5" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
                                                {tabType === 'characters' && characters.length === 0 && (
                                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No characters yet. Open Edit Mode to add one.")}</p>
                                                )}
                                                {tabType === 'environment' && environmentSounds.length === 0 && (
                                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No categories yet. Open Edit Mode to add one.")}</p>
                                                )}
                                                {tabType === 'groups' && activeGroup?.mode === 'characters' && (activeGroup?.characters || []).length === 0 && (
                                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No characters yet. Open Edit Mode to add one.")}</p>
                                                )}
                                                {tabType === 'groups' && !activeGroup && <p className="px-2 py-4 text-center text-xs text-slate-500">{t("No groups yet. Open Edit Mode to add one.")}</p>}
                                                {tabType === 'groups' && activeGroup && activeGroup.mode !== 'characters' && (activeGroup.categories || []).length === 0 && (
                                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No categories yet. Open Edit Mode to add one.")}</p>
                                                )}
                                                {tabType === 'characters' && characters.map(char => (
                                                    <div key={char.id} className="relative">
                                                        <button
                                                            data-transfer-drop={JSON.stringify({ containerType: 'character', containerId: char.id, groupId: null })}
                                            onClick={() => selectItem('characters', char.id)}
                                                            className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 min-h-[44px] ${activeTab === char.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                                }`}
                                                        >
                                                            {renderIcon(char.icon, { fallback: <User size={16} className="shrink-0" /> })}
                                                            <span className="truncate">{char.name}</span>
                                                        </button>
                                                        {editMode && (
                                                            <button
                                                                onClick={() => handleDeleteCharacter(char.id)}
                                                                className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                                title={t("Delete Character: {}", char.name)}
                                                                aria-label={t("Delete character {}", char.name)}
                                                            >
                                                                <Trash2 size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                {tabType === 'environment' && environmentSounds.map(cat => (
                                                    <div key={cat.category} className="relative">
                                                        <button
                                                            data-transfer-drop={JSON.stringify({ containerType: 'environment', containerId: cat.category, groupId: null })}
                                            onClick={() => selectItem('environment', cat.category)}
                                                            className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 min-h-[44px] ${activeTab === cat.category ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                                }`}
                                                        >
                                                            {renderIcon(cat.icon, { fallback: <Music size={16} className="shrink-0" /> })}
                                                            <span className="truncate">{cat.category}</span>
                                                        </button>
                                                        {editMode && (
                                                            <button
                                                                onClick={() => handleDeleteCategory(cat.category)}
                                                                className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                                title={t("Delete Category: {}", cat.category)}
                                                                aria-label={t("Delete category {}", cat.category)}
                                                            >
                                                                <Trash2 size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                {tabType === 'groups' && activeGroup?.mode === 'characters' && (activeGroup?.characters || []).map(ch => (
                                                    <div key={ch.id} className="relative">
                                                        <button
                                                            data-transfer-drop={JSON.stringify({ containerType: 'groupCharacter', containerId: ch.id, groupId: activeGroup.id })}
                                                            onClick={() => selectGroupCharacter(ch.id)}
                                                            className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 min-h-[44px] ${activeGroupCharacterId === ch.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                                }`}
                                                        >
                                                            {renderIcon(ch.icon, { fallback: <User size={16} className="shrink-0" /> })}
                                                            <span className="truncate">{ch.name}</span>
                                                        </button>
                                                        {editMode && (
                                                            <button
                                                                onClick={() => handleDeleteCharacter(ch.id)}
                                                                className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                                title={t("Delete Character: {}", ch.name)}
                                                                aria-label={t("Delete character {}", ch.name)}
                                                            >
                                                                <Trash2 size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                {tabType === 'groups' && activeGroup?.mode !== 'characters' && (activeGroup?.categories || []).map(cat => (
                                                    <div key={cat.category} className="relative">
                                                        <button
                                                            data-transfer-drop={JSON.stringify({ containerType: 'group', containerId: cat.category, groupId: activeGroup.id })}
                                                            onClick={() => selectGroupCategory(cat.category)}
                                                            className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium flex items-center space-x-3 min-h-[44px] ${activeGroupCategory === cat.category ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                                }`}
                                                        >
                                                            {renderIcon(cat.icon, { fallback: <Music size={16} className="shrink-0" /> })}
                                                            <span className="truncate">{cat.category}</span>
                                                        </button>
                                                        {editMode && (
                                                            <button
                                                                onClick={() => handleDeleteCategory(cat.category)}
                                                                className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                                title={t("Delete Category: {}", cat.category)}
                                                                aria-label={t("Delete category {}", cat.category)}
                                                            >
                                                                <Trash2 size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* Desktop Sidebar (hidden on mobile) */}
                        {!isMobile && (
                        <div className="w-full lg:w-64 shrink-0 bg-dark-800 rounded-xl p-4 flex flex-col">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-lg font-semibold">{t("Groups")}</h2>
                                <button
                                    onClick={() => setEditMode(!editMode)}
                                    className={`px-3 py-2 rounded-lg transition-colors ${editMode ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                        }`}
                                    title={t("Toggle Edit Mode")}
                                >
                                    <Edit size={16} />
                                </button>
                            </div>

                            <div ref={desktopTabBarRef} className={`flex space-x-2 mb-4 overflow-x-auto flex-nowrap ${desktopTabBarScrollable ? '' : 'no-scrollbar'}`}>
                                {renderBuiltinGroupTab('characters', { selected: tabType === 'characters', onSelect: () => switchTab('characters') })}
                                {renderBuiltinGroupTab('environment', { selected: tabType === 'environment', onSelect: () => switchTab('environment') })}
                                {groups.map(group => (
                                    <div key={group.id} className="relative shrink-0">
                                        <button
                                            onClick={() => selectGroup(group.id)}
                                            className={`shrink-0 px-3 py-2 rounded-lg text-sm font-medium ${tabType === 'groups' && activeTab === group.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                }`}
                                        >
                                            <span className="flex items-center gap-1.5">
                                                {renderIcon(group.icon, {
                                                    size: 14,
                                                    fallback: <span className="text-[10px] font-semibold leading-none">{(group.name.charAt(0) || 'G').toUpperCase()}</span>
                                                })}
                                                <span className="truncate">{group.name}</span>
                                            </span>
                                        </button>
                                        {editMode && (
                                            <button
                                                onClick={() => handleDeleteGroup(group.id)}
                                                className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors z-10 min-h-[24px] min-w-[24px] flex items-center justify-center"
                                                title={t("Delete Group: {}", group.name)}
                                                aria-label={t("Delete group {}", group.name)}
                                            >
                                                <Trash2 size={10} />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {editMode && (
                                <div className="space-y-2 mb-3">
                                    {charactersGroupVisible && <CollectionIconEditor
                                        label={t("Characters icon")}
                                        value={charSectionIcon}
                                        fallback={<User size={14} />}
                                        onChange={updateCharSectionIcon}
                                    />}
                                    {environmentGroupVisible && <CollectionIconEditor
                                        label={t("Environment icon")}
                                        value={envSectionIcon}
                                        fallback={<Music size={14} />}
                                        onChange={updateEnvSectionIcon}
                                    />}
                                </div>
                            )}

                            {editMode && tabType === 'groups' && activeGroup && (
                                <div className="flex mb-3 rounded-lg overflow-hidden border border-dark-600">
                                    <button
                                        onClick={() => toggleGroupMode(activeGroup.id)}
                                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-medium min-h-[36px] transition-colors ${activeGroup.mode === 'characters' ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                                    >
                                        <User size={12} />
                                        <span>{t("Character Pack")}</span>
                                    </button>
                                    <button
                                        onClick={() => toggleGroupMode(activeGroup.id)}
                                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-medium min-h-[36px] transition-colors ${activeGroup.mode !== 'characters' ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}
                                    >
                                        <Music size={12} />
                                        <span>{t("Environment Pack")}</span>
                                    </button>
                                </div>
                            )}

                            <div className="space-y-2 flex-1 overflow-y-auto no-scrollbar">
                                {tabType === 'characters' && characters.length === 0 && (
                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No characters yet. Toggle Edit Mode to add one.")}</p>
                                )}
                                {tabType === 'environment' && environmentSounds.length === 0 && (
                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No categories yet. Toggle Edit Mode to add one.")}</p>
                                )}
                                {tabType === 'groups' && activeGroup?.mode === 'characters' && (activeGroup?.characters || []).length === 0 && (
                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No characters yet. Toggle Edit Mode to add one.")}</p>
                                )}
                                {tabType === 'groups' && !activeGroup && <p className="px-2 py-4 text-center text-xs text-slate-500">{t("No groups yet. Toggle Edit Mode to add one.")}</p>}
                                {tabType === 'groups' && activeGroup && activeGroup.mode !== 'characters' && (activeGroup.categories || []).length === 0 && (
                                    <p className="text-center text-xs text-slate-500 px-2 py-4">{t("No categories yet. Toggle Edit Mode to add one.")}</p>
                                )}
                                {tabType === 'characters' && characters.map(char => (
                                    <div key={char.id} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'character', containerId: char.id, groupId: null })}
                                            onClick={() => selectItem('characters', char.id)}
                                            className={`w-full text-left px-4 py-3 rounded-lg transition-colors flex items-center space-x-3 ${activeTab === char.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(char.icon, { fallback: <User className="shrink-0" size={16} /> })}
                                            <span className="truncate">{char.name}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handleDeleteCharacter(char.id)}
                                                    className="absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Delete Character")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handleEditCharacter(char.id)}
                                                    className="absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Edit Character")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}

                                {tabType === 'environment' && environmentSounds.map(cat => (
                                    <div key={cat.category} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'environment', containerId: cat.category, groupId: null })}
                                            onClick={() => selectItem('environment', cat.category)}
                                            className={`w-full text-left px-4 py-3 rounded-lg transition-colors flex items-center space-x-3 ${activeTab === cat.category ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(cat.icon, { fallback: <Music className="shrink-0" size={16} /> })}
                                            <span className="truncate">{cat.category}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handleDeleteCategory(cat.category)}
                                                    className="absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Delete Category")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handleEditCategory(cat.category)}
                                                    className="absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Edit Category")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}

                                {tabType === 'groups' && activeGroup?.mode === 'characters' && (activeGroup?.characters || []).map(ch => (
                                    <div key={ch.id} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'groupCharacter', containerId: ch.id, groupId: activeGroup.id })}
                                            onClick={() => selectGroupCharacter(ch.id)}
                                            className={`w-full text-left px-4 py-3 rounded-lg transition-colors flex items-center space-x-3 ${activeGroupCharacterId === ch.id ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(ch.icon, { fallback: <User className="shrink-0" size={16} /> })}
                                            <span className="truncate">{ch.name}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handleDeleteCharacter(ch.id)}
                                                    className="absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Delete Character")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handleEditCharacter(ch.id)}
                                                    className="absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Edit Character")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}
                                {tabType === 'groups' && activeGroup?.mode !== 'characters' && (activeGroup?.categories || []).map(cat => (
                                    <div key={cat.category} className="relative group">
                                        <button
                                            data-transfer-drop={JSON.stringify({ containerType: 'group', containerId: cat.category, groupId: activeGroup.id })}
                                            onClick={() => selectGroupCategory(cat.category)}
                                            className={`w-full text-left px-4 py-3 rounded-lg transition-colors flex items-center space-x-3 ${activeGroupCategory === cat.category ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'
                                                } ${editMode ? 'pt-8' : ''}`}
                                        >
                                            {renderIcon(cat.icon, { fallback: <Music className="shrink-0" size={16} /> })}
                                            <span className="truncate">{cat.category}</span>
                                        </button>
                                        {editMode && (
                                            <>
                                                <button
                                                    onClick={() => handleDeleteCategory(cat.category)}
                                                    className="absolute top-1 left-1 p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Delete Category")}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                                <button
                                                    onClick={() => handleEditCategory(cat.category)}
                                                    className="absolute top-1 right-1 p-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-colors opacity-0 group-hover:opacity-100"
                                                    title={t("Edit Category")}
                                                >
                                                    <Edit size={12} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                        )}

                        {/* Standard Sound Grid (desktop only; mobile uses the grid in the left-panel layout) */}
                        {!isMobile && (
                        <div className="flex-1 min-w-0 min-h-0 bg-dark-800 rounded-xl p-6 overflow-y-auto" data-transfer-drop={activeTransferRef ? JSON.stringify(activeTransferRef) : undefined}>
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <h2 className="flex items-center gap-2 min-w-0 text-xl font-semibold">
                    {renderHeadingIcon(20)}
                    <span className="truncate">{activeHeadingName}</span>
                                </h2>
                                <div className="flex items-center gap-2 shrink-0">
                                    {renderPrimeButton(activeHeadingEntity?.sounds, t("Prime all"))}
                                    {renderTransferButton(activeTransferRef)}
                                </div>
                                {editMode && tabType === 'groups' && activeGroup && (
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button data-transfer-group title={t("Move or Copy Group")} onClick={() => openContainerTransfer({ containerType: 'groupRoot', containerId: activeGroup.id, groupId: activeGroup.id })} className="p-2 rounded-lg bg-dark-700 text-xs text-lime-400">{t("Transfer group")}</button>
                                        <button
                                            onClick={() => handleEditGroup(activeGroup.id)}
                                            className="p-2 rounded-lg bg-dark-700 text-slate-300 hover:bg-dark-600 transition-colors"
                                            title={t("Edit Group")}
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteGroup(activeGroup.id)}
                                            className="p-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                                            title={t("Delete Group")}
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-4" data-transfer-drop={activeTransferRef ? JSON.stringify(activeTransferRef) : undefined}>
                                {(activeCharacter?.sounds || activeEnvironmentCategory?.sounds || (activeGroup?.mode === 'characters' ? activeGroupCharacter?.sounds : activeGroupCategoryObj?.sounds) || []).map(sound => renderSoundCard(
                                    sound,
                                    activeCharacter ? 'character' : activeEnvironmentCategory ? 'environment' : (activeGroup?.mode === 'characters' ? 'groupCharacter' : 'group'),
                                    activeCharacter ? activeCharacter.id : activeEnvironmentCategory?.category || (activeGroup?.mode === 'characters' ? activeGroupCharacter?.id : activeGroupCategory)
                                ))}
                            </div>
                        </div>
                        )}
                    </div>
                )}
            </div>

            {showHelpGuide && <HelpGuide examples={helpExamples()} onClose={() => { setShowHelpGuide(false); window.requestAnimationFrame(() => document.querySelector('[data-open-help]')?.focus()) }} />}
            {bundleEditor && <SoundBundleEditor bundle={bundleEditor} containers={allSoundContainers()} suspended={showSoundModal}
                targets={soundTargets} renderSoundIcon={renderSettingsSoundIcon} renderGroupIcon={icon => renderIcon(icon, { fallback: <Folder size={16} /> })} onClose={() => { setBundleEditor(null); setBundleChildEditor(null) }}
                onEditSound={async (sound, save, linked) => { setBundleChildEditor({ save, linked }); await openEditSoundModal(sound) }}
                resolveIcon={async name => await getUploadedFile(name) || `/assets/${name}`} tintIcon={recolorImageToColor} onStoreIcon={async (blob, displayName) => { const name = toStoredFileName('icon', displayName); await storeUploadedFile(name, blob, { throwOnError: true }); return { name, preview: getObjectUrlForBlob(name, blob) } }} onSave={saveSoundBundle} />}
            {/* Sound Modal */}
            {showSoundModal && pendingIconFile && (
                <IconPrepDialog key={pendingIconFile.name + pendingIconFile.lastModified}
                    file={pendingIconFile} soundName={soundFormData.name}
                    onCancel={() => setPendingIconFile(null)} onConfirm={confirmPreparedIcon} />
            )}
            {showSoundModal && (
                <div inert={pendingIconFile ? true : undefined} className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className={`bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto ${isMobile ? 'min-h-[80vh]' : ''}`}>
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold">
                                    {editingSound ? t("Edit Sound") : t("Add New Sound")}
                                </h2>
                                <button
                                    onClick={() => setShowSoundModal(false)}
                                    data-sound-modal-close
                                    className="p-1 hover:bg-dark-700 rounded-lg"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {bundleChildEditor?.linked && <p role="status" className="mb-3 text-sm text-amber-200">{t("This is a linked sound. Its original and every other link change when you save the bundle.")}</p>}
                            <form onSubmit={handleSoundFormSubmit}>
                                {!editingSound && !getSoundDestination(tabType, splitSoundTarget) && <p role="alert" className="px-6 py-3 text-amber-300">{t("The destination is no longer available. Close this form and select a category or character before adding a sound.")}</p>}
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Sound Name *")}</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={soundFormData.name}
                                            onChange={handleSoundFormChange}
                                            className="w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Sound Type")}</label>
                                        <input
                                            type="text"
                                            name="type"
                                            value={soundFormData.type}
                                            onChange={handleSoundFormChange}
                                            className="w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                            placeholder={t("e.g., Fire, Healing, Ambience")}
                                        />
                                    </div>

                                    <UploadField label={t('Upload Icon File')} accept=".svg,.png,.jpg,.jpeg,.gif,.webp"
                                        onChange={handleIconUpload} selection={soundFormData.iconDisplayName || soundFormData.icon} />

                                    <div>
                                        {/* Enhanced Icon Preview */}
                                        {(iconPreview || soundFormData.icon) && (
                                            <div className="mb-4 p-4 bg-dark-800 rounded-lg border border-dark-700">
                                                <label className="block text-sm font-medium mb-2">{t("Icon Preview")}</label>
                                                <div className="flex flex-col items-center justify-center space-y-2">
                                                    <img
                                                        src={tintedPreview || iconPreview || loadedFormIcon || `/assets/${soundFormData.icon}`}
                                                        alt={t("Icon preview")}
                                                        className="w-16 h-16 object-contain"
                                                    />
                                                    <div className="text-center">
                                                        <div className="text-sm text-slate-300">{soundFormData.iconDisplayName || soundFormData.icon}</div>
                                                        {iconPreview && (
                                                            <button
                                                                type="button"
                                                                onClick={clearIconUpload}
                                                                className="mt-1 text-xs text-red-400 hover:text-red-300"
                                                            >
                                                                {t("Remove")}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <p className="text-xs text-slate-500 mb-1">{t("Gray images are easier to color")}</p>
                                        <label className="block text-sm font-medium mb-1">{t("Tint (Optional)")}</label>
                                        <div className="space-y-3">
                                            <div className="flex space-x-2">
                                                <input
                                                    type="color"
                                                    name="color"
                                                    value={soundFormData.color}
                                                    onChange={handleSoundFormChange}
                                                    className="w-10 h-10 cursor-pointer rounded-lg border border-dark-600"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setSoundFormData(prev => ({ ...prev, color: '#84cc16' }))}
                                                    className={`flex-1 px-3 py-2 rounded-lg border transition-colors ${soundFormData.color === '#84cc16'
                                                        ? 'bg-lime-600 border-lime-500 text-white'
                                                        : 'bg-dark-700 border-dark-600 hover:bg-dark-600'
                                                        }`}
                                                >
                                                    {t("Default")}
                                                </button>
                                            </div>

                                            {soundFormData.color !== '#84cc16' && (
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">{t("Brightness:")} {Math.round((soundFormData.brightness || 1) * 100)}%</label>
                                                    <div className="flex items-center space-x-3">
                                                        <input
                                                            type="range"
                                                            name="brightness"
                                                            min="0"
                                                            max="2"
                                                            step="0.01"
                                                            value={soundFormData.brightness || 1}
                                                            onChange={handleSoundFormChange}
                                                            className="flex-1 slider"
                                                        />
                                                        <input
                                                            type="number"
                                                            name="brightness"
                                                            min="0"
                                                            max="200"
                                                            step="1"
                                                            value={Math.round((soundFormData.brightness || 1) * 100)}
                                                            onChange={(e) => {
                                                                const value = Math.max(0, Math.min(200, parseInt(e.target.value) || 100)) / 100;
                                                                setSoundFormData(prev => ({ ...prev, brightness: value }));
                                                            }}
                                                            className="w-20 bg-dark-700 border border-dark-600 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Glow Effect Controls */}
                                        <div data-glow-controls className="py-4 mt-4 border-t border-dark-700">
                                            <h3 className="text-lg font-medium mb-3">{t("Glow Effect")}</h3>

                                            {/* Glow Toggle */}
                                            <div className="flex items-center justify-between mb-4">
                                                <div className="flex items-center space-x-2">
                                                    <Sparkles size={20} className="text-lime-500" />
                                                    <span className="text-slate-300">{t("Enable Glow Effect")}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setSoundFormData(prev => ({ ...prev, glowEnabled: !prev.glowEnabled }))}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${soundFormData.glowEnabled ? 'bg-lime-600' : 'bg-dark-600'
                                                        }`}
                                                >
                                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${soundFormData.glowEnabled ? 'translate-x-6' : 'translate-x-1'
                                                        }`} />
                                                </button>
                                            </div>

                                            {/* Glow Prominence Slider */}
                                            {soundFormData.glowEnabled && (
                                                <div className="space-y-3">
                                                    <div className="flex items-center gap-3">
                                                        <label htmlFor="glowColor" className="text-sm text-slate-300">{t("Glow Color")}</label>
                                                        <input id="glowColor" type="color" name="glowColor" aria-label={t("Glow color")}
                                                            value={soundFormData.glowColor} onChange={handleSoundFormChange}
                                                            className="w-10 h-10 cursor-pointer rounded-lg border border-dark-600" />
                                                    </div>
                                                    <input type="range" aria-label={t("Glow color hue")} min="0" max="359" step="1"
                                                        value={colorHue(soundFormData.glowColor)}
                                                        onChange={e => setSoundFormData(prev => ({ ...prev, glowColor: hueColor(e.target.value) }))}
                                                        className="glow-hue-slider w-full h-3 rounded-lg appearance-none cursor-pointer"
                                                        style={{ background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)' }} />
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-sm text-slate-400">{t("Glow Prominence")}</span>
                                                        <span className="text-sm text-slate-300">{Math.round(soundFormData.glowProminence * 100)}%</span>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        name="glowProminence"
                                                        min="0"
                                                        max="1"
                                                        step="0.01"
                                                        value={soundFormData.glowProminence}
                                                        onChange={handleSoundFormChange}
                                                        className="w-full h-2 bg-dark-600 rounded-lg appearance-none cursor-pointer slider"
                                                    />
                                                    <div className="flex justify-between text-xs text-slate-500">
                                                        <span>{t("Subtle")}</span>
                                                        <span>{t("Prominent")}</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div data-playback-options className="space-y-3 pb-3">
                                            {/* Random playback option */}
                                            {audioFiles.length > 1 && (
                                                <div className="flex items-center space-x-3 mt-3">
                                                    <input
                                                        type="checkbox"
                                                        name="randomPlay"
                                                        id="randomPlay"
                                                        checked={soundFormData.randomPlay}
                                                        onChange={(e) => setSoundFormData(prev => ({ ...prev, randomPlay: e.target.checked }))}
                                                        className="w-4 h-4 text-lime-500 bg-dark-700 border-dark-600 rounded focus:ring-lime-500"
                                                    />
                                                    <label htmlFor="randomPlay" className="text-sm">
                                                        {t("Play random file from selection")}
                                                    </label>
                                                </div>
                                            )}
                                        <div className="flex items-center space-x-3">
                                            <input
                                                type="checkbox"
                                                name="loop"
                                                id="loop"
                                                checked={soundFormData.loop}
                                                onChange={handleSoundFormChange}
                                                className="w-4 h-4 text-lime-500 bg-dark-700 border-dark-600 rounded focus:ring-lime-500"
                                            />
                                            <label htmlFor="loop" className="text-sm">
                                                {t("Loop sound continuously")}
                                            </label>
                                        </div>

                                        </div>

                                        <div>
                                            <UploadField label={t('Upload Audio Files *')} accept=".mp3,.wav,.ogg" multiple
                                                onChange={handleMultipleAudioUpload} selection={audioFiles.length > 0 &&
                                                    t(audioFiles.length === 1 ? '{} file selected' : '{} files selected', audioFiles.length)} />

                                            {/* Multiple files preview */}
                                            {audioFiles.length > 0 && (
                                                <div className="mt-3 space-y-2">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-sm text-slate-400">
                                                            {t(audioFiles.length === 1 ? '{} file uploaded' : '{} files uploaded', audioFiles.length)}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={clearMultipleAudioUpload}
                                                            className="text-xs text-red-400 hover:text-red-300"
                                                        >
                                                            {t("Remove All")}
                                                        </button>
                                                    </div>

                                                    {audioFiles.map((fileObj) => {
                                                        const storedName = fileObj.storedName || fileObj.name || ''
                                                        const len = fileLengthSeconds(storedName)
                                                        const lengthFailed = fileLengths[storedName] === 'failed'
                                                        const fadeIn = Number(fileObj.fadeIn || 0)
                                                        const fadeOut = Number(fileObj.fadeOut || 0)
                                                        const playUntil = Number(fileObj.playUntil || 0)
                                                        const red = len ? fadeWarning(len, playUntil, fadeIn, fadeOut).red : false
                                                        const warn = len ? fadeWarning(len, playUntil, fadeIn, fadeOut).message : null
                                                        const step = len ? fadeStep(len) : 1
                                                        const isDragging = timelineDrag && timelineDrag.storedName === storedName
                                                        const end = audibleEnd(len, playUntil)
                                                        const pct = (v) => (len ? Math.min(100, Math.max(0, v / len * 100)) : 0)
                                                        const fiEnd = Math.min(fadeIn, end)
                                                        const foLen = Math.min(fadeOut, end)
                                                        const foStart = Math.max(0, end - foLen)
                                                        const mid = Math.max(0, end - fiEnd - foLen)
                                                        const tail = Math.max(0, len - end)

                                                        return (
                                                            <div key={storedName} data-fade-row className="bg-dark-800 rounded-lg p-3 mb-2 space-y-2">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <audio
                                                                        controls
                                                                        src={fileObj.preview}
                                                                        className="w-32"
                                                                        onLoadedMetadata={(e) => handleFileLengthMeasured(storedName, e.target.duration)}
                                                                        onError={() => handleFileLengthFailed(storedName)}
                                                                    />
                                                                    <span className="text-xs text-slate-400 truncate max-w-[140px]">{fileObj.displayName || fileObj.name}</span>
                                                                    <span className="text-xs text-slate-500">{len ? formatLength(len) : t("measuring…")}</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => removeAudioFile(audioFiles.findIndex(f => (f.storedName || f.name) === storedName))}
                                                                        className="text-xs text-red-400 hover:text-red-300 p-1"
                                                                        title={t("Remove file")}
                                                                    >
                                                                        {t("Remove")}
                                                                    </button>
                                                                </div>

                                                                {!len ? (
                                                                    lengthFailed ? (
                                                                        <div className="text-xs text-amber-400 bg-dark-900/50 rounded p-2" data-fade-unmeasurable>
                                                                            {t("This file cannot be measured, so fades are unavailable here. Stored fade values are preserved. Re-upload the file to set fades.")}
                                                                        </div>
                                                                    ) : (
                                                                        <div className="text-xs text-slate-500 bg-dark-900/50 rounded p-2">
                                                                            {t("Measuring this file…")}
                                                                        </div>
                                                                    )
                                                                ) : (
                                                                    <>
                                                                        {/* Timeline: one bar draws the whole file at once. The fade-in
                                                                            ramp, the full-volume plateau, the fade-out ramp, the hatched
                                                                            part past Play Until and the stop marker are all the same
                                                                            object, so the shape explains itself without a legend. It
                                                                            doubles as the Play Until scrubber. */}
                                                                        <div
                                                                            className="fade-tl"
                                                                            role="slider"
                                                                            aria-label={t("Play Until for {}", fileObj.displayName || fileObj.name)}
                                                                            aria-valuemin={0}
                                                                            aria-valuemax={len}
                                                                            aria-valuenow={playUntil}
                                                                            aria-valuetext={playUntil > 0 ? t("stop at {}", formatLength(end)) : t("whole file")}
                                                                            tabIndex={0}
                                                                            onPointerDown={(e) => {
                                                                                const el = e.currentTarget
                                                                                el.setPointerCapture(e.pointerId)
                                                                                setTimelineDrag({ storedName, field: 'playUntil' })
                                                                                const rect = el.getBoundingClientRect()
                                                                                const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                                                                                handleTimelineChange(storedName, fraction)
                                                                            }}
                                                                            onPointerMove={(e) => {
                                                                                if (!isDragging) return
                                                                                const el = e.currentTarget
                                                                                const rect = el.getBoundingClientRect()
                                                                                const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                                                                                handleTimelineChange(storedName, fraction)
                                                                            }}
                                                                            onPointerUp={() => setTimelineDrag(null)}
                                                                            onPointerCancel={() => setTimelineDrag(null)}
                                                                            onKeyDown={(e) => {
                                                                                // The bar is focusable, so the keyboard has to be able
                                                                                // to move it - otherwise it is a control a keyboard user
                                                                                // can reach and cannot operate.
                                                                                const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step
                                                                                    : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0
                                                                                let next = null
                                                                                if (delta) next = playUntil + delta
                                                                                else if (e.key === 'Home') next = 0
                                                                                else if (e.key === 'End') next = len
                                                                                if (next === null) return
                                                                                e.preventDefault()
                                                                                handleFileFadeChange(storedName, 'playUntil',
                                                                                    Math.max(0, Math.min(len, Math.round(next / step) * step)))
                                                                            }}
                                                                        >
                                                                            <div className="fade-seg fade-seg-tail" style={{ left: `${pct(end)}%`, right: 0, display: tail > 0 ? '' : 'none' }} />
                                                                            <div className="fade-seg fade-seg-fi" style={{ left: 0, width: `${pct(fiEnd)}%`, display: fadeIn > 0 ? '' : 'none' }} />
                                                                            <div className="fade-seg fade-seg-fo" style={{ left: `${pct(foStart)}%`, width: `${pct(foLen)}%`, display: fadeOut > 0 ? '' : 'none' }} />
                                                                            <div className="fade-seg fade-seg-mid" style={{ left: `${pct(fiEnd)}%`, width: `${pct(mid)}%`, display: mid > 0 ? '' : 'none' }} />
                                                                            <div className="fade-seg fade-seg-over" style={{ left: 0, width: '100%', display: red ? '' : 'none' }} />
                                                                            <div className="fade-stop" style={{ left: `${pct(end)}%` }} />
                                                                        </div>
                                                                        <div className="flex justify-between text-[11px] text-slate-500 mb-3" data-fade-caption>
                                                                            <span>0s</span>
                                                                            <span>{playUntil > 0 ? t("stop at {}", formatLength(end)) : t("never - whole file plays")}</span>
                                                                            <span>{formatLength(len)}</span>
                                                                        </div>

                                                                        <div className="space-y-1.5">
                                                                            {[['fadeIn', 'Fade in'], ['fadeOut', 'Fade out'], ['playUntil', 'Play Until']].map(([field, label]) => {
                                                                                const value = field === 'fadeIn' ? fadeIn : field === 'fadeOut' ? fadeOut : playUntil
                                                                                const inputId = `fade-${field}-${storedName}`
                                                                                return (
                                                                                    <div key={field} className="grid grid-cols-[74px_1fr_84px] items-center gap-2">
                                                                                        <label htmlFor={inputId} className="text-xs text-slate-400">{t(label)}</label>
                                                                                        <input
                                                                                            id={inputId}
                                                                                            type="range"
                                                                                            className="slider w-full"
                                                                                            min="0"
                                                                                            max={len}
                                                                                            step={step}
                                                                                            value={value}
                                                                                            aria-valuetext={`${value}s`}
                                                                                            onChange={(e) => handleFileFadeChange(storedName, field, e.target.value)}
                                                                                        />
                                                                                        <input
                                                                                            type="number"
                                                                                            aria-label={t("{} in seconds", t(label))}
                                                                                            className="no-spin w-full bg-dark-700 border border-dark-600 rounded px-2 py-1 text-xs text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-lime-500"
                                                                                            value={value === 0 ? '' : value}
                                                                                            onChange={(e) => handleFileFadeChange(storedName, field, e.target.value)}
                                                                                        />
                                                                                    </div>
                                                                                )
                                                                            })}
                                                                        </div>

                                                                        {red && warn && (
                                                                            <div data-fade-warning className="text-xs text-red-400 bg-red-900/10 rounded p-1 border border-red-900/20">
                                                                                {warn}
                                                                            </div>
                                                                        )}
                                                                        <div className="text-xs text-slate-500">
                                                                            {fullVolumeSentence(len, playUntil, fadeIn, fadeOut) || <span>&nbsp;</span>}
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            )}

                                            {(() => {
                                                // The hint is derived from a real file rather than
                                                // from literals, so it cannot claim a seam problem
                                                // for a sound whose own values are fine. It covers
                                                // both directions: a fade-in with no fade-out, and a
                                                // fade-out with no fade-in.
                                                if (!soundFormData.loop) return null
                                                const seamFile = audioFiles.find(f => seamSentence(true, Number(f.fadeIn || 0), Number(f.fadeOut || 0)))
                                                if (!seamFile) return null
                                                const sentence = seamSentence(true, Number(seamFile.fadeIn || 0), Number(seamFile.fadeOut || 0))
                                                return (
                                                    <div data-fade-seam className="text-xs text-amber-400 bg-amber-900/10 rounded p-1 border border-amber-900/20 mb-1">
                                                        {sentence}
                                                    </div>
                                                )
                                            })()}

                                        </div>

                                        {/* Sound Volume. A trim ON TOP OF the master
                                            volume, not a replacement for it: the
                                            effective level is master x this. Writes the
                                            same field as the card slider. */}
                                        <div className="pt-4 border-t border-dark-700">
                                            <div className="flex items-center justify-between mb-2">
                                                <label htmlFor="soundVolumeRange" className="text-sm font-medium">
                                                    {t("Sound Volume")}
                                                </label>
                                                <div className="flex items-center justify-end gap-1">
                                                    <input
                                                        type="number"
                                                        id="soundVolumeNumber"
                                                        min="0"
                                                        max="100"
                                                        inputMode="numeric"
                                                        value={soundVolumeFocused ? soundVolumeInput : Math.round(normalizeSoundVolume(soundFormData.volume) * 100)}
                                                        onFocus={() => {
                                                            setSoundVolumeInput(Math.round(normalizeSoundVolume(soundFormData.volume) * 100).toString())
                                                            setSoundVolumeFocused(true)
                                                        }}
                                                        onChange={(e) => {
                                                            setSoundVolumeInput(e.target.value)
                                                            setSoundVolumePercent(e.target.value)
                                                        }}
                                                        onBlur={() => {
                                                            setSoundVolumeFocused(false)
                                                            setSoundVolumePercent(soundVolumeInput)
                                                        }}
                                                        className="no-spin text-xs text-slate-400 bg-transparent w-[4ch] p-0 text-right shrink-0"
                                                    />
                                                    <span className="text-xs text-slate-400 shrink-0 -ml-1">%</span>
                                                </div>
                                            </div>
                                            <input
                                                type="range"
                                                id="soundVolumeRange"
                                                data-sound-volume-modal
                                                min="0"
                                                max="1"
                                                step="0.01"
                                                value={normalizeSoundVolume(soundFormData.volume)}
                                                onChange={(e) => setSoundFormData(prev => ({ ...prev, volume: Number(e.target.value) }))}
                                                className="w-full h-2 bg-dark-600 rounded-lg appearance-none cursor-pointer slider"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">
                                                {t("Trim applied on top of the master volume. 100% leaves this sound alone.")}
                                            </p>
                                        </div>

                                        <div className="pt-4 border-t border-dark-700">
                                            <div className="flex justify-end space-x-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowSoundModal(false)}
                                                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                                >
                                                    {t("Cancel")}
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={(!editingSound && !getSoundDestination(tabType, splitSoundTarget)) || !soundFormData.name.trim() || (!soundFormData.file && audioFiles.length === 0 && !soundFormData.files?.length)}
                                                    className="px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors disabled:bg-dark-600 disabled:text-slate-500 disabled:cursor-not-allowed"
                                                >
                                                    {editingSound ? t("Save Changes") : t("Add Sound")}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Character Modal */}
            {showCharacterModal && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className={`bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto ${isMobile ? 'min-h-[80vh]' : ''}`}>
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold">{editingCharacter ? t("Edit Character") : t("Add New Character")}</h2>
                                <button
                                    onClick={() => setShowCharacterModal(false)}
                                    className="p-1 hover:bg-dark-700 rounded-lg"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleCharacterFormSubmit}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Character Name *")}</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={characterFormData.name}
                                            onChange={handleCharacterFormChange}
                                            className="w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                            placeholder={t("e.g., Elf Sorcerer, Human Paladin")}
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Icon")}</label>
                                        <IconPicker
                                            value={characterFormData.icon}
                                            fallback={<User size={22} className="shrink-0 text-slate-400" />}
                                            onChange={(icon) => setCharacterFormData(prev => ({ ...prev, icon }))}
                                        />
                                    </div>

                                    <div className="pt-4 border-t border-dark-700">
                                        <div className="flex justify-end space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => setShowCharacterModal(false)}
                                                className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                            >
                                                {t("Cancel")}
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={!characterFormData.name.trim()}
                                                className="px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors disabled:bg-dark-600 disabled:text-slate-500 disabled:cursor-not-allowed"
                                            >
                                                {editingCharacter ? t("Save Changes") : t("Add Character")}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {showCategoryModal && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className={`bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto ${isMobile ? 'min-h-[80vh]' : ''}`}>
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold">{editingCategory ? t("Edit Category") : t("Add New Category")}</h2>
                                <button
                                    onClick={() => setShowCategoryModal(false)}
                                    className="p-1 hover:bg-dark-700 rounded-lg"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleCategoryFormSubmit}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Category Name *")}</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={categoryFormData.name}
                                            onChange={handleCategoryFormChange}
                                            className="w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                            placeholder={t("e.g., Forest, Tavern, Battlefield")}
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Icon")}</label>
                                        <IconPicker
                                            value={categoryFormData.icon}
                                            fallback={<Music size={22} className="shrink-0 text-slate-400" />}
                                            onChange={(icon) => setCategoryFormData(prev => ({ ...prev, icon }))}
                                        />
                                    </div>

                                    <div className="pt-4 border-t border-dark-700">
                                        <div className="flex justify-end space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => setShowCategoryModal(false)}
                                                className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                            >
                                                {t("Cancel")}
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={!categoryFormData.name.trim()}
                                                className="px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors disabled:bg-dark-600 disabled:text-slate-500 disabled:cursor-not-allowed"
                                            >
                                                {editingCategory ? t("Save Changes") : t("Add Category")}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Group Modal */}
            {showGroupModal && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className={`bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto ${isMobile ? 'min-h-[80vh]' : ''}`}>
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold">{editingGroup ? t("Edit Group") : t("Add New Group")}</h2>
                                <button
                                    onClick={() => setShowGroupModal(false)}
                                    className="p-1 hover:bg-dark-700 rounded-lg"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleGroupFormSubmit}>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Group Name *")}</label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={groupFormData.name}
                                            onChange={handleGroupFormChange}
                                            className="w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lime-500"
                                            placeholder={t("e.g., Villains, Allies, Sounds of the Night")}
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium mb-1">{t("Icon")}</label>
                                        <IconPicker
                                            value={groupFormData.icon}
                                            fallback={<span className="text-lg font-semibold text-slate-400">{(groupFormData.name.trim().charAt(0) || 'G').toUpperCase()}</span>}
                                            onChange={(icon) => setGroupFormData(prev => ({ ...prev, icon }))}
                                        />
                                    </div>

                                    <div className="pt-4 border-t border-dark-700">
                                        <div className="flex justify-end space-x-3">
                                            <button
                                                type="button"
                                                onClick={() => setShowGroupModal(false)}
                                                className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                            >
                                                {t("Cancel")}
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={!groupFormData.name.trim()}
                                                className="px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors disabled:bg-dark-600 disabled:text-slate-500 disabled:cursor-not-allowed"
                                            >
                                                {editingGroup ? t("Save Changes") : t("Add Group")}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {draggedSoundId && !dropTrayOpen && <p data-transfer-drop-hint className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none rounded-lg bg-dark-950/95 border border-dark-600 px-3 py-2 text-xs text-slate-200">{t("Drag to a container, or towards the top edge for more destinations.")}</p>}
            {dropTrayOpen && draggedSoundId && <div data-transfer-drop-tray className="fixed right-3 top-20 z-50 w-56 max-w-[75vw] rounded-xl border border-lime-600 bg-dark-950 shadow-xl p-2">
                <p className="px-2 py-2 text-xs font-semibold text-lime-400">{t("Release on a destination to move")}</p>
                <div data-transfer-drop-list className="max-h-[55dvh] overflow-y-auto space-y-1">
                    {transferContainers(transferBoardRef.current).filter(row => !sameTransferRef(row.ref, dragRef.current?.sourceRef)).map(row => (
                        <div key={row.key} data-transfer-drop={JSON.stringify(row.ref)} className="rounded-lg bg-dark-700 p-3 text-sm">
                            <span className="block text-xs text-slate-400 truncate">{row.section}</span>
                            <span className="block truncate">{row.label}</span>
                        </div>
                    ))}
                </div>
            </div>}

            {showMoveCopyModal && moveCopySource && (() => {
                let source
                try {
                    source = transferSource(transferBoardRef.current, moveCopySource)
                    if (moveCopyScope === 'sound') {
                        const sound = transferContainers(transferBoardRef.current).flatMap(row => row.sounds).find(s => s.id === moveCopySoundId)
                        source = { ...source, name: soundDisplayName(sound, t) || t('Sound'), count: 1 }
                    }
                } catch { source = { name: 'Missing container', count: 0 } }
                return <TransferDialog source={source} scope={moveCopyScope}
                    allowContainer={moveCopySoundId === null} groups={groups} error={transferError}
                    sections={transferSections(transferBoardRef.current, moveCopySource, moveCopyScope)}
                    onScope={scope => { setMoveCopyScope(scope); setTransferError('') }}
                    onTransfer={handleMoveCopyTransfer}
                    onCreate={(create, mode) => handleMoveCopyTransfer(null, mode, create)}
                    onClose={closeMoveCopyModal} />
            })()}
            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div data-delete-confirm className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className="bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md">
                        <div className="p-6">
                            <h2 className="text-xl font-bold mb-4">{t("Confirm Delete")}</h2>
                            <p className="text-slate-300 mb-6">
                                {t(deleteType === 'builtinGroup' ? 'Delete “{}” and all its contents?' : 'Delete “{}”?', (deleteType === 'builtinGroup'
                                        ? builtinGroupName(itemToDelete)
                                        : deleteType === 'character'
                                        ? (characters.find(c => c.id === itemToDelete)?.name || itemToDelete)
                                        : deleteType === 'category'
                                            ? (environmentSounds.find(e => e.category === itemToDelete)?.category || itemToDelete)
                                            : deleteType === 'group'
                                                ? (groups.find(g => g.id === itemToDelete)?.name || itemToDelete)
                                                : deleteType === 'groupCategory'
                                                    ? ((pendingDeleteGroupId ? groups.find(g => g.id === pendingDeleteGroupId) : activeGroup)?.categories?.find(c => c.category === itemToDelete)?.category || itemToDelete)
                                                    : deleteType === 'groupCharacter'
                                                        ? ((pendingDeleteGroupId ? groups.find(g => g.id === pendingDeleteGroupId) : activeGroup)?.characters?.find(c => c.id === itemToDelete)?.name || itemToDelete)
                                                        : ([...characters.flatMap(c => c.sounds || []), ...environmentSounds.flatMap(e => e.sounds || []), ...groups.flatMap(g => [...(g.sounds || []), ...(g.categories || []).flatMap(cat => cat.sounds || []), ...(g.characters || []).flatMap(ch => ch.sounds || [])])].find(s => s.id === itemToDelete)?.name || itemToDelete)))} {t('This action cannot be undone.')}
                            </p>
                            {deleteType === 'builtinGroup' && saveError && <p role="alert" className="mb-4 text-sm text-red-400">{saveError}</p>}
                            <div className="flex justify-end space-x-3">
                                <button
                                    onClick={() => setShowDeleteConfirm(false)}
                                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                >
                                    {t("Cancel")}
                                </button>
                                <button
                                    onClick={confirmDelete}
                                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                                >
                                    {t("Delete")}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Settings Modal */}
            {showSettingsModal && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className={`bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-5xl h-[88dvh] sm:h-[min(42rem,88dvh)] flex flex-col overflow-hidden`}>
                        <div className="flex min-h-0 flex-1 flex-col">
                            <div className="flex items-center justify-between border-b border-dark-700 px-4 py-3 sm:px-6">
                                <h2 className="text-xl font-bold">{t("Settings")}</h2>
                                <button
                                    data-settings-close aria-label={t("Close Settings")}
                                    onClick={() => setShowSettingsModal(false)}
                                    className="p-1 hover:bg-dark-700 rounded-lg"
                                >
                                    <X size={20} /><span className="sr-only">{t("Close Settings")}</span>
                                </button>
                            </div>

                            <SettingsTabs label={t("Settings sections")} value={settingsSection} onChange={setSettingsSection}
                                groups={[
                                    { label: 'General', tabs: ['General'] },
                                    { label: 'Theme', tabs: ['Color Theme', 'Background Image'] },
                                    { label: 'Controls', tabs: ['Hotkeys', 'Macros', 'Hotkey Profiles'] },
                                    { label: 'Profiles', tabs: ['Profiles', 'Restore Defaults'] },
                                ]}>
                                <div className="space-y-3">
                                <label className="flex items-center justify-between gap-4 border-b border-dark-700 pb-3 text-sm font-medium">
                                    {t('Language')}
                                    <select data-settings-language value={language} onChange={event => setLanguage(event.target.value)}
                                        className="min-h-11 rounded-lg border border-dark-600 bg-dark-900 px-3 text-slate-100">
                                        {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
                                    </select>
                                </label>
                                <div className="pb-3 border-b border-dark-700">
                                    <div className="flex items-center justify-between gap-4">
                                        <span className="text-sm font-medium">{t("Animate Sound Reordering")}</span>
                                        <button type="button" role="switch" aria-label={t("Animate Sound Reordering")} data-reorder-animation
                                            aria-checked={reorderAnimationEnabled}
                                            onClick={() => {
                                                const enabled = !reorderAnimationEnabled
                                                setReorderAnimationEnabled(enabled)
                                                if (!enabled) document.querySelectorAll('[data-sound-layout]').forEach(el => el.getAnimations().forEach(a => a.cancel()))
                                                try { writeReorderAnimation(enabled) }
                                                catch (err) { reportSaveFailure('animation settings', err) }
                                            }}
                                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${reorderAnimationEnabled ? 'bg-lime-600' : 'bg-dark-600'}`}
                                        >
                                            <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${reorderAnimationEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <button
                                        onClick={() => {
                                            setShowSettingsModal(false)
                                            setShowAboutModal(true)
                                        }}
                                        data-settings-legal
                                        className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm text-slate-300 hover:bg-dark-700"
                                    >
                                        <Info size={16} />
                                        <span>{t("Legal & Credits")}</span>
                                    </button>
                                </div>
                                </div>
                                <div>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                        {Object.entries({
                                            ...predefinedThemes,
                                            ...(backgroundSettings.theme?.startsWith('#') ? {
                                                [backgroundSettings.theme]: { name: backgroundSettings.theme, primary: backgroundSettings.theme },
                                            } : {}),
                                            ...Object.fromEntries((Array.isArray(backgroundSettings.customThemes) ? backgroundSettings.customThemes : []).map(({ name, color }) => [color, { name, primary: color }])),
                                        }).map(([key, theme]) => (
                                            <button
                                                key={key}
                                                onClick={() => {
                                                    handleBackgroundSettingsChange('theme', key)
                                                    handleBackgroundSettingsChange('type', 'color')
                                                }}
                                                data-settings-theme={key}
                                                aria-pressed={backgroundSettings.theme === key && backgroundSettings.type === 'color'}
                                                className={`flex min-h-11 items-center gap-2 rounded-lg border px-2 text-left text-sm hover:bg-dark-700 ${backgroundSettings.theme === key && backgroundSettings.type === 'color'
                                                    ? 'border-lime-500/70 text-white'
                                                    : 'border-dark-600 text-slate-300'
                                                    }`}
                                            >
                                                <div
                                                    className="h-5 w-5 shrink-0 rounded-full border border-white/30"
                                                    style={{ backgroundColor: theme.primary }}
                                                />
                                                {theme.name}
                                            </button>
                                        ))}
                                        <button type="button" aria-label={t("Add custom color theme")}
                                            className="min-h-11 rounded-lg border border-dashed border-dark-600 text-lg text-slate-300 hover:bg-dark-700"
                                            onClick={() => setCustomThemeDraft({ name: '', color: '', hue: 0, saturation: 70, lightness: 35 })}>+</button>
                                    </div>
                                </div>

                                {/* Image Upload Section */}
                                <div>

                                    {/* Loading Indicator */}
                                    {backgroundSettings.isLoading && (
                                        <div className="border-2 border-dashed border-lime-500 rounded-lg p-4 text-center mb-4">
                                            <div className="text-lime-500 mb-2">
                                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500 mx-auto"></div>
                                            </div>
                                            <span className="text-lime-400">{t("Loading image...")}</span>
                                        </div>
                                    )}

                                    {/* File Upload Area */}
                                    {!backgroundSettings.isLoading && (
                                        <div className="border-2 border-dashed border-dark-600 rounded-lg p-4 text-center mb-4">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleImageUpload}
                                                className="hidden"
                                                id="background-image-upload"
                                            />
                                            <label
                                                htmlFor="background-image-upload"
                                                className="cursor-pointer block"
                                            >
                                                <div className="text-slate-400 mb-2">
                                                    <Folder size={32} className="mx-auto" />
                                                </div>
                                                <span className="text-slate-300">{t("Click to select an image")}</span>
                                                <p className="text-xs text-slate-500 mt-1">{t("Max 5MB, PNG/JPG/WebP")}</p>
                                            </label>
                                        </div>
                                    )}

                                    {/* Image Preview or Empty State */}
                                    {backgroundSettings.imagePreview ? (
                                        <div className="mb-4">
                                            <h4 className="text-sm font-medium mb-2">{t("Preview:")}</h4>
                                            <div
                                                className="w-full h-32 bg-cover bg-center rounded-lg border border-dark-600"
                                                style={{ backgroundImage: `url(${backgroundSettings.imagePreview})` }}
                                            />
                                            <div className="mt-2 flex flex-wrap gap-2">
                                            {backgroundSettings.type !== 'image' && <button type="button"
                                                onClick={() => handleBackgroundSettingsChange('type', 'image')}
                                                className="min-h-10 rounded-md bg-lime-600 px-3 text-sm font-medium text-white hover:bg-lime-700">
                                                {t("Use image")}
                                            </button>}
                                            <button
                                                onClick={() => {
                                                    handleBackgroundSettingsChange('imagePreview', '')
                                                    handleBackgroundSettingsChange('imageFile', null)
                                                    handleBackgroundSettingsChange('type', 'color')
                                                    handleBackgroundSettingsChange('theme', 'default')
                                                }}
                                                className="min-h-10 rounded-md px-3 text-sm text-slate-300 hover:bg-dark-700"
                                            >
                                                {t("Remove Image")}
                                            </button>
                                            </div>
                                        </div>
                                    ) : (
                                        !backgroundSettings.isLoading && backgroundSettings.type === 'image' && (
                                            <div className="text-center py-4">
                                                <span className="text-slate-400">{t("No image selected")}</span>
                                            </div>
                                        )
                                    )}
                                </div>

                                <HotkeySettings state={hotkeyState} targets={hotkeyTargetList} onSave={saveHotkeys} createId={() => mintId('hk')} globalState={globalHotkeys}
                                    mobile={isMobile} active={settingsSection === 'Hotkeys'} draft={hotkeyDraft} setDraft={setHotkeyDraft}
                                    renderIcon={(icon, isMacro) => {
                                        const DefaultIcon = isMacro ? Music : Folder
                                        return renderIcon(icon, { fallback: <DefaultIcon size={16} className="shrink-0" aria-hidden="true" /> })
                                    }} renderSoundIcon={renderSettingsSoundIcon} />
                                <MacroSettings state={macroState} sounds={soundTargets} running={macroRuns.running} runtimeError={macroRuns.error} onRun={macroRuns.run}
                                    onCancel={macroRuns.cancel} onSave={saveMacros} createId={() => mintId('macro')}
                                    renderIcon={icon => renderIcon(icon, { fallback: <Music size={16} className="shrink-0" aria-hidden="true" /> })} IconEditor={IconPicker} bindings={hotkeyState.payload.bindings} renderSoundIcon={renderSettingsSoundIcon}
                                    renderGroupIcon={icon => renderIcon(icon, { fallback: <Folder size={16} className="shrink-0" aria-hidden="true" /> })}
                                    assignDisabled={!!hotkeyDraft || hotkeyState.locked}
                                    onAssign={macro => {
                                        setHotkeyDraft({ targetKey: `macro:${macro.id}` })
                                        setSettingsSection('Hotkeys')
                                    }} />
                                <ControlFileSettings native={isTauri} busy={!!bundleBusy} onExport={exportControls}
                                    onRead={readControlBytes} onPreview={previewControls} onApply={applyControls} />


                                <div className="pt-4 border-t border-dark-700" data-profiles-section>
                                    <p className="text-xs text-slate-400 mb-3">
                                        {t("Each profile keeps its own characters, categories, groups, settings and uploaded audio. Switching reloads the board.")}
                                    </p>

                                    <ul className="space-y-2 mb-3" data-profile-list>
                                        {profileIndex.profiles.map(profile => {
                                            const isActive = profile.id === activeProfileId
                                            return (
                                                <li
                                                    key={profile.id}
                                                    data-profile-row={profile.id}
                                                    data-profile-active={isActive ? 'true' : 'false'}
                                                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${isActive ? 'border-lime-600 bg-dark-700' : 'border-dark-600 bg-dark-800'}`}
                                                >
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-sm text-slate-200 truncate">{profile.name}</div>
                                                        {isActive && <div className="text-xs text-lime-500">{t("Active")}</div>}
                                                    </div>
                                                    {!isActive && (
                                                        <button
                                                            onClick={() => handleSwitchProfile(profile.id)}
                                                            data-profile-switch={profile.id}
                                                            className="px-3 py-1 text-xs font-medium rounded border border-dark-600 text-slate-300 hover:bg-dark-600 transition-colors"
                                                        >
                                                            {t("Switch")}
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleRenameProfile(profile.id)}
                                                        data-profile-rename={profile.id}
                                                        aria-label={t("Rename {}", profile.name)}
                                                        className="p-1.5 rounded hover:bg-dark-600 text-slate-400 hover:text-slate-200 transition-colors"
                                                    >
                                                        <Edit size={14} />
                                                    </button>
                                                    {profileIndex.profiles.length > 1 && (
                                                        <button
                                                            onClick={() => handleDeleteProfile(profile.id)}
                                                            data-profile-delete={profile.id}
                                                            aria-label={t("Delete {}", profile.name)}
                                                            className="p-1.5 rounded hover:bg-dark-600 text-slate-400 hover:text-red-400 transition-colors"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </li>
                                            )
                                        })}
                                    </ul>

                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={newProfileName}
                                            onChange={(e) => setNewProfileName(e.target.value)}
                                            onKeyDown={e => { if (e.key === 'Enter') handleCreateProfile() }}
                                            placeholder={t("New profile name")}
                                            aria-label={t("New profile name")}
                                            data-profile-new-name
                                            className="flex-1 px-3 py-2 bg-dark-800 border border-dark-600 rounded-lg text-slate-200 text-sm focus:border-lime-600 focus:outline-none"
                                        />
                                        <button
                                            onClick={handleCreateProfile}
                                            data-profile-create
                                            className="px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors font-medium flex items-center space-x-2"
                                        >
                                            <Plus size={16} />
                                            <span>{t("New")}</span>
                                        </button>
                                    </div>

                                    {profileNotice && (
                                        <p data-profile-notice className="text-xs text-slate-400 mt-2">{profileNotice}</p>
                                    )}

                                        <div className="pt-4 border-t border-dark-700" data-bundle-section>
                                            <p className="text-xs text-slate-400 mb-3">
                                                {t("Move a board between devices as one file. Nothing is uploaded anywhere, the file goes wherever you save it.")}
                                            </p>

                                            <div className="flex gap-2">
                                            <button
                                                onClick={handleExportProfile}
                                                disabled={bundleBusy !== null}
                                                data-profile-export
                                                className="min-w-0 flex-1 px-2 py-2 text-sm bg-dark-700 hover:bg-dark-600 disabled:opacity-50 text-slate-300 rounded-lg transition-colors font-medium flex items-center justify-center space-x-2"
                                            >
                                                <Download size={16} />
                                                <span>{bundleBusy === 'export' ? t("Exporting…") : t("Export")}</span>
                                            </button>

                                            {!isTauri && <input
                                                ref={webImportRef}
                                                type="file"
                                                accept=".spellcaster"
                                                hidden
                                                data-profile-import-file
                                                onChange={event => {
                                                    const file = event.target.files?.[0]
                                                    event.target.value = ''
                                                    if (file) setProfileImport(file)
                                                }}
                                            />}

                                            <button
                                                onClick={chooseProfileImport}
                                                disabled={bundleBusy !== null}
                                                data-profile-import
                                                className="min-w-0 flex-1 px-2 py-2 text-sm bg-dark-700 hover:bg-dark-600 disabled:opacity-50 text-slate-300 rounded-lg transition-colors font-medium flex items-center justify-center space-x-2"
                                            >
                                                <Upload size={16} />
                                                <span>{bundleBusy === 'import' ? t("Importing…") : t("Import")}</span>
                                            </button>

                                            </div>
                                            {bundleStalled && (
                                                <div
                                                    data-bundle-stalled
                                                    role="status"
                                                    className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-amber-700/60 bg-amber-950/30 px-3 py-2"
                                                >
                                                    <span className="text-xs text-amber-200">
                                                        {t("Still working. If this does not finish on its own, stop waiting.")}
                                                    </span>
                                                    <button
                                                        onClick={handleStopBundleWait}
                                                        data-bundle-stop
                                                        className="shrink-0 rounded border border-amber-600 px-2 py-1 text-xs text-amber-100 hover:bg-amber-900/50"
                                                    >
                                                        {t("Stop waiting")}
                                                    </button>
                                                </div>
                                            )}

                                            {bundleNotice && (
                                                <p data-bundle-notice role="status" className="text-xs text-slate-300 mt-2">{bundleNotice}</p>
                                            )}
                                        </div>

                                </div>

                                {/* Restore Defaults */}
                                <div className="pt-4 border-t border-dark-700">
                                    <p className="text-xs text-slate-400 mb-3">
                                        {t("Bring back the built-in Characters and Environment groups and their starter sounds. Custom content currently on the board is kept.")}
                                    </p>
                                    <button
                                        onClick={() => setShowRestoreConfirm(true)}
                                        className="w-full px-4 py-2 bg-dark-700 hover:bg-dark-600 text-slate-300 rounded-lg transition-colors font-medium flex items-center justify-center space-x-2"
                                    >
                                        <RotateCcw size={16} />
                                        <span>{t("Restore defaults")}</span>
                                    </button>
                                </div>


                            </SettingsTabs>
                        </div>
                    </div>
                </div>
            )}

            {showSettingsModal && profileImport && (
                <SettingsDialog title={t("Import profile")} onClose={() => setProfileImport(null)}>
                    <div className="grid gap-2">
                        <button type="button" data-import-mode="new" className="rounded-lg bg-lime-600 px-3 py-2 text-white"
                            onClick={() => handleImportProfile(profileImport, 'new')}>{t("Create a new profile")}</button>
                        <button type="button" data-import-mode="merge" className="rounded-lg bg-dark-700 px-3 py-2"
                            onClick={() => handleImportProfile(profileImport, 'merge')}>{t("Merge into this profile")}</button>
                    </div>
                </SettingsDialog>
            )}
            {showSettingsModal && customThemeDraft && (
                <SettingsDialog title={t("Add custom color theme")} onClose={() => setCustomThemeDraft(null)}>
                    <form className="space-y-3" onSubmit={event => {
                        event.preventDefault()
                        const { name, color } = customThemeDraft
                        if (!name.trim() || !/^#[0-9a-f]{6}$/i.test(color)) return
                        const themes = Array.isArray(backgroundSettings.customThemes) ? backgroundSettings.customThemes : []
                        updateBackgroundSettings({
                            customThemes: [...themes.filter(theme => theme.color !== color), { name: name.trim(), color }],
                            theme: color,
                            type: 'color',
                        })
                        setCustomThemeDraft(null)
                    }}>
                        <label className="block text-sm">{t("Name")}
                            <input required maxLength={50} className="mt-1 block w-full rounded-lg border border-dark-600 bg-dark-900 p-2"
                                value={customThemeDraft.name} onChange={event => setCustomThemeDraft({ ...customThemeDraft, name: event.target.value })} />
                        </label>
                        <div className="space-y-2">
                            {[
                                ['hue', 'Hue', 359], ['saturation', 'Saturation', 100], ['lightness', 'Lightness', 100],
                            ].map(([key, label, max]) => <label key={key} className="block text-sm">{t(label)}
                                <input type="range" min="0" max={max} value={customThemeDraft[key]} className="block w-full accent-lime-500"
                                    onChange={event => {
                                        const draft = { ...customThemeDraft, [key]: Number(event.target.value) }
                                        const rgb = hslToRgb(draft.hue / 360, draft.saturation / 100, draft.lightness / 100)
                                        setCustomThemeDraft({ ...draft, color: '#' + rgb.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('') })
                                    }} />
                            </label>)}
                            <label className="flex items-center gap-2 text-sm">{t("Hex color")}
                                <input required pattern="#[0-9a-fA-F]{6}" placeholder="#123456" maxLength={7}
                                    className="min-w-0 flex-1 rounded-md border border-dark-600 bg-dark-900 p-2"
                                    value={customThemeDraft.color} onChange={event => setCustomThemeDraft({ ...customThemeDraft, color: event.target.value })} />
                                <span aria-hidden="true" className="h-7 w-7 rounded border border-dark-600" style={{ backgroundColor: customThemeDraft.color }} />
                            </label>
                        </div>
                        <button type="submit" className="rounded-lg bg-lime-600 px-3 py-2 text-white">{t("Save theme")}</button>
                    </form>
                </SettingsDialog>
            )}

            {/* Restore Defaults Confirmation Modal (renders above the Settings modal) */}
            {showRestoreConfirm && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className="bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md">
                        <div className="p-6">
                            <h2 className="text-xl font-bold mb-4">{t("Restore Defaults")}</h2>
                            <p className="text-slate-300 mb-6">
                                {t("Restore the sounds to their defaults? Sounds you added are kept, and your custom groups, characters, categories and icons stay as they are. Edits you made to the sounds cannot be undone automatically.")}
                            </p>
                            <div className="flex justify-end space-x-3">
                                <button
                                    onClick={() => setShowRestoreConfirm(false)}
                                    className="px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
                                >
                                    {t("Cancel")}
                                </button>
                                <button
                                    onClick={restoreDefaults}
                                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                                >
                                    {t("Restore defaults")}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* About & Credits Modal */}
            {showAboutModal && (
                <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center z-50 p-0 sm:p-4" style={{ paddingBottom: isMobile ? 'env(safe-area-inset-bottom)' : undefined }}>
                    <div className="bg-dark-800 rounded-t-xl sm:rounded-xl w-full sm:max-w-md max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold">{t("About The SpellCaster")}</h2>
                                <button
                                    onClick={() => setShowAboutModal(false)}
                                    className="p-1 hover:bg-dark-700 rounded-lg transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="space-y-6 text-sm text-slate-300">
                                {/* App Info */}
                                <div className="flex flex-col items-center justify-center p-4 bg-dark-900 rounded-lg border border-dark-700">
                                    <img src="/assets/Icon.png" alt={t("App Icon")} className="h-12 w-12 mb-2" />
                                    <h3 className="text-lg font-bold text-white font-magic tracking-wider">The SpellCaster</h3>
                                    <p className="text-slate-400 mt-1">{t("Version")} {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.3'}</p>
                                </div>

                                {/* Typography Credit */}
                                <div>
                                    <h3 className="text-base font-medium text-white mb-2">{t("Typography")}</h3>
                                    <p className="bg-dark-700 p-3 rounded-lg border border-dark-600">
                                        {t("Custom fonts provided under the 1001Fonts Free For Commercial Use License.")}
                                    </p>
                                </div>

                                {/* Lucide Icons License (Mandatory) */}
                                <div>
                                    <h3 className="text-base font-medium text-white mb-2">{t("Iconography (Lucide)")}</h3>
                                    <div className="bg-dark-700 p-3 rounded-lg border border-dark-600 text-xs text-slate-400 space-y-2 font-mono h-40 overflow-y-auto no-scrollbar">
                                        <p>ISC License</p>
                                        <p>Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.</p>
                                        <p>Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.</p>
                                        <p>THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.</p>
                                    </div>
                                </div>

                                {/* Close Button */}
                                <div className="pt-4 border-t border-dark-700">
                                    <button
                                        onClick={() => setShowAboutModal(false)}
                                        className="w-full px-4 py-2 bg-lime-600 hover:bg-lime-700 text-white rounded-lg transition-colors font-medium"
                                    >
                                        {t("Close")}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

// The outer shell. Its only job is to own the remount key: when the active
// profile changes, the whole board is unmounted and mounted again, so every
// `useState` initialiser re-runs and reads the NEW profile's storage. That is
// the whole safety argument for switching by remount - there is no window in
// which the board auto-save effect holds one profile's state while writing another's
// keys.
//
// Deliberately not a router or a re-read: a remount is blunt, and blunt is
// correct here. If this ever needs to become an in-place switch, the price is a
// `switchingRef` guard on the board auto-save effect (App.jsx, the
// combined board effect).
function App() {
    const [remountKey, setRemountKey] = useState(0)

    useEffect(() => {
        return subscribeProfileSwitch(() => setRemountKey(k => k + 1))
    }, [])

    return <AppBoard key={remountKey} />
}

export default App
