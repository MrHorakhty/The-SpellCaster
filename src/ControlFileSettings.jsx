import { Download, Upload } from 'lucide-react'
import { SettingsInfo } from './SettingsTabs.jsx'
import { useRef, useState } from 'react'
import { CONTROL_EXTENSION, decodeControls, MAX_CONTROL_BYTES } from './controlFile.js'

const button = 'min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-dark-700 px-3 py-2 text-sm disabled:opacity-40'

export default function ControlFileSettings({ native, busy, onExport, onRead, onPreview, onApply }) {
    const input = useRef(null)
    const [file, setFile] = useState(null)
    const [preview, setPreview] = useState(null)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')

    async function load(selected) {
        setError('')
        setNotice('')
        setFile(null)
        setPreview(null)
        try {
            if (selected && selected.size > MAX_CONTROL_BYTES) throw new Error('Choose a controls file under 2 MB.')
            const bytes = await onRead(selected)
            if (bytes) setFile(decodeControls(bytes))
        } catch (error) {
            setError(error.message || String(error))
        }
    }

    function prepare() {
        setError('')
        setPreview(null)
        try { setPreview(onPreview(file)) }
        catch (error) { setError(error.message || String(error)) }
    }

    return <section className="space-y-3" data-controls-file>
        <h3 className="flex items-center gap-1 text-lg font-medium">Hotkey Profiles
            <SettingsInfo label="About hotkey profiles" lines={['Export hotkeys on their own. Full profile exports also include your hotkeys.']} />
        </h3>
        <p className="text-sm text-slate-400">A .spellkeys file carries hotkeys and macros. Sound references match by saved identity.</p>
        <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy} onClick={async () => {
                setError('')
                setNotice('')
                try { if (await onExport()) setNotice('Controls exported.') }
                catch (error) { setError(error.message || String(error)) }
            }}><Download size={16} aria-hidden="true" />Export controls</button>
            <button type="button" className={button} disabled={busy} onClick={() => native ? load() : input.current?.click()}><Upload size={16} aria-hidden="true" />Import controls</button>
            {!native && <input ref={input} type="file" accept={`.${CONTROL_EXTENSION}`} hidden data-controls-input onChange={event => {
                const selected = event.target.files?.[0]
                event.target.value = ''
                if (selected) load(selected)
            }} />}
        </div>
        {file && <div className="space-y-2 rounded-lg bg-dark-900 p-3">
            <p>{file.hotkeys.bindings.length} hotkeys and {file.macros.macros.length} macros in this file</p>
            <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={prepare}>Preview merge</button>
                <button type="button" className={button} onClick={() => { setFile(null); setPreview(null); setError('') }}>Cancel import</button>
            </div>
            {preview && <div className="space-y-2" data-controls-preview>
                <p>Merge keeps existing conflicting hotkeys.</p>
                <p>{preview.plan.hotkeys.bindings.length} hotkeys and {preview.plan.macros.macros.length} macros after import. {preview.plan.skipped} conflicting hotkeys skipped.</p>
                {preview.plan.unresolved > 0 && <p className="text-amber-300">{preview.plan.unresolved} references need repair before they can play.</p>}
                <button type="button" className={button} data-controls-apply onClick={() => {
                    try {
                        onApply(preview)
                        setFile(null)
                        setPreview(null)
                        setError('')
                        setNotice('Controls imported.')
                    } catch (error) { setError(error.message || String(error)) }
                }}>Confirm merge</button>
            </div>}
        </div>}
        {error && <p role="alert" className="text-sm text-amber-300">{error}</p>}
        {notice && <p role="status" className="text-sm text-lime-300">{notice}</p>}
    </section>
}
