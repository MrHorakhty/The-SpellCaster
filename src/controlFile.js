import { hotkeySignature, requireHotkeys } from './hotkeys.js'
import { globalSignature } from './globalKeys.js'
import { requireMacros } from './macros.js'

export const CONTROL_EXTENSION = 'spellkeys'
export const MAX_CONTROL_BYTES = 2 * 1024 * 1024
const format = 'spellcaster-controls'
const identity = value => typeof value === 'string' && value.length > 0 && value.length <= 2000

function indexSounds(sounds, keyOf) {
    const index = new Map()
    for (const sound of sounds) {
        const key = keyOf(sound)
        index.set(key, index.has(key) ? null : sound)
    }
    return index
}

function soundIds(hotkeys, macros) {
    return new Set([
        ...hotkeys.bindings.filter(row => row.target.soundId && !row.target.unresolved).map(row => row.target.soundId),
        ...macros.macros.flatMap(macro => macro.steps.filter(step => step.soundId && !step.unresolved).map(step => step.soundId)),
    ])
}

export function encodeControls(hotkeys, macros, sounds) {
    hotkeys = requireHotkeys(hotkeys)
    macros = requireMacros(macros)
    const byId = indexSounds(sounds, entry => entry.target.soundId)
    const bySyncId = indexSounds(sounds, entry => entry.sound.syncId)
    const references = []
    for (const soundId of soundIds(hotkeys, macros)) {
        const syncId = byId.get(soundId)?.sound.syncId
        if (identity(syncId) && bySyncId.get(syncId)) {
            references.push({ soundId, syncId })
        }
    }
    const bytes = new TextEncoder().encode(JSON.stringify({ format, version: 1, hotkeys, macros, references }, null, 2))
    if (bytes.length > MAX_CONTROL_BYTES) throw new Error('The controls file exceeds 2 MB.')
    return bytes
}

export function decodeControls(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length > MAX_CONTROL_BYTES) throw new Error('Choose a controls file under 2 MB.')
    let value
    try { value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) } catch {
        throw new Error('The controls file is not valid JSON.')
    }
    if (value?.format !== format || value.version !== 1 || !value.hotkeys || !value.macros ||
        !Array.isArray(value.references) || value.references.length > 10500) {
        throw new Error('This controls file format is unsupported.')
    }
    const hotkeys = requireHotkeys(value.hotkeys)
    const macros = requireMacros(value.macros)
    const ids = soundIds(hotkeys, macros)
    const references = new Map()
    const syncIds = new Set()
    for (const row of value.references) {
        if (!ids.has(row?.soundId) || !identity(row.syncId) || references.has(row.soundId) || syncIds.has(row.syncId)) {
            throw new Error('The controls file contains invalid sound references.')
        }
        references.set(row.soundId, row.syncId)
        syncIds.add(row.syncId)
    }
    return { hotkeys, macros, references }
}

export function planControlImport(file, current, sounds, createId) {
    const macros = [...current.macros.macros]
    const bindings = [...current.hotkeys.bindings]
    const macroIds = new Map()
    const bindingIds = new Set(bindings.map(row => row.id))
    const chords = new Set(bindings.map(hotkeySignature))
    const globalChords = new Set(bindings.filter(row => row.global).map(globalSignature))
    const byId = indexSounds(sounds, entry => entry.target.soundId)
    const bySyncId = indexSounds(sounds, entry => entry.sound.syncId)
    const resolve = reference => {
        const syncId = file.references.get(reference.soundId)
        if (!syncId || reference.unresolved) return null
        const entry = bySyncId.get(syncId)
        return entry && byId.get(entry.target.soundId) === entry ? entry : null
    }
    let unresolved = 0
    let skipped = 0
    for (const macro of file.macros.macros) {
        const steps = macro.steps.map(step => {
            if (step.action === 'stopAll') return step
            const match = resolve(step)
            if (match) return { ...step, soundId: match.target.soundId }
            unresolved++
            return { ...step, unresolved: true }
        })
        const existing = macros.find(row => row.id === macro.id)
        const id = existing ? createId() : macro.id
        macroIds.set(macro.id, id)
        macros.push({ ...macro, id, steps })
    }
    for (const row of file.hotkeys.bindings) {
        const chord = hotkeySignature(row)
        const global = row.global ? globalSignature(row) : null
        if (chords.has(chord) || (global && globalChords.has(global))) {
            skipped++
            continue
        }
        let target
        if (row.target.macroId) {
            const macroId = !row.target.unresolved && macroIds.get(row.target.macroId)
            target = macroId ? { macroId } : { ...row.target, unresolved: true }
        } else {
            target = resolve(row.target)?.target ?? { ...row.target, unresolved: true }
        }
        if (target.unresolved) unresolved++
        const id = bindingIds.has(row.id) ? createId() : row.id
        bindings.push({ ...row, id, target })
        bindingIds.add(id)
        chords.add(chord)
        if (global) globalChords.add(global)
    }
    return {
        hotkeys: requireHotkeys({ version: 3, bindings }),
        macros: requireMacros({ version: 1, macros }),
        unresolved,
        skipped,
    }
}
