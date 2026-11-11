import { useEffect, useRef, useState } from 'react'
import { createMacroScheduler } from './macroScheduler.js'
import { resolveMacroSound } from './macros.js'

export default function useMacroRuns({ sounds, canRun, play, stop, stopAll }) {
    const [running, setRunning] = useState([])
    const [error, setError] = useState('')
    const runtime = useRef(null)
    runtime.current = { sounds, canRun, play, stop, stopAll }
    const scheduler = useRef(null)

    if (!scheduler.current) {
        scheduler.current = createMacroScheduler((step, run) => {
            const current = runtime.current
            if (!current.canRun()) throw new Error('The board changed during the run.')
            if (step.action === 'stopAll') {
                scheduler.current.cancelAll(run.macroId)
                current.stopAll()
                return
            }
            const entry = resolveMacroSound(step, current.sounds)
            if (!entry) throw new Error('A sound is missing or ambiguous. Repair the macro in Settings.')
            if (step.action === 'stop') return current.stop(entry.sound.id)
            return current.play(entry.sound, run.current)
        }, {
            changed: setRunning,
            failed: (err, macro) => setError(`${macro.name}: ${err.message || String(err)}`),
        })
    }

    useEffect(() => {
        const instance = scheduler.current
        return () => instance.cancelAll()
    }, [])

    function run(macro) {
        if (!runtime.current.canRun()) {
            setError('Finish editing before running a macro.')
            return
        }
        if (macro.steps.some(step => step.action !== 'stopAll' && !resolveMacroSound(step, runtime.current.sounds))) {
            setError(`${macro.name}: repair missing sounds in Settings before running.`)
            return
        }
        setError('')
        scheduler.current.start(macro)
    }

    return { running, error, run, cancel: scheduler.current.cancel, cancelAll: scheduler.current.cancelAll }
}
