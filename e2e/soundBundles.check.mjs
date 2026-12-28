import assert from 'node:assert/strict'
import { bundlePlayback, independentMember, linkedMember, linkedSettings, soundIndex, resolveBundleMember } from '../src/soundBundles.js'
import { collectProfileUploads, exportBundle, parseBundle, pruneUnresolvableSounds } from '../src/profileBundle.js'
import { normalizeRecords, liveRecords, reconcileRecords } from '../src/profileRecords.js'
import { mergeProfileRecords } from '../src/profileMerge.js'
import { applyTransfer } from '../src/transfers.js'

let passed = 0, failed = 0
async function check(name, run) {
    try { await run(); passed++; console.log(`PASS ${name}`) }
    catch (error) { failed++; console.error(`FAIL ${name}: ${error.stack}`) }
}
const source = { id: 'a', syncId: 'original', name: 'Rain', volume: 0.4, loop: true,
    files: [{ storedName: 'rain.wav', name: 'rain.wav', displayName: 'Rain.wav', fadeIn: 1 }],
    icon: 'rain.png', iconDisplayName: 'Rain.png' }
const link = linkedMember(source, () => 'link')
const copy = independentMember(source, () => 'copy')
const bundle = { id: 'b', syncId: 'bundle', kind: 'bundle', name: 'Storm', volume: 0.5, sounds: [link, copy] }
const board = { characters: [{ id: 'c', sounds: [source, bundle] }], environmentSounds: [{ category: 'Weather', sounds: [] }], groups: [] }
const index = soundIndex(board.characters)
await check('a linked member resolves the original record', () => assert.equal(resolveBundleMember(link, index), source))
await check('independent member owns a fresh UI identity', () => assert.equal(copy.id, 'copy'))
await check('independent member has no inherited sync identity', () => assert.equal(copy.syncId, undefined))
await check('nested file settings are cloned independently', () => { const other = independentMember(source); other.files[0].fadeIn = 7; assert.equal(source.files[0].fadeIn, 1) })
await check('unlink snapshots volume and loops', () => { const detached = independentMember(resolveBundleMember(link, index)); assert.equal(detached.volume, 0.4); assert.equal(detached.loop, true) })
await check('links track edits to original fields', () => { const next = soundIndex([{ sounds: [{ ...source, volume: 0.1 }] }]); assert.equal(resolveBundleMember(link, next).volume, 0.1) })
await check('independent copies do not track original edits', () => assert.equal(resolveBundleMember(copy, soundIndex([{ sounds: [{ ...source, volume: 0.1 }] }])).volume, 0.4))
await check('deleted original is unresolved', () => assert.equal(resolveBundleMember(link, soundIndex([{ sounds: [{ ...source, deletedAt: 1 }] }])), null))
await check('same UI id cannot redirect a deleted link', () => assert.equal(resolveBundleMember(link, soundIndex([{ sounds: [{ ...source, syncId: 'different' }] }])), null))
await check('bundle members start in stored order', () => assert.deepEqual(bundlePlayback(bundle, index).members.map(row => row.memberId), ['link', 'copy']))
await check('missing links are reported while independent members remain', () => { const plan = bundlePlayback(bundle, soundIndex([])); assert.equal(plan.members.length, 1); assert.equal(plan.missing.length, 1) })
await check('tombstoned members never play', () => assert.equal(bundlePlayback({ ...bundle, sounds: [{ ...copy, deletedAt: 1 }] }, index).members.length, 0))
await check('nested bundles are refused as independent members', () => assert.throws(() => independentMember(bundle)))
await check('nested bundles are refused as linked members', () => assert.throws(() => linkedMember(bundle)))
await check('an unresolved placeholder cannot be copied as a sound', () => assert.throws(() => independentMember(link)))
await check('linking only accepts saved originals', () => assert.throws(() => linkedMember(copy)))
await check('relink uses settings of the member being edited', () => assert.equal(linkedSettings({ ...copy, name: 'New Rain', volume: 0.2 }).volume, 0.2))
await check('relink preserves the other identity', () => { const next = { ...source, ...linkedSettings(copy) }; assert.equal(next.id, 'a'); assert.equal(next.syncId, 'original') })
await check('relink clears a superseded legacy single file', () => assert.equal({ file: 'old.mp3', ...linkedSettings(copy) }.file, undefined))
await check('relink resets absent legacy visual fields instead of retaining target settings', () => {
    const next = { glowEnabled: true, brightness: 0.2, ...linkedSettings(copy) }
    assert.equal(next.glowEnabled, false); assert.equal(next.brightness, 1)
})
await check('relink does not transfer a canonical link key', () => assert.equal(linkedSettings({ ...copy, bundleLinkKey: 'other' }).bundleLinkKey, undefined))
await check('copies do not inherit canonical link keys', () => assert.equal(independentMember({ ...source, bundleLinkKey: 'original' }).bundleLinkKey, undefined))
await check('a move can retain links despite location sync identity change', () => { const moved = { ...source, syncId: 'new-location', bundleLinkKey: source.syncId }; assert.equal(resolveBundleMember(link, soundIndex([{ sounds: [moved] }])), moved) })
await check('UI id remapping during merge does not break links', () => { const renamed = { ...source, id: 'remapped' }; assert.equal(resolveBundleMember(link, soundIndex([{ sounds: [renamed] }])), renamed) })
await check('owned member uploads are exported even without originals', () => { const uploads = collectProfileUploads({ characters: [{ sounds: [bundle] }] }); assert.deepEqual(uploads.map(row => row.storedName).sort(), ['rain.png', 'rain.wav']) })
await check('links do not duplicate uploads', () => assert.equal(collectProfileUploads(board).length, 2))
await check('nested deleted members own no blobs', () => assert.equal(collectProfileUploads({ characters: [{ sounds: [{ ...bundle, sounds: [{ ...copy, deletedAt: 2 }] }] }] }).length, 0))
const exported = await exportBundle({ profileId: 'test', profileName: 'Storm', appVersion: 'test', dataVersion: '3', data: board,
    readFile: async name => new TextEncoder().encode(name), settings: {} })
