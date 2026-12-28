// Rewinding an HTMLAudioElement is asynchronous. A browser can report playing
// immediately after currentTime=0, then apply an already queued end/pause. Keep
// recovery armed until playback has advanced beyond that seek's first frame.
// Outside this window a pause is not ours to undo. Explicit Stop always wins.
export function createLoopRecovery(audio, { onError = () => {} } = {}) {
    let armed = false
    let pending = false
    let disposed = false

    const dispose = () => {
        if (disposed) return
        disposed = true
        armed = false
        audio.removeEventListener('seeked', check)
        audio.removeEventListener('pause', check)
    }
    const failed = error => {
        pending = false
        if (disposed || audio.stopped) return
        dispose()
        audio.pause()
        onError(error)
    }
    const check = () => {
        if (disposed || audio.stopped || !armed || audio.seeking || pending) return
        if (!audio.paused && !audio.ended) {
            // One watchdog interval of actual progress closes this seek's
            // recovery window; later unrelated pauses must stay paused.
            if (audio.currentTime >= 0.05) armed = false
            return
        }
        pending = true
        try {
            Promise.resolve(audio.play()).then(() => {
                pending = false
                // A pending play() can settle after Stop/profile unmount.
                if (disposed || audio.stopped) audio.pause()
            }, failed)
        } catch (error) { failed(error) }
    }
    audio.addEventListener('seeked', check)
    audio.addEventListener('pause', check)
    return {
        arm: () => { if (!disposed && !audio.stopped) armed = true },
        check,
        dispose,
    }
}
