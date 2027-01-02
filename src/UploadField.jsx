import { useId, useRef } from 'react'
import { useLanguage } from './language.js'

export default function UploadField({ label, accept, multiple, onChange, selection }) {
    const { t } = useLanguage()
    const id = useId()
    const input = useRef(null)
    return <div data-upload-field className="space-y-1">
        <span id={`${id}-label`} className="block text-sm font-medium">{label}</span>
        <input ref={input} type="file" accept={accept} multiple={multiple} onChange={onChange} hidden />
        <div className="flex items-center gap-3 rounded-lg border border-dark-600 bg-dark-700 px-2 py-1">
            <button type="button" id={`${id}-button`} aria-labelledby={`${id}-button ${id}-label`}
                aria-describedby={`${id}-selection`} onClick={() => input.current.click()}
                className="min-h-10 shrink-0 rounded-md bg-dark-600 px-2 text-sm text-slate-200 hover:bg-dark-500">
                {t(multiple ? 'Choose files' : 'Choose file')}
            </button>
            <span id={`${id}-selection`} className="min-w-0 break-words text-sm text-slate-300">
                {selection || t('No file chosen')}
            </span>
        </div>
    </div>
}
