import { SettingsInfo } from './SettingsTabs.jsx'
import { useEffect, useRef, useState } from 'react'
import { emptyHotkeys, hotkeyEventAllowed, hotkeyModifiers, hotkeySignature, hotkeyLabel, resolveHotkey } from './hotkeys.js'
import { globalChordError, globalSignature, nativeShortcutCode } from './globalKeys.js'

const targetKey = target => target.macroId ? `macro:${target.macroId}` : `sound:${target.soundId}`

export default function HotkeySettings({ state, targets, onSave, createId, globalState = {}, draft, setDraft, active, renderIcon, renderSoundIcon }) {
    const [recording, setRecording] = useState(false)
    const [notice, setNotice] = useState('')
    const [query, setQuery] = useState('')
    const search = query.trim().toLocaleLowerCase()
    const matchingTargets = targets.filter(entry => entry.label.toLocaleLowerCase().includes(search))
    const groups = new Map()
    for (const entry of matchingTargets) {
        const { container, target } = entry
        const groupKey = entry.macro ? 'macros' : container.groupId ? `group:${container.groupId}` : JSON.stringify([target.containerType, target.containerId])
        if (!groups.has(groupKey)) {
            groups.set(groupKey, {
                label: entry.macro ? 'Macros' : container.groupName || container.label,
                icon: container?.groupIcon || (container?.groupName ? undefined : container?.icon),
                sections: new Map(),
            })
        }
        const sections = groups.get(groupKey).sections
        const nested = !!container?.groupName
        const sectionKey = nested ? JSON.stringify([target.containerType, target.containerId]) : ''
        if (!sections.has(sectionKey)) sections.set(sectionKey, { label: nested ? container.label : '', icon: container?.icon, entries: [] })
        sections.get(sectionKey).entries.push(entry)
    }
    const targetCounts = new Map()
    for (const entry of targets) {
        const key = targetKey(entry.target)
        targetCounts.set(key, (targetCounts.get(key) || 0) + 1)
    }
    const recordButton = useRef(null)
    const addButton = useRef(null)
    const origin = useRef(null)
    const { payload, error, locked } = state
    const cancelRecording = () => { setRecording(false); recordButton.current?.focus() }
    useEffect(() => {
        if (!draft && origin.current) (origin.current.isConnected ? origin.current : addButton.current)?.focus()
    }, [draft, locked])

    useEffect(() => {
        if (!recording || !active) return
        const cancel = () => setRecording(false)
        const key = event => {
            if (event.key === 'Escape') {
                event.preventDefault(); event.stopPropagation(); setRecording(false); recordButton.current?.focus(); return
            }
            if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(event.key)) return
            if (!hotkeyEventAllowed(event, { recording: true })) {
                setNotice('Use a letter, number, punctuation, numpad operator or F1–F4 / F6–F10, optionally with Ctrl, Alt or Shift. Navigation, Meta, AltGraph and browser/system shortcuts are reserved.')
                return
            }
            event.preventDefault(); event.stopPropagation()
            const conflict = payload.bindings.find(row => row.id !== draft.id && hotkeySignature(row) === hotkeySignature({ code: event.code, modifiers: hotkeyModifiers(event) }))
            if (conflict) { setNotice(`${hotkeyLabel(event.code, event.key, hotkeyModifiers(event))} is already assigned to ${conflict.displayName}.`); return }
            const nativeCode = globalState.available ? nativeShortcutCode(event) : null
            const captured = { code: event.code, modifiers: hotkeyModifiers(event),
                label: hotkeyLabel(event.code, event.key, hotkeyModifiers(event)), global: !!draft.global,
                ...(nativeCode ? { globalCode: nativeCode } : {}) }
            const nativeError = globalChordError(captured)
            if (nativeError) { setNotice(nativeError); return }
            if (captured.global && payload.bindings.some(row => row.id !== draft.id && row.global && globalSignature(row) === globalSignature(captured))) {
                setNotice('That Windows shortcut is already assigned. Record another key.'); return
            }
            setDraft(current => { const next = { ...current, ...captured }; if (!nativeCode) delete next.globalCode; return next })
            setNotice(''); setRecording(false); recordButton.current?.focus()
        }
        const visibility = () => { if (document.visibilityState === 'hidden') cancel() }
        document.addEventListener('keydown', key, true)
        window.addEventListener('blur', cancel)
        document.addEventListener('visibilitychange', visibility)
        return () => {
            document.removeEventListener('keydown', key, true)
            window.removeEventListener('blur', cancel)
            document.removeEventListener('visibilitychange', visibility)
        }
    }, [active, recording, draft, payload, globalState.available, setDraft])

    const save = () => {
        const chosen = targets.filter(entry => targetKey(entry.target) === draft.targetKey)
        if (!draft.code || chosen.length !== 1) { setNotice('Record a key and choose a unique sound or macro.'); return }
        if (payload.bindings.some(row => row.id !== draft.id && hotkeySignature(row) === hotkeySignature(draft))) {
            setNotice('That key is already assigned. Record a different key.'); return
        }
        const binding = { id: draft.id || createId(), code: draft.code, modifiers: draft.modifiers || 0,
            label: draft.label, displayName: chosen[0].sound.name || 'Unnamed sound', target: chosen[0].target,
            global: !!draft.global, ...(draft.globalCode ? { globalCode: draft.globalCode } : {}) }
        const nativeError = globalChordError(binding)
        if (nativeError) { setNotice(nativeError); return }
        if (binding.global && payload.bindings.some(row => row.id !== binding.id && row.global && globalSignature(row) === globalSignature(binding))) {
            setNotice('That Windows shortcut is already assigned.'); return
        }
        const next = { version: 3, bindings: [...payload.bindings.filter(row => row.id !== binding.id), binding] }
        if (onSave(next)) { setDraft(null); setNotice('Hotkey saved.'); }
    }
    const button = 'min-h-[44px] px-3 py-2 rounded-lg bg-dark-700 hover:bg-dark-600 text-sm disabled:opacity-40'
    return <section className="pt-4 border-t border-dark-700 space-y-3" data-hotkeys-section>
        <h3 className="flex items-center gap-1 text-lg font-medium">Hotkeys
            <SettingsInfo label="Hotkey help" lines={[
                'Can combine with Ctrl, Alt, or Shift.',
                'Supported: Letters, numbers, punctuation, and F1–F4 / F6–F10.',
                'Numpad: Requires Num Lock.',
                'Note: Hotkeys are paused while typing or when dialogs are open.',
            ]} />
        </h3>
        {error && <div role="alert" className="text-sm text-amber-300">{error}</div>}
        {globalState.availabilityError && <div role="alert" className="text-sm text-amber-300">{globalState.availabilityError}</div>}
        {state.saveError && <div role="alert" data-hotkey-save-error className="text-sm text-red-300">{state.saveError} Your previous bindings are unchanged. Try saving again.</div>}
        {notice && <p role="status" className="text-sm text-slate-300">{notice}</p>}
        {!payload.bindings.length && <p className="text-sm text-slate-400">No hotkeys assigned.</p>}
        {payload.bindings.map(row => {
            const resolved = resolveHotkey(row, targets)
            return <div key={row.id} data-hotkey-row={row.id} data-hotkey-code={row.code} className="p-3 rounded-lg bg-dark-900 flex flex-wrap items-center gap-2">
                <div className="text-sm break-words flex-1 min-w-0"><kbd>{row.label}</kbd> <span className="text-slate-400">({row.code})</span> — {resolved?.sound.name || row.displayName}</div>
                <p className={`w-full order-last text-xs ${resolved ? 'text-slate-400' : 'text-amber-300'}`} data-hotkey-status>{resolved?.label || 'Unresolved target. Choose a sound or macro to repair this hotkey.'}</p>
                {row.global && <p className="w-full order-last text-xs text-amber-200" data-global-shortcut-status>{globalState.errors?.[row.id] || (globalState.available ? globalState.paused ? 'Global — paused while settings are open' : globalState.statuses?.[row.id]?.state || 'Global — waiting' : 'Global — in-app only on this platform')}</p>}
                <div className="flex gap-2">
                    <button type="button" className={button} data-hotkey-edit disabled={!!draft} onClick={event => { origin.current = event.currentTarget; setDraft({ ...row, targetKey: row.target.unresolved ? '' : targetKey(row.target) }); setQuery(''); setNotice('') }}>Edit / repair</button>
                    <button type="button" className={button} data-hotkey-remove disabled={!!draft} onClick={() => { if (onSave({ version: 3, bindings: payload.bindings.filter(item => item.id !== row.id) })) addButton.current?.focus() }}>Remove</button>
                </div>
            </div>
        })}
        <button type="button" ref={addButton} className={button} data-hotkey-add disabled={locked || !!draft} onClick={event => { origin.current = event.currentTarget; setDraft({ id: null, code: '', label: '', targetKey: '' }); setQuery(''); setNotice('') }}>Add hotkey</button>
        {draft && <div className="p-3 border border-lime-700 rounded-lg space-y-3" data-hotkey-draft>
            <div className="flex items-center gap-1"><label className="flex items-center gap-2 text-sm min-h-[44px]"><input type="checkbox" data-hotkey-global checked={!!draft.global} disabled={recording || !globalState.available && !draft.global} onChange={event => { setDraft({ ...draft, global: event.target.checked }); setNotice(event.target.checked ? 'Record a Ctrl or Alt combination on Windows. Ctrl+Alt is reserved for AltGr.' : '') }} />Global on Windows</label>
                <SettingsInfo label="Global shortcut help" lines={[
                    'Global shortcuts work across all apps but may cause conflicts.',
                    'Restriction: Ctrl+Alt is reserved for AltGr. Use Ctrl+Shift or Alt+Shift instead.',
                    'Save the hotkey, then close Settings to register it.',
                ]} />
            </div>
            <button type="button" ref={recordButton} className={button} data-hotkey-record onClick={() => { setRecording(true); setNotice('Hold Ctrl, Alt or Shift if wanted, then press the trigger key. Escape cancels recording.') }}>{recording ? 'Press a key…' : draft.code ? `Key: ${draft.label} (${draft.code}) — record again` : 'Record key'}</button>
            {recording && <button type="button" className={button} onClick={cancelRecording}>Cancel recording</button>}
            <div className="space-y-2" data-hotkey-picker>
                <label className="block text-sm">Find a sound or macro
                    <input type="search" data-hotkey-search className="block w-full mt-1 p-2 bg-dark-700 rounded-lg" placeholder="Search name or location…" value={query} disabled={recording} onChange={event => setQuery(event.target.value)} />
                </label>
                <p className="text-xs text-slate-400" role="status">{matchingTargets.length} targets found.</p>
                <div className="max-h-56 overflow-y-auto space-y-1 rounded-lg border border-dark-700 p-1" aria-label="Matching sounds and macros">
                    {[...groups].map(([groupKey, group]) => <div key={groupKey} className="space-y-1">
                        <h4 className="flex items-center gap-2 px-2 py-1 text-sm font-medium">{renderIcon(group.icon)}{group.label}</h4>
                        {[...group.sections].map(([sectionKey, section]) => <div key={sectionKey} className="space-y-1 pl-2">
                            {section.label && <h5 className="flex items-center gap-2 px-2 py-1 text-xs text-slate-300">{renderIcon(section.icon)}{section.label}</h5>}
                            {section.entries.map((entry, index) => {
                                const key = targetKey(entry.target)
                                const selected = draft.targetKey === key
                                const ambiguous = targetCounts.get(key) !== 1
                                return <button key={index} type="button" data-hotkey-target={entry.target.soundId} data-hotkey-macro={entry.target.macroId}
                                    disabled={recording || ambiguous} aria-pressed={selected}
                                    className={`block w-full text-left p-2 rounded-lg disabled:opacity-40 ${selected ? 'bg-lime-900 ring-1 ring-lime-500' : 'bg-dark-800 hover:bg-dark-700'}`}
                                    onClick={() => setDraft({ ...draft, targetKey: key })}>
                                    <span className="flex items-center gap-2 text-sm break-words">{entry.macro ? renderIcon(entry.macro.icon, true) : renderSoundIcon(entry.sound)}{entry.sound.name || 'Unnamed sound'}{selected ? ' ✓' : ''}</span>
                                    {ambiguous && <span className="block text-xs text-slate-400">Duplicate sound ID</span>}
                                </button>
                            })}
                        </div>)}
                    </div>)}
                    {!matchingTargets.length && <p className="p-3 text-sm text-slate-400">No sounds or macros match. Try another name or location.</p>}
                </div>
                <p className="text-xs text-slate-300" data-hotkey-selection>Selected: {targets.find(entry => targetKey(entry.target) === draft.targetKey)?.label || 'Choose a sound or macro above'}</p>
            </div>
            <div className="flex gap-2">
                <button type="button" className={button} data-hotkey-save disabled={recording || !draft.code || !draft.targetKey} onClick={save}>{error ? 'Save repair' : 'Save hotkey'}</button>
                <button type="button" className={button} data-hotkey-cancel onClick={() => { setRecording(false); setDraft(null); setNotice('') }}>Cancel</button>
            </div>
        </div>}
        {error && <button type="button" className={button} data-hotkey-reset onClick={() => {
            if (window.confirm('Reset all hotkeys in this profile? The saved hotkey data will be replaced.')) {
                origin.current = addButton.current
                if (onSave(emptyHotkeys())) { setDraft(null); setNotice('Hotkeys reset.') }
            }
        }}>Reset hotkeys</button>}
    </section>
}
