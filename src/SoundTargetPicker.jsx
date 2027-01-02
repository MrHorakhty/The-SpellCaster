import { soundDisplayName, soundTargetLabel, useLanguage } from './language.js'
import { ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'

export const targetKey = target => target.macroId ? `macro:${target.macroId}` : `sound:${target.soundId}`

export default function SoundTargetPicker({ targets, value, values, onSelect, disabled, renderIcon, targetIcon, hotkeys = false }) {
    const { language, t } = useLanguage()
    const [query, setQuery] = useState('')
    const [collapsedGroups, setCollapsedGroups] = useState({})
    const search = query.trim().toLocaleLowerCase(language)
    const originalSearch = query.trim().toLocaleLowerCase('en')
    const matchingTargets = targets.filter(entry => soundTargetLabel(entry, t).toLocaleLowerCase(language).includes(search) ||
        entry.label.toLocaleLowerCase('en').includes(originalSearch))
    const groups = new Map()
    for (const entry of matchingTargets) {
        const { container, target } = entry
        const groupKey = entry.macro ? 'macros' : container.groupId ? `group:${container.groupId}` : JSON.stringify([target.containerType, target.containerId])
        if (!groups.has(groupKey)) {
            groups.set(groupKey, {
                label: entry.macro ? t('Macros') : container.groupName || container.label,
                icon: container?.groupIcon || (container?.groupName ? undefined : container?.icon),
                sections: new Map(),
            })
        }
        const sections = groups.get(groupKey).sections
        const nested = !!container?.groupName
        const sectionKey = nested ? JSON.stringify([target.containerType, target.containerId]) : ''
        if (!sections.has(sectionKey)) sections.set(sectionKey, { label: nested ? container.label : '', icon: container?.icon, entries: [] })
        sections.get(sectionKey).entries.push(entry)
    }
    const targetCounts = new Map()
    for (const entry of targets) {
        const key = targetKey(entry.target)
        targetCounts.set(key, (targetCounts.get(key) || 0) + 1)
    }

    return <div className="space-y-2" data-hotkey-picker={hotkeys ? true : undefined}>
        <label className="block text-sm">{hotkeys ? t("Find a sound or macro") : t("Find a sound")}
            <span className="relative mt-1 block">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-slate-400" />
                <input type="search" data-hotkey-search={hotkeys ? true : undefined} className="block min-h-10 w-full rounded-lg border border-slate-500 bg-dark-900 py-2 pl-9 pr-2" placeholder={t("Search name or location…")} value={query} disabled={disabled} onChange={event => setQuery(event.target.value)} />
            </span>
        </label>
        <p className="text-xs text-slate-400" role="status">{matchingTargets.length} {t("targets found.")}</p>
        <div className="max-h-56 overflow-y-auto space-y-1 rounded-lg border border-dark-700 p-1" aria-label={t("Matching sounds and macros")}>
            {[...groups].map(([groupKey, group]) => <div key={groupKey} className="space-y-1">
                <h4><button type="button" className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium hover:bg-dark-700"
                    aria-expanded={!!search || !collapsedGroups[groupKey]} disabled={!!search}
                    onClick={() => setCollapsedGroups(current => ({ ...current, [groupKey]: !current[groupKey] }))}>
                    <ChevronRight size={14} aria-hidden="true" className={search || !collapsedGroups[groupKey] ? 'rotate-90' : ''} />
                    {renderIcon(group.icon)}{group.label}
                </button></h4>
                {(search || !collapsedGroups[groupKey]) && [...group.sections].map(([sectionKey, section]) => <div key={sectionKey} className="space-y-1 pl-2">
                    {section.label && <h5 className="flex items-center gap-2 px-2 py-1 text-xs text-slate-300">{renderIcon(section.icon)}{section.label}</h5>}
                    {section.entries.map((entry, index) => {
                        const key = targetKey(entry.target)
                        const selected = values ? values.includes(key) : value === key
                        const ambiguous = targetCounts.get(key) !== 1
                        return <button key={index} type="button" data-hotkey-target={hotkeys ? entry.target.soundId : undefined} data-hotkey-macro={hotkeys ? entry.target.macroId : undefined}
                            data-macro-sound-option={hotkeys ? undefined : entry.target.soundId}
                            disabled={disabled || ambiguous} aria-pressed={selected}
                            className={`block w-full text-left p-2 rounded-lg disabled:opacity-40 ${selected ? 'bg-lime-900 ring-1 ring-lime-500' : 'bg-dark-800 hover:bg-dark-700'}`}
                            onClick={() => onSelect(entry)}>
                            <span className="flex items-center gap-2 text-sm break-words">{targetIcon(entry)}{(entry.macro ? entry.sound.name : soundDisplayName(entry.sound, t)) || t("Unnamed sound")}{selected ? ' ✓' : ''}</span>
                            {ambiguous && <span className="block text-xs text-slate-400">{t("Duplicate sound ID")}</span>}
                        </button>
                    })}
                </div>)}
            </div>)}
            {!matchingTargets.length && <p className="p-3 text-sm text-slate-400">{hotkeys ? t("No sounds or macros match.") : t("No sounds match.")} {t("Try another name or location.")}</p>}
        </div>
        <p className="text-xs text-slate-300" data-hotkey-selection={hotkeys ? true : undefined}>{t("Selected:")} {values ? t("{} sounds", values.length) : soundTargetLabel(targets.find(entry => targetKey(entry.target) === value), t) || (hotkeys ? t("Choose a sound or macro above") : t("Choose a sound above"))}</p>
    </div>
}
