import { soundDisplayName, useLanguage } from './language.js'
import IconPrepDialog from './IconPrepDialog.jsx'
import SoundTargetPicker from './SoundTargetPicker.jsx'
import UploadField from './UploadField.jsx'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { independentMember, isLinkedMember, isSoundBundle, linkedMember, linkedSettings, liveBundleMembers, resolveBundleMember, soundIndex } from './soundBundles.js'

const button = 'min-h-10 rounded-lg bg-dark-700 px-3 py-2 text-sm text-slate-200 hover:bg-dark-600 disabled:opacity-40'
const input = 'min-h-10 w-full rounded-lg border border-dark-600 bg-dark-900 px-3 py-2 text-white'

export default function SoundBundleEditor({ bundle, containers, suspended, onEditSound, onSave, onClose, targets, renderGroupIcon, renderSoundIcon, onStoreIcon, resolveIcon, tintIcon }) {
    const { t } = useLanguage()
    const ref = useRef(null)
    const [draft, setDraft] = useState(() => globalThis.structuredClone(bundle))
    const [changes, setChanges] = useState({})
    const [choice, setChoice] = useState([])
    const [iconFile, setIconFile] = useState(null)
    const [iconPreview, setIconPreview] = useState('')
    const [displayPreview, setDisplayPreview] = useState('')
    useEffect(() => {
        let cancelled = false
        const timer = setTimeout(async () => {
            try {
                const source = iconPreview || (draft.iconDisplayName && draft.icon ? await resolveIcon(draft.icon) : '')
                const preview = source && draft.color && draft.color !== '#84cc16' ? await tintIcon(source, draft.color, draft.brightness ?? 1) || source : source
                if (!cancelled) setDisplayPreview(preview)
            } catch { if (!cancelled) setDisplayPreview('') }
        }, 120)
        return () => { cancelled = true; clearTimeout(timer) }
    }, [draft.icon, draft.iconDisplayName, draft.color, draft.brightness, iconPreview, resolveIcon, tintIcon])
    const [mode, setMode] = useState('link')
    const [linking, setLinking] = useState(null)
    const [target, setTarget] = useState('')
    const [confirm, setConfirm] = useState(false)
    const [error, setError] = useState('')
    const linkSource = linking && draft.sounds.find(member => member.id === linking.id)
    const index = useMemo(() => {
        const result = soundIndex(containers)
        for (const [id, patch] of Object.entries(changes)) {
            const sound = { ...result.byId.get(id), ...patch }
            result.byId.set(id, sound)
            result.bySync.set(sound.syncId, sound)
            if (sound.bundleLinkKey) result.bySync.set(sound.bundleLinkKey, sound)
        }
        return result
    }, [containers, changes])
    const choices = containers.flatMap(container => (container.sounds || []).filter(sound => !isSoundBundle(sound) && !isLinkedMember(sound))
        .map(sound => ({ sound: index.byId.get(sound.id), label: `${container.groupName ? `${container.groupName} / ` : ''}${container.label} / ${sound.name}` })))
    useLayoutEffect(() => {
        const dialog = ref.current
        if (suspended) dialog.close()
        else dialog.showModal()
        return () => dialog.close()
    }, [suspended])
    const patch = fields => setDraft(value => ({ ...value, ...fields }))
    const replace = (id, value) => setDraft(previous => ({ ...previous, sounds: previous.sounds.map(member => member.id === id ? value : member) }))
    const updateMember = (member, value) => {
        const sound = resolveBundleMember(member, index)
        if (!sound) return
        if (isLinkedMember(member)) setChanges(previous => ({ ...previous, [sound.id]: { ...previous[sound.id], ...value } }))
        else replace(member.id, { ...member, ...value })
    }
    const cancelLink = () => { setLinking(null); setConfirm(false); setTarget('') }
    const save = async event => {
        event.preventDefault()
        setError('')
        try { await onSave({ ...draft, name: draft.name.trim() }, changes) }
        catch (err) { setError(err.message || t("The bundle could not be saved.")) }
    }
    return <dialog ref={ref} aria-labelledby="sound-bundle-title" onCancel={event => { event.preventDefault(); onClose() }}
        className="m-auto max-h-[90dvh] w-[calc(100%-1rem)] max-w-2xl overflow-y-auto rounded-xl border border-dark-600 bg-dark-800 p-4 text-slate-100 shadow-xl backdrop:bg-black/70 sm:p-6">
        <form onSubmit={save} data-bundle-editor>
            <header className="mb-4 flex items-center justify-between gap-3">
                <h2 id="sound-bundle-title" className="text-xl font-bold">{bundle.syncId ? t("Edit Sound Bundle") : t("New Sound Bundle")}</h2>
                <button type="button" className={button} aria-label={t("Close bundle editor")} onClick={onClose}>{t("Cancel")}</button>
            </header>
            <label className="mb-3 block text-sm">{t("Bundle name")}<input required maxLength={100} data-bundle-name value={draft.name} onChange={event => patch({ name: event.target.value })} className={`${input} mt-1`} /></label>
            <fieldset className="mb-4 space-y-3 rounded-lg border border-dark-600 p-3" data-bundle-appearance>
                <legend>{t("Icon and glow")}</legend>
                <UploadField label={t('Upload icon')} accept=".svg,.png,.jpg,.jpeg,.gif,.webp"
                    selection={draft.iconDisplayName || draft.icon}
                    onChange={event => { setIconFile(event.target.files?.[0] || null); event.target.value = '' }} />
                <div data-bundle-icon-preview className="rounded-lg border border-dark-700 bg-dark-900 p-4 text-center">
                    <p className="mb-3 text-sm font-medium">{t("Icon Preview")}</p>
                    <div className="mx-auto flex h-16 w-16 items-center justify-center">{displayPreview ? <img src={displayPreview} alt={t("Bundle icon")} className="h-16 w-16 object-contain" /> : renderSoundIcon(draft)}</div>
                    {draft.icon && <><p className="mt-2 break-words text-sm text-slate-300">{draft.iconDisplayName || draft.icon}</p><button type="button" className="mt-1 text-xs text-red-400 hover:text-red-300" onClick={() => { patch({ icon: '', iconDisplayName: '' }); setIconPreview(''); setDisplayPreview('') }}>{t("Remove icon")}</button></>}
                </div>
                <label className="flex items-center justify-between text-sm">{t("Icon tint")}<input type="color" aria-label={t("Bundle icon tint")} value={draft.color || '#84cc16'} onChange={event => patch({ color: event.target.value })} /></label>
                <label className="block text-sm">{t("Brightness:")} {Math.round((draft.brightness ?? 1) * 100)}%<input type="range" aria-label={t("Bundle icon brightness")} min="0" max="2" step="0.01" value={draft.brightness ?? 1} onChange={event => patch({ brightness: Number(event.target.value) })} className="slider w-full" /></label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label={t("Enable bundle glow")} checked={!!draft.glowEnabled} onChange={event => patch({ glowEnabled: event.target.checked })} />{t("Enable glow")}</label>
                {draft.glowEnabled && <><label className="flex items-center justify-between text-sm">{t("Glow color")}<input type="color" aria-label={t("Bundle glow color")} value={draft.glowColor || draft.color || '#84cc16'} onChange={event => patch({ glowColor: event.target.value })} /></label>
                <label className="block text-sm">{t("Glow prominence:")} {Math.round((draft.glowProminence ?? 0.5) * 100)}%<input type="range" aria-label={t("Bundle glow prominence")} min="0" max="1" step="0.01" value={draft.glowProminence ?? 0.5} onChange={event => patch({ glowProminence: Number(event.target.value) })} className="slider w-full" /></label></>}
            </fieldset>
            {iconFile && <IconPrepDialog file={iconFile} soundName={draft.name || t('Sound Bundle')} onCancel={() => setIconFile(null)} onConfirm={async (blob, displayName) => { const stored = await onStoreIcon(blob, displayName); patch({ icon: stored.name, iconDisplayName: displayName }); setIconPreview(stored.preview); setIconFile(null) }} />}
            <label className="mb-5 block text-sm">{t("Bundle volume:")} {Math.round((draft.volume ?? 1) * 100)}%
                <input type="range" min="0" max="1" step="0.01" data-bundle-volume value={draft.volume ?? 1} onChange={event => patch({ volume: Number(event.target.value) })} className="slider mt-2 w-full" />
            </label>
            <h3 className="mb-1 font-semibold">{t("Sounds that play together")}</h3>
            <p className="mb-3 text-sm text-slate-400">{t("Linked sounds share edits with the original. Independent copies have their own settings. Changes apply when you save this bundle.")}</p>
            <ul className="space-y-3">
                {liveBundleMembers(draft).map(member => {
                    const sound = resolveBundleMember(member, index)
                    const displayName = soundDisplayName(sound, t) || member.name
                    return <li key={member.id} data-bundle-member={member.id} className="rounded-lg border border-dark-600 p-3">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0"><p className="break-words font-medium">{displayName || t("Missing linked sound")}</p>
                                <p className={`text-xs ${sound ? 'text-slate-400' : 'text-amber-300'}`}>{!sound ? t("Original is missing. Relink or remove this entry.") : isLinkedMember(member) ? t("Linked — edits also change the original") : 'Independent copy'}</p></div>
                            <button type="button" className={button} aria-label={t("Remove {} from bundle", displayName)} onClick={() => { patch({ sounds: draft.sounds.filter(row => row.id !== member.id) }); if (linking?.id === member.id) cancelLink() }}>{t("Remove")}</button>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2">
                            <button type="button" className={button} disabled={!sound} onClick={() => onEditSound(sound, value => updateMember(member, value), isLinkedMember(member))}>{t("Edit sound")}</button>
                            {isLinkedMember(member) && sound && <button type="button" className={button} onClick={() => replace(member.id, { ...independentMember(sound), id: member.id })}>{t("Unlink")}</button>}
                            <button type="button" className={button} onClick={() => { setLinking(member); setTarget(''); setConfirm(false) }}>{isLinkedMember(member) ? t("Change link") : t("Link to sound")}</button>
                        </div>
                        {sound && <label className="mt-3 flex items-center gap-2 text-xs">{t("Sound volume")}
                            <input type="range" min="0" max="1" step="0.01" value={sound.volume ?? 1} aria-label={t("{} member volume", displayName)} onChange={event => updateMember(member, { volume: Number(event.target.value) })} className="slider min-w-0 flex-1" />
                            {Math.round((sound.volume ?? 1) * 100)}%</label>}
                    </li>
                })}
            </ul>
            {!liveBundleMembers(draft).length && <p className="my-3 text-sm text-slate-400">{t("Add the sounds you want this card to play.")}</p>}
            <details open className="my-4 space-y-2 rounded-lg border border-dark-600 p-3" data-bundle-add-sounds>
                <summary className="cursor-pointer rounded px-1 py-2 text-sm font-medium hover:bg-dark-700">{t("Add an existing sound")}</summary>
                <SoundTargetPicker targets={targets.filter(entry => choices.some(row => row.sound.id === entry.sound.id))} values={choice.map(id => `sound:${id}`)} renderIcon={renderGroupIcon} targetIcon={entry => renderSoundIcon(entry.sound)} onSelect={entry => setChoice(previous => previous.includes(entry.sound.id) ? previous.filter(id => id !== entry.sound.id) : [...previous, entry.sound.id])} />
                <div className="flex flex-wrap items-center gap-2">
                    <select className={`${input} flex-1`} aria-label={t("How to add sound")} value={mode} onChange={event => setMode(event.target.value)}><option value="link">{t("Link to original")}</option><option value="copy">{t("Independent copy")}</option></select>
                    <button type="button" className={button} disabled={!choice.length} onClick={() => {
                        const sounds = choice.map(id => index.byId.get(id)).filter(Boolean)
                        patch({ sounds: [...draft.sounds, ...sounds.map(sound => mode === 'link' ? linkedMember(sound) : independentMember(sound))] })
                        setChoice([])                    }}>{t("Add to bundle")}</button>
                </div>
                <p className="text-xs text-slate-400">{t("The original card stays on your board.")}</p>
            </details>
            {linking && <section role="region" aria-label={t("Link sound")} className="my-4 rounded-lg border border-amber-400/60 p-3">
                <h3 className="font-semibold">{t("Link this sound")}</h3>
                <SoundTargetPicker targets={targets.filter(entry => choices.some(row => row.sound.id === entry.sound.id))} value={`sound:${target}`} renderIcon={renderGroupIcon} targetIcon={entry => renderSoundIcon(entry.sound)} onSelect={entry => { setTarget(entry.sound.id); setConfirm(false) }} />
                {confirm && <p role="alert" className="mb-3 text-sm text-amber-200">{t('Replace the settings of “{}” with “{}” and link them? Its name, audio, icon, volume, looping and fades will change. Every existing link to that sound will use these settings. This applies when you save the bundle.', index.byId.get(target)?.name, resolveBundleMember(linkSource, index)?.name || t('this member'))}</p>}
                <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={cancelLink}>{t("Cancel link")}</button>
                    <button type="button" disabled={!target} className={`${button} bg-amber-700`} onClick={() => {
                        if (!confirm && resolveBundleMember(linkSource, index)) { setConfirm(true); return }
                        const other = index.byId.get(target), current = resolveBundleMember(linkSource, index)
                        if (!other) return
                        if (current) setChanges(previous => ({ ...previous, [other.id]: linkedSettings(current) }))
                        replace(linking.id, { ...linkedMember(other), id: linking.id })
                        cancelLink()
                    }}>{confirm ? t("Confirm overwrite and link") : resolveBundleMember(linkSource, index) ? t("Review link changes") : t("Link to this sound")}</button></div>
            </section>}
            {error && <p role="alert" className="mb-3 text-red-300">{error}</p>}
            <footer className="flex justify-end gap-2"><button type="button" className={button} onClick={onClose}>{t("Cancel")}</button><button type="submit" disabled={!draft.name.trim() || !liveBundleMembers(draft).length || !!linking} className={`${button} bg-lime-700 text-white`}>{t("Save bundle")}</button></footer>
        </form>
    </dialog>
}
