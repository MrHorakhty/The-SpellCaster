import { soundTargetLabel, useLanguage } from './language.js'
import SoundTargetPicker, { targetKey } from './SoundTargetPicker.jsx'
import { SettingsInfo } from './SettingsTabs.jsx'
import { useState } from 'react'
import { emptyMacros, MAX_MACROS, MAX_MACRO_STEPS, requireMacros, resolveMacroSound } from './macros.js'

const button = 'min-h-10 rounded-md px-2.5 py-1.5 text-sm text-slate-300 hover:bg-dark-700 disabled:opacity-40'
const primary = 'min-h-10 rounded-md bg-lime-600 px-3 text-sm font-medium text-white hover:bg-lime-700'
const field = 'block min-h-10 w-full min-w-0 rounded-md border border-dark-600 bg-dark-900 px-2 text-sm'
const newStep = () => ({ action: 'play', delayMs: 0, soundId: '' })

export default function MacroSettings({ state, sounds, running, runtimeError, onRun, onCancel, onSave, createId, renderIcon, IconEditor, assignDisabled, onAssign, bindings, renderSoundIcon, renderGroupIcon }) {
    const { t } = useLanguage()
    const [draft, setDraft] = useState(null)
    const [menu, setMenu] = useState(null)
    const [soundStep, setSoundStep] = useState(null)
    const [error, setError] = useState('')
    const { payload } = state
    const available = sounds.filter(entry => resolveMacroSound({ soundId: entry.target.soundId }, sounds))

    function updateStep(index, next) {
        setDraft({ ...draft, steps: draft.steps.map((step, i) => i === index ? next : step) })
    }

    function moveStep(index, offset) {
        setSoundStep(null)
        const steps = [...draft.steps]
        const [step] = steps.splice(index, 1)
        steps.splice(index + offset, 0, step)
        setDraft({ ...draft, steps })
    }

    function save() {
        try {
            const macros = draft.id
                ? payload.macros.map(macro => macro.id === draft.id ? draft : macro)
                : [...payload.macros, { ...draft, id: createId() }]
            const next = requireMacros({ version: 1, macros })
            if (draft.steps.some(step => step.action !== 'stopAll' && !resolveMacroSound(step, sounds))) {
                throw new Error(t("Choose an available sound for every play or stop step."))
            }
            onSave(next)
            setSoundStep(null); setDraft(null)
            setError('')
        } catch (error) {
            setError(error.message)
        }
    }

    return <section className="space-y-3" data-macro-settings>
        <h3 className="flex items-center gap-1 text-lg font-medium">{t("Macros")}
            <SettingsInfo label={t("Macro help")} lines={[
                'A delay runs before its step.',
                'Triggering a running macro restarts its sequence while audio already playing continues.',
            ]} />
        </h3>
        {(state.error || error || runtimeError) && <p role="alert" className="text-sm text-amber-300">{error || state.error || runtimeError}</p>}
        {!draft && payload.macros.map(macro => {
            const unresolved = macro.steps.some(step => step.action !== 'stopAll' && !resolveMacroSound(step, sounds))
            const shortcuts = bindings.filter(binding => binding.target.macroId === macro.id).map(binding => binding.label)
            return <div key={macro.id} className="relative border-b border-dark-700 py-2 lg:flex lg:items-start lg:gap-2" data-macro-row={macro.id}>
                <div className="flex min-w-0 flex-1 items-start gap-2">
                    <div className="flex min-w-0 flex-1 gap-2 py-2">
                        {renderIcon(macro.icon)}
                        <div className="min-w-0">
                            <div className="font-medium [overflow-wrap:anywhere]">{macro.name}</div>
                            {shortcuts.length > 0 && <kbd className="text-xs text-slate-400">{shortcuts.join(' · ')}</kbd>}
                            {unresolved && <p className="text-xs text-amber-300">{t("Sound needs repair")}</p>}
                        </div>
                    </div>
                    <button type="button" className={`${button} bg-dark-700 hover:bg-dark-600`} data-macro-run disabled={unresolved} onClick={() => onRun(macro)}>{running.includes(macro.id) ? t("Restart") : t("Run")}</button>
                    <button type="button" className={`${button} lg:hidden`} aria-label={t("Actions for {}", macro.name)}
                        aria-expanded={menu === macro.id} onClick={() => setMenu(menu === macro.id ? null : macro.id)}>⋯</button>
                </div>
                {running.includes(macro.id) && <button type="button" className={button} onClick={() => onCancel(macro.id)}>{t("Cancel run")}</button>}
                <div className={`${menu === macro.id ? 'flex' : 'hidden'} absolute right-0 top-12 z-10 flex-col rounded-lg border border-dark-600 bg-dark-800 p-1 shadow-lg lg:static lg:flex lg:flex-row lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
                    onKeyDown={event => {
                        if (event.key === 'Escape' && menu === macro.id) {
                            event.stopPropagation()
                            setMenu(null)
                            event.currentTarget.parentElement.querySelector('[aria-expanded]')?.focus()
                        }
                    }}>
                <button type="button" className={`${button} text-left`} disabled={assignDisabled} onClick={() => { setMenu(null); onAssign(macro) }}>{t("Assign hotkey")}</button>
                <button type="button" className={`${button} text-left`} onClick={() => { setMenu(null); setDraft(macro); setError('') }}>{t("Edit")}</button>
                <button type="button" className={`${button} text-left`} onClick={() => {
                    setMenu(null)
                    if (!window.confirm(t("Remove macro “{}”?", macro.name))) return
                    try { onSave({ ...payload, macros: payload.macros.filter(row => row.id !== macro.id) }); setError('') }
                    catch (error) { setError(error.message) }
                }}>{t("Remove")}</button>
                </div>
            </div>
        })}
        {!draft && <button type="button" className={`${button} border border-dark-600 bg-dark-700 hover:bg-dark-600`} data-macro-add disabled={!!state.error || payload.macros.length >= MAX_MACROS}
            onClick={() => { setDraft({ name: '', steps: [newStep()] }); setError('') }}>{t("+ Add macro")}</button>}
        {state.error && <button type="button" className={button} onClick={() => {
            if (!window.confirm(t("Replace the saved macros with an empty list?"))) return
            try { onSave(emptyMacros()); setError('') } catch (error) { setError(error.message) }
        }}>{t("Reset macros")}</button>}
        {draft && <form className="space-y-2" onSubmit={event => { event.preventDefault(); save() }}>
            <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-sm">{t("Macro name")}<input autoFocus required maxLength={300} className={field} data-macro-name value={draft.name}
                onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
            <IconEditor compact value={draft.icon || ''} fallback={renderIcon()} onChange={icon => setDraft({ ...draft, icon })} />
            </div>
            {draft.steps.map((step, index) => <fieldset key={index} className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg border border-dark-600 px-2 pb-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_8rem]">
                <legend className="px-1 text-xs text-slate-400">{t("Step")} {index + 1}</legend>
                <label className="col-start-1 row-start-1 min-w-0 text-xs">{t("Action")}<select className={field} data-macro-action value={step.action}
                    onChange={event => updateStep(index, { ...step, action: event.target.value })}>
                    <option value="play">{t("Play sound")}</option><option value="stop">{t("Stop sound")}</option><option value="stopAll">{t("Stop all sounds")}</option>
                </select></label>
                {step.action !== 'stopAll' && <div className="col-span-2 col-start-1 row-start-2 min-w-0 text-xs sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    <span>{t("Sound")}</span>
                    <button type="button" data-macro-sound aria-expanded={soundStep === index}
                        className={`${field} flex items-center gap-2 text-left [overflow-wrap:anywhere]`}
                        onClick={() => setSoundStep(soundStep === index ? null : index)}>
                        {soundTargetLabel(resolveMacroSound(step, available), t) || t("Choose a sound")}
                    </button>
                </div>}
                {step.action !== 'stopAll' && soundStep === index && <div className="col-span-full row-start-3 sm:row-start-2">
                    <SoundTargetPicker targets={available} value={targetKey(step)} renderIcon={renderGroupIcon}
                        targetIcon={entry => renderSoundIcon(entry.sound)} onSelect={entry => {
                            updateStep(index, { action: step.action, delayMs: step.delayMs, soundId: entry.target.soundId })
                            setSoundStep(null)
                        }} />
                </div>}
                <label className="col-start-2 row-start-1 min-w-0 text-xs sm:col-start-3">{t("Delay (seconds)")}<input required type="number" min="0" max="3600" step="0.001" className={field}
                    data-macro-delay value={step.delayMs === '' ? '' : step.delayMs / 1000}
                    onChange={event => updateStep(index, { ...step, delayMs: event.target.value === '' ? '' : Math.round(event.target.valueAsNumber * 1000) })} /></label>
                <div className="col-span-full flex flex-wrap gap-1">
                    <button type="button" className={button} disabled={index === 0} onClick={() => moveStep(index, -1)}>{t("Move up")}</button>
                    <button type="button" className={button} disabled={index === draft.steps.length - 1} onClick={() => moveStep(index, 1)}>{t("Move down")}</button>
                    <button type="button" className={button} disabled={draft.steps.length === 1} onClick={() => { setSoundStep(null); setDraft({ ...draft, steps: draft.steps.filter((_, i) => i !== index) }) }}>{t("Remove step")}</button>
                </div>
            </fieldset>)}
            <div className="flex flex-wrap gap-2">
                <button type="button" className={button} data-macro-add-step disabled={draft.steps.length >= MAX_MACRO_STEPS}
                    onClick={() => setDraft({ ...draft, steps: [...draft.steps, newStep()] })}>{t("Add step")}</button>
                <button type="submit" className={primary} data-macro-save>{t("Save macro")}</button>
                <button type="button" className={button} onClick={() => { setSoundStep(null); setDraft(null); setError('') }}>{t("Cancel edit")}</button>
            </div>
        </form>}
    </section>
}
