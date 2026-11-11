import { SettingsInfo } from './SettingsTabs.jsx'
import { useState } from 'react'
import { emptyMacros, MAX_MACROS, MAX_MACRO_STEPS, requireMacros, resolveMacroSound } from './macros.js'

const button = 'min-h-[44px] rounded-lg bg-dark-700 px-3 py-2 text-sm disabled:opacity-40'
const field = 'min-h-[44px] w-full rounded-lg bg-dark-800 p-2'
const newStep = () => ({ action: 'play', delayMs: 0, soundId: '' })

export default function MacroSettings({ state, sounds, running, runtimeError, onRun, onCancel, onSave, createId, renderIcon, IconEditor, assignDisabled, onAssign }) {
    const [draft, setDraft] = useState(null)
    const [error, setError] = useState('')
    const { payload } = state
    const available = sounds.filter(entry => resolveMacroSound({ soundId: entry.target.soundId }, sounds))

    function updateStep(index, next) {
        setDraft({ ...draft, steps: draft.steps.map((step, i) => i === index ? next : step) })
    }

    function moveStep(index, offset) {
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
                throw new Error('Choose an available sound for every play or stop step.')
            }
            onSave(next)
            setDraft(null)
            setError('')
        } catch (error) {
            setError(error.message)
        }
    }

    return <section className="space-y-3 border-t border-dark-700 pt-4" data-macro-settings>
        <h3 className="flex items-center gap-1 text-lg font-medium">Macros
            <SettingsInfo label="Macro help" lines={[
                'A delay runs before its step.',
                'Triggering a running macro restarts its sequence while audio already playing continues.',
            ]} />
        </h3>
        {(state.error || error || runtimeError) && <p role="alert" className="text-sm text-amber-300">{error || state.error || runtimeError}</p>}
        {payload.macros.map(macro => {
            const unresolved = macro.steps.some(step => step.action !== 'stopAll' && !resolveMacroSound(step, sounds))
            return <div key={macro.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-dark-900 p-3" data-macro-row={macro.id}>
                <span className="flex min-w-0 flex-1 items-center gap-2 break-words">{renderIcon(macro.icon)}{macro.name}</span>
                <button type="button" className={button} disabled={assignDisabled} onClick={() => onAssign(macro)}>Assign hotkey</button>
                {unresolved && <span className="text-sm text-amber-300">Sound needs repair</span>}
                <button type="button" className={button} data-macro-run disabled={unresolved} onClick={() => onRun(macro)}>{running.includes(macro.id) ? 'Restart' : 'Run'}</button>
                {running.includes(macro.id) && <button type="button" className={button} onClick={() => onCancel(macro.id)}>Cancel run</button>}
                <button type="button" className={button} disabled={!!draft} onClick={() => { setDraft(macro); setError('') }}>Edit</button>
                <button type="button" className={button} disabled={!!draft} onClick={() => {
                    if (!window.confirm(`Remove macro “${macro.name}”?`)) return
                    try { onSave({ ...payload, macros: payload.macros.filter(row => row.id !== macro.id) }); setError('') }
                    catch (error) { setError(error.message) }
                }}>Remove</button>
            </div>
        })}
        <button type="button" className={button} data-macro-add disabled={!!draft || !!state.error || payload.macros.length >= MAX_MACROS}
            onClick={() => { setDraft({ name: '', steps: [newStep()] }); setError('') }}>Add macro</button>
        {state.error && <button type="button" className={button} onClick={() => {
            if (!window.confirm('Replace the saved macros with an empty list?')) return
            try { onSave(emptyMacros()); setError('') } catch (error) { setError(error.message) }
        }}>Reset macros</button>}
        {draft && <form className="space-y-3" onSubmit={event => { event.preventDefault(); save() }}>
            <label className="block">Macro name<input required maxLength={300} className={field} data-macro-name value={draft.name}
                onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
            <IconEditor label="Macro icon" value={draft.icon || ''} onChange={icon => setDraft({ ...draft, icon })} />
            {draft.steps.map((step, index) => <fieldset key={index} className="space-y-2 rounded-lg border border-dark-600 p-3">
                <legend>Step {index + 1}</legend>
                <label className="block">Action<select className={field} data-macro-action value={step.action}
                    onChange={event => updateStep(index, { ...step, action: event.target.value })}>
                    <option value="play">Play sound</option><option value="stop">Stop sound</option><option value="stopAll">Stop all sounds</option>
                </select></label>
                {step.action !== 'stopAll' && <label className="block">Sound<select required className={field} data-macro-sound
                    value={resolveMacroSound(step, available) ? step.soundId : ''}
                    onChange={event => updateStep(index, { action: step.action, delayMs: step.delayMs, soundId: event.target.value })}>
                    <option value="">Choose a sound</option>
                    {available.map(entry => <option key={entry.target.soundId} value={entry.target.soundId}>{entry.label}</option>)}
                </select></label>}
                <label className="block">Delay before step (seconds)<input required type="number" min="0" max="3600" step="0.001" className={field}
                    data-macro-delay value={step.delayMs === '' ? '' : step.delayMs / 1000}
                    onChange={event => updateStep(index, { ...step, delayMs: event.target.value === '' ? '' : Math.round(event.target.valueAsNumber * 1000) })} /></label>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={button} disabled={index === 0} onClick={() => moveStep(index, -1)}>Move up</button>
                    <button type="button" className={button} disabled={index === draft.steps.length - 1} onClick={() => moveStep(index, 1)}>Move down</button>
                    <button type="button" className={button} disabled={draft.steps.length === 1} onClick={() => setDraft({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })}>Remove step</button>
                </div>
            </fieldset>)}
            <div className="flex flex-wrap gap-2">
                <button type="button" className={button} data-macro-add-step disabled={draft.steps.length >= MAX_MACRO_STEPS}
                    onClick={() => setDraft({ ...draft, steps: [...draft.steps, newStep()] })}>Add step</button>
                <button type="submit" className={button} data-macro-save>Save macro</button>
                <button type="button" className={button} onClick={() => { setDraft(null); setError('') }}>Cancel edit</button>
            </div>
        </form>}
    </section>
}
