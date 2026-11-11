import { useId, useState } from 'react'

export function SettingsTabs({ tabs, value, onChange, children, label, initial = tabs[0] }) {
    const id = useId()
    const [selected, setSelected] = useState(initial)
    const active = value ?? selected
    const select = tab => {
        if (value === undefined) setSelected(tab)
        onChange?.(tab)
    }

    return <section className="space-y-3">
        <div role="tablist" aria-label={label} className="flex gap-2">
            {tabs.map((tab, index) => <button key={tab} type="button" role="tab" data-settings-tab={tab}
                id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`}
                aria-selected={active === tab} tabIndex={active === tab ? 0 : -1}
                onClick={() => select(tab)}
                onKeyDown={event => {
                    const offsets = { ArrowLeft: -1, ArrowRight: 1 }
                    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
                        offsets[event.key] && (index + offsets[event.key] + tabs.length) % tabs.length
                    if (typeof next !== 'number') return
                    event.preventDefault()
                    select(tabs[next])
                    document.getElementById(`${id}-tab-${next}`)?.focus()
                }}
                className={`min-h-[44px] flex-1 rounded-lg px-2 py-2 text-sm font-medium ${active === tab ? 'bg-lime-600 text-white' : 'bg-dark-700 text-slate-300 hover:bg-dark-600'}`}>
                {tab}
            </button>)}
        </div>
        {children.map((child, index) => <div key={tabs[index]} role="tabpanel"
            id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} hidden={active !== tabs[index]}>
            {child}
        </div>)}
    </section>
}

export function SettingsInfo({ label, lines }) {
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
            {lines.map(line => <span key={line} className="mb-1 block last:mb-0">{line}</span>)}
        </span>
    </span>
}
