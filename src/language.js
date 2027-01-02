import { createContext, useContext } from 'react'
import starterBoard from './data.json'
import turkish from './locales/tr.json'

export const languages = { en: 'English', tr: 'Türkçe' }
export const isLanguage = value => Object.hasOwn(languages, value)

export function translate(language, message, ...values) {
    const text = language === 'tr' && Object.hasOwn(turkish, message) ? turkish[message] : message
    let index = 0
    return text.replace(/\{(\d*)\}/g, (token, position) => {
        const value = values[position === '' ? index++ : Number(position)]
        return value === undefined ? token : String(value)
    })
}

export const LanguageContext = createContext(null)
export const useLanguage = () => useContext(LanguageContext)

const starterSounds = [...starterBoard.characters, ...starterBoard.environmentSounds]
    .flatMap(container => container.sounds)
const starterSoundNames = new Map(starterSounds.map(sound => [sound.id, sound.name]))
const standardSoundTypes = new Set([...starterSounds.map(sound => sound.type), 'Sound', 'Divine', 'Weapon'])

export function soundDisplayName(sound, t) {
    const name = sound?.name
    // Localize the original label without changing board data or covering up a rename.
    return name && starterSoundNames.get(sound.id) === name ? t(name) : name
}

export function soundDisplayType(type, t) {
    return standardSoundTypes.has(type) ? t(type) : type
}

export function soundTargetLabel(entry, t) {
    if (!entry || entry.macro) return entry?.label
    const name = entry.sound?.name
    if (!name || !entry.label?.endsWith(name)) return entry.label
    return entry.label.slice(0, -name.length) + soundDisplayName(entry.sound, t)
}
