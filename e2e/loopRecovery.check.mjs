import assert from 'node:assert/strict'
import { createLoopRecovery } from '../src/loopRecovery.js'

let passed = 0
const flush = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
class AudioProbe extends EventTarget {
    paused = false; ended = false; seeking = false; stopped = false; currentTime = 0
    plays = 0; pauses = 0; result = null
    play() { this.plays++; this.paused = false; this.ended = false; return this.result || Promise.resolve() }
    pause() { this.pauses++; this.paused = true; this.dispatchEvent(new Event('pause')) }
    emit(type) { this.dispatchEvent(new Event(type)) }
}
async function check(name, run) { await run(); passed++; console.log(`PASS ${name}`) }
await check('an unrelated paused sound is not resumed', () => { const a = new AudioProbe(); const r = createLoopRecovery(a); a.pause(); r.check(); assert.equal(a.plays, 0) })
await check('rewind waits until seeking has settled', async () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.seeking = true; a.pause(); r.check(); assert.equal(a.plays, 0); a.seeking = false; a.emit('seeked'); await flush(); assert.equal(a.plays, 1) })
await check('a pause queued after seeked resumes instead of sticking near zero', async () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.currentTime = 0.001; a.emit('seeked'); a.pause(); await flush(); assert.equal(a.plays, 1); assert.equal(a.paused, false) })
await check('watchdog catches a late pause even without a pause event', async () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.currentTime = 0.001; a.paused = true; r.check(); await flush(); assert.equal(a.paused, false) })
await check('only one resume may be pending', async () => { const a = new AudioProbe(), wait = deferred(); a.result = wait.promise; const r = createLoopRecovery(a); r.arm(); a.pause(); a.pause(); a.emit('seeked'); r.check(); assert.equal(a.plays, 1); wait.resolve(); await flush() })
await check('pause after an earlier play promise resolves is caught by watchdog', async () => { const a = new AudioProbe(), wait = deferred(); a.result = wait.promise; const r = createLoopRecovery(a); r.arm(); a.pause(); a.paused = true; wait.resolve(); await flush(); r.check(); assert.equal(a.plays, 2) })
await check('actual progress disarms recovery for later unrelated pauses', () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.currentTime = 0.06; r.check(); a.pause(); assert.equal(a.plays, 0) })
await check('the next loop can arm a fresh recovery', async () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.currentTime = 0.1; r.check(); a.currentTime = 0; r.arm(); a.pause(); await flush(); assert.equal(a.plays, 1) })
await check('Stop before seeked prevents any resume', () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); a.stopped = true; a.pause(); a.emit('seeked'); r.check(); assert.equal(a.plays, 0) })
await check('a play resolving after Stop is immediately paused', async () => { const a = new AudioProbe(), wait = deferred(); a.result = wait.promise; const r = createLoopRecovery(a); r.arm(); a.pause(); a.stopped = true; a.paused = false; wait.resolve(); await flush(); assert.equal(a.paused, true) })
await check('dispose during pending resume also prevents late playback', async () => { const a = new AudioProbe(), wait = deferred(); a.result = wait.promise; const r = createLoopRecovery(a); r.arm(); a.pause(); r.dispose(); a.paused = false; wait.resolve(); await flush(); assert.equal(a.paused, true) })
await check('dispose removes recovery event handlers', () => { const a = new AudioProbe(); const r = createLoopRecovery(a); r.arm(); r.dispose(); a.pause(); a.emit('seeked'); assert.equal(a.plays, 0) })
await check('resume rejection cleans up once without a retry loop', async () => { const a = new AudioProbe(); a.result = Promise.reject(new Error('blocked')); let errors = 0; const r = createLoopRecovery(a, { onError: () => errors++ }); r.arm(); a.pause(); await flush(); r.check(); a.emit('seeked'); assert.equal(errors, 1); assert.equal(a.plays, 1) })
await check('synchronous play failure is handled too', () => { const a = new AudioProbe(); a.play = () => { throw new Error('device') }; let errors = 0; const r = createLoopRecovery(a, { onError: () => errors++ }); r.arm(); a.pause(); assert.equal(errors, 1) })
await check('recovery does not alter current master/trim/fade volume', async () => { const a = new AudioProbe(); a.volume = 0.037; a._baseVolume = 0.2; const r = createLoopRecovery(a); r.arm(); a.pause(); await flush(); assert.equal(a.volume, 0.037); assert.equal(a._baseVolume, 0.2) })
console.log(`loopRecovery ${passed}/15 PASS`)
