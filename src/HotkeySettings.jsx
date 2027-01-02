import { soundDisplayName, useLanguage } from './language.js'
import SoundTargetPicker, { targetKey } from './SoundTargetPicker.jsx'
import { SettingsInfo } from './SettingsTabs.jsx'
import { useEffect, useRef, useState } from 'react'
import { emptyHotkeys, hotkeyEventAllowed, hotkeyModifiers, hotkeySignature, hotkeyLabel, resolveHotkey } from './hotkeys.js'
import { globalChordError, globalSignature, nativeShortcutCode } from './globalKeys.js'

export default function HotkeySettings({ state, targets, onSave, createId, globalState = {}, draft, setDraft, active, mobile, renderIcon, renderSoundIcon }) {
    const { t } = useLanguage()
    const [recording, setRecording] = useState(false)
    const [notice, setNotice] = useState('')
    const targetIcon = entry => entry.macro ? renderIcon(entry.macro.icon, true) : renderSoundIcon(entry.sound)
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
            if (!recordButton.current?.offsetWidth) return
            if (event.key === 'Escape') {
                event.preventDefault(); event.stopPropagation(); setRecording(false); recordButton.current?.focus(); return
            }
            if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(event.key)) return
            if (!hotkeyEventAllowed(event, { recording: true })) {
                setNotice(t("Use a letter, number, punctuation, numpad operator or F1–F4 / F6–F10, optionally with Ctrl, Alt or Shift. Navigation, Meta, AltGraph and browser/system shortcuts are reserved."))
                return
            }
            event.preventDefault(); event.stopPropagation()
            const conflict = payload.bindings.find(row => row.id !== draft.id && hotkeySignature(row) === hotkeySignature({ code: event.code, modifiers: hotkeyModifiers(event) }))
            if (conflict) { setNotice(t("{} is already assigned to {}.", hotkeyLabel(event.code, event.key, hotkeyModifiers(event)), conflict.displayName)); return }
            const nativeCode = globalState.available ? nativeShortcutCode(event) : null
            const captured = { code: event.code, modifiers: hotkeyModifiers(event),
                label: hotkeyLabel(event.code, event.key, hotkeyModifiers(event)), global: !!draft.global,
                ...(nativeCode ? { globalCode: nativeCode } : {}) }
            const nativeError = globalChordError(captured)
            if (nativeError) { setNotice(nativeError); return }
            if (captured.global && payload.bindings.some(row => row.id !== draft.id && row.global && globalSignature(row) === globalSignature(captured))) {
                setNotice(t("That Windows shortcut is already assigned. Record another key.")); return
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
        if (!draft.code || chosen.length !== 1) { setNotice(t("Record a key and choose a unique sound or macro.")); return }
        if (payload.bindings.some(row => row.id !== draft.id && hotkeySignature(row) === hotkeySignature(draft))) {
            setNotice(t("That key is already assigned. Record a different key.")); return
        }
        const binding = { id: draft.id || createId(), code: draft.code, modifiers: draft.modifiers || 0,
            label: draft.label, displayName: chosen[0].sound.name || 'Unnamed sound', target: chosen[0].target,
            global: !!draft.global, ...(draft.globalCode ? { globalCode: draft.globalCode } : {}) }
        const nativeError = globalChordError(binding)
        if (nativeError) { setNotice(nativeError); return }
        if (binding.global && payload.bindings.some(row => row.id !== binding.id && row.global && globalSignature(row) === globalSignature(binding))) {
            setNotice(t("That Windows shortcut is already assigned.")); return
        }
        const next = { version: 3, bindings: [...payload.bindings.filter(row => row.id !== binding.id), binding] }
        if (onSave(next)) { setDraft(null); setNotice(t("Hotkey saved.")); }
    }
    const button = 'min-h-[44px] px-3 py-2 rounded-lg bg-dark-700 hover:bg-dark-600 text-sm disabled:opacity-40'
    return <section className="space-y-3" data-hotkeys-section>
        <h3 className="flex items-center gap-1 text-lg font-medium">{t("Hotkeys")}
            <SettingsInfo label={t("Hotkey help")} lines={[
                'Can combine with Ctrl, Alt, or Shift.',
                'Supported: Letters, numbers, punctuation, and F1–F4 / F6–F10.',
                'Numpad: Requires Num Lock.',
                'Note: Hotkeys are paused while typing or when dialogs are open.',
            ]} />
        </h3>
        {error && <div role="alert" className="text-sm text-amber-300">{error}</div>}
        {!mobile && globalState.availabilityError && <div role="alert" className="text-sm text-amber-300">{globalState.availabilityError}</div>}
        {state.saveError && <div role="alert" data-hotkey-save-error className="text-sm text-red-300">{state.saveError} {t("Your previous bindings are unchanged. Try saving again.")}</div>}
        {notice && <p role="status" className="text-sm text-slate-300">{notice}</p>}
        {!payload.bindings.length && <p className="text-sm text-slate-400">{t("No hotkeys assigned.")}</p>}
        {payload.bindings.map(row => {
            const resolved = resolveHotkey(row, targets)
            const container = resolved?.container
            const location = resolved?.macro ? t("Macro") : [container?.groupName, container?.label].filter(Boolean).join(' / ')
            return <div key={row.id} data-hotkey-row={row.id} data-hotkey-code={row.code} className="border-b border-dark-700 py-2 flex items-start gap-2">
                <div className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">
                    <p className="flex items-start gap-2 font-medium">
                        {resolved && <span className="mt-1 shrink-0">{targetIcon(resolved)}</span>}
                        <span className="min-w-0">{(resolved?.macro ? resolved.sound.name : soundDisplayName(resolved?.sound, t)) || row.displayName}</span>
                    </p>
                    <kbd className="text-xs text-slate-300" title={row.code}>{row.label}</kbd>
                    <p className={`text-xs ${resolved ? 'text-slate-400' : 'text-amber-300'}`} data-hotkey-status>{resolved ? location : t("Unresolved target. Choose a sound or macro to repair this hotkey.")}</p>
                    {row.global && <p className="text-xs text-amber-200" data-global-shortcut-status>{globalState.errors?.[row.id] || (globalState.available ? globalState.paused ? t("Global — paused while settings are open") : globalState.statuses?.[row.id]?.state || t("Global — waiting") : t("Global — in-app only on this platform"))}</p>}
                </div>
                <div className="flex flex-col gap-1 min-[420px]:flex-row">
                    <button type="button" className="min-h-10 rounded-md px-2 text-sm text-slate-300 hover:bg-dark-700 disabled:opacity-40" data-hotkey-edit disabled={!!draft} onClick={event => { origin.current = event.currentTarget; setDraft({ ...row, targetKey: row.target.unresolved ? '' : targetKey(row.target) }); setNotice('') }}>{t("Edit / repair")}</button>
                    <button type="button" className="min-h-10 rounded-md px-2 text-sm text-slate-300 hover:bg-dark-700 disabled:opacity-40" data-hotkey-remove disabled={!!draft} onClick={() => { if (onSave({ version: 3, bindings: payload.bindings.filter(item => item.id !== row.id) })) addButton.current?.focus() }}>{t("Remove")}</button>
                </div>
            </div>
        })}
        <button type="button" ref={addButton} className={`${button} border border-dark-500`} data-hotkey-add disabled={locked || !!draft} onClick={event => { origin.current = event.currentTarget; setDraft({ id: null, code: '', label: '', targetKey: '' }); setNotice('') }}>{t("+ Add hotkey")}</button>
        {draft && <div className="p-3 border border-dark-600 rounded-lg space-y-3" data-hotkey-draft>
            <div className="flex items-center gap-1"><label className="flex items-center gap-2 text-sm min-h-[44px]"><input type="checkbox" data-hotkey-global checked={!!draft.global} disabled={recording || !globalState.available && !draft.global} onChange={event => { setDraft({ ...draft, global: event.target.checked }); setNotice(event.target.checked ? t("Record a Ctrl or Alt combination on Windows. Ctrl+Alt is reserved for AltGr.") : '') }} />{t("Global on Windows")}</label>
                <SettingsInfo label={t("Global shortcut help")} lines={[
                    'Global shortcuts work across all apps but may cause conflicts.',
                    'Restriction: Ctrl+Alt is reserved for AltGr. Use Ctrl+Shift or Alt+Shift instead.',
                    'Save the hotkey, then close Settings to register it.',
                ]} />
            </div>
            <button type="button" ref={recordButton} className={button} data-hotkey-record onClick={() => { setRecording(true); setNotice(t("Hold Ctrl, Alt or Shift if wanted, then press the trigger key. Escape cancels recording.")) }}>{recording ? t("Press a key…") : draft.code ? t("Key: {} ({}) — record again", draft.label, draft.code) : t("Record key")}</button>
            {recording && <button type="button" className={button} onClick={cancelRecording}>{t("Cancel recording")}</button>}
            <SoundTargetPicker hotkeys targets={targets} value={draft.targetKey} disabled={recording}
                renderIcon={renderIcon} targetIcon={targetIcon}
                onSelect={entry => setDraft({ ...draft, targetKey: targetKey(entry.target) })} />
            <div className="flex gap-2">
                <button type="button" className="min-h-11 rounded-lg bg-lime-600 px-3 text-sm font-medium text-white hover:bg-lime-700 disabled:opacity-40" data-hotkey-save disabled={recording || !draft.code || !draft.targetKey} onClick={save}>{error ? t("Save repair") : t("Save hotkey")}</button>
                <button type="button" className={button} data-hotkey-cancel onClick={() => { setRecording(false); setDraft(null); setNotice('') }}>{t("Cancel")}</button>
            </div>
        </div>}
        {error && <button type="button" className={button} data-hotkey-reset onClick={() => {
            if (window.confirm(t("Reset all hotkeys in this profile? The saved hotkey data will be replaced."))) {
                origin.current = addButton.current
                if (onSave(emptyHotkeys())) { setDraft(null); setNotice(t("Hotkeys reset.")) }
            }
        }}>{t("Reset hotkeys")}</button>}
    </section>
}
