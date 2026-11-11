// Only in-flight file reads need cancellation. Playing audio is managed by the
// board's existing stop and cleanup functions.
export function createPlaybackRequests() {
    const pending = new Map()
    return {
        begin(soundId, groupId) {
            const token = Symbol()
            pending.set(token, { soundId, groupId })
            return {
                current: () => pending.has(token),
                finish: () => pending.delete(token),
            }
        },
        stopSound(soundId) {
            for (const [token, request] of pending) {
                if (request.soundId === soundId) pending.delete(token)
            }
        },
        stopGroup(groupId) {
            for (const [token, request] of pending) {
                if (request.groupId === groupId) pending.delete(token)
            }
        },
        stopAll: () => pending.clear(),
    }
}
