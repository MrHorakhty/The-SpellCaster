// Keep a run alive until both its timers and asynchronous actions settle.
export function createMacroScheduler(execute, {
    now = () => globalThis.performance.now(),
    schedule = setTimeout,
    unschedule = clearTimeout,
    changed = () => {},
    failed = () => {},
} = {}) {
    const runs = new Map()
    const publish = () => changed([...runs.keys()])

    function cancel(id) {
        const run = runs.get(id)
        if (!run) return
        runs.delete(id)
        if (run.timer !== undefined) unschedule(run.timer)
        publish()
    }

    function cancelAll(except) {
        for (const id of runs.keys()) if (id !== except) cancel(id)
    }

    function start(macro) {
        cancel(macro.id)
        const run = { index: 0, pending: 0, due: now() + (macro.steps[0]?.delayMs ?? 0) }
        const current = () => runs.get(macro.id) === run
        function finish() {
            if (current() && run.index === macro.steps.length && run.pending === 0) cancel(macro.id)
        }
        function fail(error) {
            if (!current()) return
            cancel(macro.id)
            failed(error, macro)
        }
        function advance() {
            run.timer = undefined
            while (current() && run.index < macro.steps.length) {
                const remaining = run.due - now()
                if (remaining > 0) {
                    run.timer = schedule(advance, remaining)
                    return
                }
                const step = macro.steps[run.index++]
                run.due += macro.steps[run.index]?.delayMs ?? 0
                try {
                    const action = execute(step, { current, macroId: macro.id })
                    if (action?.then) {
                        run.pending++
                        Promise.resolve(action).catch(fail).finally(() => {
                            run.pending--
                            finish()
                        })
                    }
                } catch (error) {
                    fail(error)
                    return
                }
            }
            finish()
        }
        runs.set(macro.id, run)
        publish()
        advance()
    }

    return { start, cancel, cancelAll }
}
