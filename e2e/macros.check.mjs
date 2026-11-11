import assert from 'node:assert/strict'
import { createMacroScheduler } from '../src/macroScheduler.js'
import { requireMacros, resolveMacroSound } from '../src/macros.js'
import { decodeControls, encodeControls, planControlImport } from '../src/controlFile.js'
import { exportBundle, parseBundle } from '../src/profileBundle.js'
import { mergeProfileRecords } from '../src/profileMerge.js'
import { createPlaybackRequests } from '../src/playbackRequests.js'

let passed = 0
async function check(name, run) {
    await run()
    passed++
    console.log('PASS', name)
}

function clock() {
    let time = 0
    const timers = new Map()
    return {
        now: () => time,
        schedule(fn, delay) {
            const key = Symbol()
            timers.set(key, { fn, due: time + delay })
            return key
        },
        unschedule: key => timers.delete(key),
        advance(to) {
            time = to
            while (true) {
                const next = [...timers.entries()].sort((a, b) => a[1].due - b[1].due)[0]
                if (!next || next[1].due > to) return
                timers.delete(next[0])
                next[1].fn()
            }
        },
    }
}

const macro = (id, ...delays) => ({ id, name: id, steps: delays.map((delayMs, i) => ({ action: 'play', delayMs, soundId: String(i) })) })

await check('late wakeup catches up without drifting and preserves equal-time order', () => {
    const time = clock(), played = []
    const runs = createMacroScheduler(step => played.push([step.soundId, time.now()]), time)
    runs.start(macro('a', 10, 0, 10, 10))
    time.advance(24)
    assert.deepEqual(played, [['0', 24], ['1', 24], ['2', 24]])
    time.advance(30)
    assert.deepEqual(played.at(-1), ['3', 30])
})

await check('restart invalidates previous pending work without undoing dispatched steps', () => {
    const time = clock(), played = [], tokens = []
    const runs = createMacroScheduler((step, token) => { played.push(step.soundId); tokens.push(token) }, time)
    runs.start(macro('a', 0, 10))
    time.advance(5)
    runs.start(macro('a', 0, 10))
    assert.equal(tokens[0].current(), false)
    time.advance(10)
    assert.deepEqual(played, ['0', '0'])
    time.advance(15)
    assert.deepEqual(played, ['0', '0', '1'])
})

await check('cancel-all preserves only the issuing macro when requested', () => {
    const time = clock(), played = []
    const runs = createMacroScheduler((_, token) => played.push(token.macroId), time)
    runs.start(macro('a', 10)); runs.start(macro('b', 10))
    runs.cancelAll('b')
    time.advance(10)
    assert.deepEqual(played, ['b'])
    runs.start(macro('b', 10)); runs.cancelAll()
    time.advance(30)
    assert.deepEqual(played, ['b'])
})

await check('final asynchronous play retains its token until it settles', async () => {
    let release, token
    const waiting = new Promise(resolve => { release = resolve })
    const runs = createMacroScheduler((_, info) => { token = info; return waiting }, clock())
    runs.start(macro('a', 0))
    assert.equal(token.current(), true)
    release()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(token.current(), false)
})

await check('asynchronous failure cancels remaining steps and reports the error', async () => {
    const time = clock(), errors = []
    const runs = createMacroScheduler(() => Promise.reject(new Error('read failed')), { ...time, failed: error => errors.push(error.message) })
    runs.start(macro('a', 0, 10))
    await new Promise(resolve => setImmediate(resolve))
    time.advance(10)
    assert.deepEqual(errors, ['read failed'])
})

await check('invalid timing, duplicate IDs and future formats refuse the full payload', () => {
    const valid = macro('a', 0)
    assert.deepEqual(requireMacros({ version: 1, macros: [valid] }).macros, [valid])
    assert.throws(() => requireMacros({ version: 1, macros: [valid, valid] }))
    assert.throws(() => requireMacros({ version: 1, macros: [macro('a', -1)] }))
    assert.throws(() => requireMacros({ version: 2, macros: [] }))
})

await check('ambiguous and explicitly unresolved sound references are inert', () => {
    const entry = { target: { soundId: '1' } }
    assert.equal(resolveMacroSound({ soundId: '1' }, [entry]), entry)
    assert.equal(resolveMacroSound({ soundId: '1' }, [entry, entry]), null)
    assert.equal(resolveMacroSound({ soundId: '1', unresolved: true }, [entry]), null)
})

