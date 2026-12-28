import { mintRecordId } from './profileRecords.js'

export const isSoundBundle = sound => sound?.kind === 'bundle'
export const isLinkedMember = sound => typeof sound?.linkSyncId === 'string' && !!sound.linkSyncId
export const liveBundleMembers = bundle => (Array.isArray(bundle?.sounds) ? bundle.sounds : []).filter(sound => sound && !sound.deletedAt)

export function soundIndex(containers) {
    const byId = new Map(), bySync = new Map()
    const add = sounds => {
        if (!Array.isArray(sounds)) return
        for (const sound of sounds || []) {
            if (!sound || sound.deletedAt) continue
            byId.set(sound.id, sound)
            if (sound.syncId) bySync.set(sound.syncId, sound)
            if (sound.bundleLinkKey) bySync.set(sound.bundleLinkKey, sound)
            if (isSoundBundle(sound)) add(sound.sounds)
        }
    }
    for (const container of containers) add(container.sounds)
    return { byId, bySync }
}

export function resolveBundleMember(member, index) {
    const sound = isLinkedMember(member) ? index.bySync.get(member.linkSyncId) : member
    return sound && !sound.deletedAt && !isSoundBundle(sound) && !isLinkedMember(sound) ? sound : null
}

export function independentMember(sound, mint = mintRecordId) {
    if (!sound || isSoundBundle(sound) || isLinkedMember(sound)) throw new Error('Choose an ordinary sound.')
    const result = globalThis.structuredClone(sound)
    for (const key of ['syncId', 'updatedAt', 'deletedAt', 'linkSyncId', 'bundleLinkKey', 'sounds']) delete result[key]
    result.id = mint()
    return result
}

export function linkedMember(sound, mint = mintRecordId) {
    if (!sound?.syncId || isSoundBundle(sound) || isLinkedMember(sound)) throw new Error('Choose a saved board sound.')
    return { id: mint(), name: sound.name, linkSyncId: sound.bundleLinkKey || sound.syncId }
}

// Copies own no sync identity from their source. Overwriting a linked target
// changes its settings, never its UI/sync identity or deletion metadata.
export function linkedSettings(source) {
    const result = { ...source }
    for (const key of ['id', 'syncId', 'updatedAt', 'deletedAt', 'linkSyncId', 'bundleLinkKey', 'sounds', 'kind']) delete result[key]
    return { ...result, file: source.file, files: source.files || [], icon: source.icon || '',
        iconDisplayName: source.iconDisplayName || '', loop: source.loop ?? false,
        randomPlay: source.randomPlay ?? false, volume: source.volume ?? 1,
        type: source.type || 'Sound', color: source.color || '#84cc16', brightness: source.brightness ?? 1,
        glowEnabled: source.glowEnabled ?? false, glowColor: source.glowColor || source.color || '#84cc16',
        glowProminence: source.glowProminence ?? 0.5 }
}

export function bundlePlayback(bundle, index) {
    const members = [], missing = []
    for (const member of liveBundleMembers(bundle)) {
        const sound = resolveBundleMember(member, index)
        if (sound) members.push({ sound, memberId: member.id })
        else missing.push(member.name || 'Missing linked sound')
    }
    return { members, missing }
}