const parsed = parseBundle(exported.bytes)
await check('format 5 fences older readers', () => assert.equal(parsed.manifest.formatVersion, 5))
await check('nested upload references are rewritten to packaged blob names', () => {
    const member = parsed.data.characters[0].sounds[1].sounds[1]
    assert.notEqual(member.files[0].storedName, 'rain.wav'); assert.notEqual(member.icon, 'rain.png')
})
await check('round trip preserves linked identity', () => assert.equal(parsed.data.characters[0].sounds[1].sounds[0].linkSyncId, 'original'))
await check('round trip preserves independent volume and fades', () => { const member = parsed.data.characters[0].sounds[1].sounds[1]; assert.equal(member.volume, 0.4); assert.equal(member.files[0].fadeIn, 1) })
await check('missing owned upload is pruned inside bundle and reported', () => { const result = pruneUnresolvableSounds({ ...board, characters: [{ sounds: [bundle] }] }, []); assert.equal(result.dropped.length, 1); assert.equal(result.data.characters[0].sounds[0].sounds.length, 1) })
await check('available nested uploads survive import pruning', () => { const result = pruneUnresolvableSounds(parsed.data, parsed.manifest.files); assert.equal(result.dropped.length, 0) })
await check('owned member edits reconcile independently', () => { const before = normalizeRecords([bundle], 'board'); const after = reconcileRecords(before, [{ ...liveRecords(before)[0], sounds: [link, { ...copy, volume: 0.2 }] }], { now: 10 }); assert.equal(after[0].sounds.find(row => row.id === 'copy').volume, 0.2) })
await check('owned removal leaves reference-free tombstones', () => { const before = normalizeRecords([bundle], 'board'); const after = reconcileRecords(before, [{ ...liveRecords(before)[0], sounds: [link] }], { now: 10 }); const removed = after[0].sounds.find(row => row.id === 'copy'); assert.ok(removed.deletedAt); assert.equal(removed.files, undefined) })
const sourceRef = { containerType: 'character', containerId: 'c', groupId: null }
const targetRef = { containerType: 'environment', containerId: 'Weather', groupId: null }
const transferred = applyTransfer(board, { source: sourceRef, target: targetRef, mode: 'copy', scope: 'sound', soundId: 'b' }).board
await check('copied bundle has a fresh root id', () => assert.notEqual(transferred.environmentSounds[0].sounds[0].id, 'b'))
await check('copied bundle owns fresh member ids', () => assert.notEqual(transferred.environmentSounds[0].sounds[0].sounds[1].id, 'copy'))
await check('copied bundle keeps its linked original', () => assert.equal(transferred.environmentSounds[0].sounds[0].sounds[0].linkSyncId, 'original'))
await check('copied bundle keeps independently editable settings', () => assert.equal(transferred.environmentSounds[0].sounds[0].sounds[1].volume, 0.4))
await check('merge remaps colliding owned member ids', () => {
    const local = { ...board, characters: normalizeRecords(board.characters, 'characters') }
    const incoming = { characters: [{ id: 'd', syncId: 'd', sounds: [{ ...bundle, id: 'b2', syncId: 'bundle2', sounds: [{ ...copy, syncId: 'another-copy' }] }] }], environmentSounds: [], groups: [] }
    const merged = mergeProfileRecords(local, incoming)
    const ids = soundIndex(merged.characters).byId
    assert.equal(ids.size, 6)
})
console.log(`soundBundles ${passed}/${passed + failed} PASS; ${failed} FAIL`)
process.exitCode = failed ? 1 : 0
