export const MACROS_KEY = 'ttrpg_macros'
export const MAX_MACROS = 100
export const MAX_MACRO_STEPS = 100
export const MAX_DELAY_MS = 3_600_000
export const emptyMacros = () => ({ version: 1, macros: [] })

const isText = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 300

function normalizeStep(step) {
    if (!step || !['play', 'stop', 'stopAll'].includes(step.action) ||
        !Number.isInteger(step.delayMs) || step.delayMs < 0 || step.delayMs > MAX_DELAY_MS) return null
    const { action, delayMs } = step
    if (action === 'stopAll') return { action, delayMs }
    if (!isText(step.soundId) || (step.unresolved !== undefined && typeof step.unresolved !== 'boolean')) return null
    return { action, delayMs, soundId: step.soundId, ...(step.unresolved ? { unresolved: true } : {}) }
}

export function inspectMacros(raw) {
    if (raw == null) return { payload: emptyMacros(), error: '' }
    const invalid = { payload: emptyMacros(), error: 'Saved macros are invalid or use an unsupported format.' }
    let value
    try { value = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { return invalid }
    if (value?.version !== 1 || !Array.isArray(value.macros) || value.macros.length > MAX_MACROS) return invalid
    const macros = []
    const ids = new Set()
    for (const macro of value.macros) {
        if (!isText(macro?.id) || !isText(macro.name) || ids.has(macro.id) ||
            (macro.icon !== undefined && macro.icon !== '' && !isText(macro.icon)) ||
            !Array.isArray(macro.steps) || !macro.steps.length || macro.steps.length > MAX_MACRO_STEPS) return invalid
        const steps = macro.steps.map(normalizeStep)
        if (steps.includes(null)) return invalid
        ids.add(macro.id)
        macros.push({ id: macro.id, name: macro.name.trim(), ...(macro.icon ? { icon: macro.icon } : {}), steps })
    }
    return { payload: { version: 1, macros }, error: '' }
}

export function requireMacros(raw) {
    const { payload, error } = inspectMacros(raw)
    if (error) throw new Error(error)
    return payload
}

export function resolveMacroSound(step, soundTargets) {
    if (step.unresolved) return null
    const matches = soundTargets.filter(entry => entry.target.soundId === step.soundId)
    return matches.length === 1 ? matches[0] : null
}