await check('sound, primed group and all-stop fence only outstanding audio reads', () => {
    const reads = createPlaybackRequests()
    const sound = reads.begin('first', 'group')
    const prime = reads.begin('second', 'group')
    const other = reads.begin('second', 'other')
    reads.stopSound('first')
    assert.equal(sound.current(), false)
    assert.equal(prime.current(), true)
    reads.stopGroup('group')
    assert.equal(prime.current(), false)
    assert.equal(other.current(), true)
    reads.stopAll()
    assert.equal(other.current(), false)
    const next = reads.begin('first', 'group')
    assert.equal(next.current(), true)
    next.finish()
    assert.equal(next.current(), false)
})

const sound = (id, syncId) => ({
    sound: { id, syncId, files: ['audio-secret.wav'] },
    target: { soundId: id, containerType: 'character', containerId: 'hero', groupId: null },
})
const source = sound('original', 'stable-id')
const payload = {
    hotkeys: { version: 3, bindings: [
        { id: 'key', label: 'A', code: 'KeyA', displayName: 'Macro', target: { macroId: 'm' } },
        { id: 'sound-key', label: 'B', code: 'KeyB', displayName: 'Sound', target: source.target },
    ] },
    macros: { version: 1, macros: [{ id: 'm', name: 'Macro', icon: 'Music', steps: [{ action: 'play', delayMs: 0, soundId: 'original' }] }] },
}
const encoded = encodeControls(payload.hotkeys, payload.macros, [source])
const decoded = decodeControls(encoded)

await check('control file carries only control records and sound identity metadata', () => {
    assert.equal(new TextDecoder().decode(encoded).includes('audio-secret.wav'), false)
    assert.equal(decoded.references.get('original'), 'stable-id')
    assert.equal(decoded.macros.macros[0].icon, 'Music')
    assert.throws(() => decodeControls(new Uint8Array([255])))
    assert.throws(() => decodeControls(new TextEncoder().encode('{"format":"spellcaster-controls","version":1}')))
})

await check('merge remaps by unique sync identity and ignores an unrelated matching ID', () => {
    const empty = { hotkeys: { version: 3, bindings: [] }, macros: { version: 1, macros: [] } }
    const imported = planControlImport(decoded, empty, [sound('original', 'other'), sound('new', 'stable-id')], () => 'unused')
    assert.equal(imported.macros.macros[0].steps[0].soundId, 'new')
    assert.equal(imported.hotkeys.bindings[1].target.soundId, 'new')
    const unresolved = planControlImport(decoded, empty, [sound('original', 'other')], () => 'unused')
    assert.equal(unresolved.unresolved, 2)
    assert.equal(unresolved.hotkeys.bindings[1].target.unresolved, true)
})

await check('merge keeps current chords and remaps imported macro ID collisions', () => {
    const current = { ...payload, hotkeys: { version: 3, bindings: [payload.hotkeys.bindings[1]] } }
    const imported = planControlImport(decoded, current, [source], () => 'copy')
    assert.equal(imported.skipped, 1)
    assert.equal(imported.hotkeys.bindings[1].target.macroId, 'copy')
    assert.deepEqual(imported.macros.macros.map(row => row.id), ['m', 'copy'])
})

await check('full bundle format carries macros and their shortcut targets', async () => {
    const saved = await exportBundle({ profileId: 'p_test', profileName: 'Test controls', data: payload, settings: {}, dataVersion: '3' })
    const unpacked = parseBundle(saved.bytes)
    assert.equal(unpacked.manifest.formatVersion, 4)
    assert.deepEqual(unpacked.data.macros, payload.macros)
    assert.equal(unpacked.data.hotkeys.bindings[0].target.macroId, 'm')
})

await check('board merge remaps each macro against its own original sound identity', () => {
    const board = (syncId, name) => ({
        characters: [{ id: 'hero', syncId: 'hero', sounds: [{ id: 'original', syncId, name }] }],
        macros: payload.macros,
    })
    const merged = mergeProfileRecords(board('local', 'Local'), board('incoming', 'Incoming'))
    const sounds = merged.characters[0].sounds
    const local = sounds.find(row => row.syncId === 'local')
    const incoming = sounds.find(row => row.syncId === 'incoming')
    assert.ok(local && incoming && local.id !== incoming.id)
    assert.equal(merged.macros.macros[0].steps[0].soundId, local.id)
    assert.equal(merged.macros.macros[1].steps[0].soundId, incoming.id)
    assert.notEqual(merged.macros.macros[1].id, 'm')
})

console.log(`${passed}/${passed} PASS`)
