import { useLanguage } from './language.js'
import { useId, useLayoutEffect, useRef, useState } from 'react'

export function SettingsTabs({ groups, value: active, onChange, children, label }) {
    const { t } = useLanguage()
    const id = useId()
    const panel = useRef(null)
    const [showList, setShowList] = useState(false)
    const group = groups.find(entry => entry.tabs.includes(active))
    const tabs = groups.flatMap(entry => entry.tabs)
    const tabId = tab => `${id}-tab-${tabs.indexOf(tab)}`
    const panelId = tab => `${id}-panel-${tabs.indexOf(tab)}`

    useLayoutEffect(() => {
        panel.current.scrollTop = 0
    }, [active])

    return <section className="relative flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[10rem_minmax(0,1fr)]">
        <button type="button" data-settings-navigation className="min-h-11 shrink-0 border-b border-dark-700 px-4 text-left text-sm text-slate-300 sm:hidden"
            aria-expanded={showList} onClick={() => setShowList(!showList)}>
            {showList ? label : t('‹ All settings / {}', t(group.label))}
        </button>
        <nav aria-label={label} className={`${showList ? 'grid drawer-slide motion-reduce:animate-none sm:animate-none' : 'hidden'} absolute bottom-0 left-0 top-11 z-20 w-44 min-h-0 content-start gap-1 overflow-y-auto border-r border-dark-700 bg-dark-800 p-2 shadow-lg sm:static sm:grid sm:w-auto sm:shadow-none sm:border-r sm:border-dark-700 sm:p-3`}>
            {groups.map(entry => <button key={entry.label} type="button" data-settings-group={entry.label}
                aria-current={entry === group ? 'true' : undefined}
                onClick={() => { if (entry !== group) onChange(entry.tabs[0]) }}
                className={`min-h-10 rounded-md border-l-2 px-3 text-left text-sm font-medium ${entry === group ? 'border-lime-400 bg-dark-700 text-lime-300' : 'border-transparent text-slate-300 hover:bg-dark-700'}`}>
                {t(entry.label)}
            </button>)}
        </nav>
        {showList && <button type="button" aria-label={t("Close settings sidebar")} onClick={() => setShowList(false)}
            className="absolute inset-x-0 bottom-0 top-11 z-10 bg-black/40 sm:hidden" />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {group.tabs.length > 1 && <div role="tablist" aria-label={t(group.label)}
                className="flex shrink-0 gap-1 overflow-x-auto border-b border-dark-700 px-3 sm:px-5">
                {group.tabs.map((tab, index) => <button key={tab} type="button" role="tab" data-settings-tab={tab}
                    id={tabId(tab)} aria-controls={panelId(tab)} aria-selected={tab === active} tabIndex={tab === active ? 0 : -1}
                    onClick={() => onChange(tab)} onKeyDown={event => {
                        const { tabs: siblings } = group
                        const offsets = { ArrowLeft: -1, ArrowRight: 1 }
                        const next = event.key === 'Home' ? 0 : event.key === 'End' ? siblings.length - 1 :
                            offsets[event.key] && (index + offsets[event.key] + siblings.length) % siblings.length
                        if (typeof next !== 'number') return
                        event.preventDefault()
                        onChange(siblings[next])
                        window.requestAnimationFrame(() => document.getElementById(tabId(siblings[next]))?.focus())
                    }}
                    className={`min-h-11 shrink-0 whitespace-nowrap border-b-2 px-2 text-sm sm:px-3 ${tab === active ? 'border-lime-400 text-lime-300' : 'border-transparent text-slate-300 hover:bg-dark-700'}`}>
                    {t(tab)}
                </button>)}
            </div>}
            <div ref={panel} className="min-h-0 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
                {children.map((child, index) => <div key={tabs[index]} role="tabpanel" tabIndex={-1}
                    id={panelId(tabs[index])} aria-label={t(tabs[index])} hidden={active !== tabs[index]}>
                    {child}
                </div>)}
            </div>
        </div>
    </section>
}

export function SettingsInfo({ label, lines }) {
    const { t } = useLanguage()
    const id = useId()
    const [open, setOpen] = useState(false)

    return <span className="group relative inline-flex items-center" onBlur={() => setOpen(false)}>
        <button type="button" aria-label={label} aria-describedby={id}
            className="flex h-6 w-6 items-center justify-center text-sm text-slate-300 hover:text-white"
            onClick={() => setOpen(current => !current)} onKeyDown={event => {
                if (event.key === 'Escape' && open) {
                    event.stopPropagation()
                    setOpen(false)
                }
            }}>
            <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-full border border-current">!</span>
        </button>
        <span id={id} role="tooltip" className={`${open ? 'block' : 'hidden group-hover:block group-has-[:focus-visible]:block'} absolute left-0 top-full z-20 w-48 rounded-lg bg-dark-900 p-3 text-xs font-normal text-slate-200 shadow-lg`}>
            {lines.map(line => <span key={line} className="mb-1 block last:mb-0">{t(line)}</span>)}
        </span>
    </span>
}

export function SettingsDialog({ title, onClose, children }) {
    const { t } = useLanguage()
    const ref = useRef(null)
    const id = useId()
    useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
    }, [])
    return <dialog ref={ref} aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose() }}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-xl border border-dark-600 bg-dark-800 p-4 text-slate-100 backdrop:bg-black/60">
        <div className="mb-3 flex items-center justify-between gap-2">
            <h3 id={id} className="font-semibold">{title}</h3>
            <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-dark-700">{t("Cancel")}</button>
        </div>
        {children}
    </dialog>
}
