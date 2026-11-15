import { awaitBoard } from '../lib/page.mjs'

export const macros = {
    title: 'SUITE MC: TIMED MACROS AND CONTROLS FILES',
    async run(ctx) {
        const { evalJs, sleep, reload, isTauri, cdpInput, driver } = ctx
        const log = (category, label, passed, details) => ctx.log(category, label, passed ? 'PASS' : 'FAIL', details)
        const click = async selector => {
            await evalJs(`document.querySelector(${JSON.stringify(selector)})?.click()`)
            await sleep(100)
        }
        const tab = label => evalJs(`window.__settingsTab(${JSON.stringify(label)})`)
        const tap = async selector => {
            const point = await evalJs(`(() => {
                const node = document.querySelector(${JSON.stringify(selector)})
                if (!node) return null
                node.scrollIntoView({ block: 'center' })
                const box = node.getBoundingClientRect()
                return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            })()`)
            if (point) await driver.trustedTap(point.x, point.y)
        }
        const set = (selector, value) => evalJs(`(() => {
            const node = document.querySelector(${JSON.stringify(selector)})
            if (!node) return false
            Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, ${JSON.stringify(value)})
            node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
            return true
        })()`)
        const read = key => evalJs(`JSON.parse(localStorage.getItem(window.__pk(${JSON.stringify(key)})) || 'null')`)
        const spy = () => evalJs(`(() => {
            window.__mcAudio = []
            const play = HTMLMediaElement.prototype.play
            HTMLMediaElement.prototype.play = function(...args) {
                if (this._soundId?.startsWith('mc_')) window.__mcAudio.push(this)
                return play.apply(this, args)
            }
        })()`)
        const count = id => evalJs(`window.__mcAudio.filter(audio => audio._soundId === ${JSON.stringify(id)}).length`)
        await evalJs(`window.__pseed({
            ttrpg_characters:[{id:'mc_board',name:'Macro Board',sounds:[
                {id:'mc_a',syncId:'mc_stable_a',name:'Long sound',volume:0.05,files:[{name:'Tavern_Music.mp3'}]},
                {id:'mc_b',syncId:'mc_stable_b',name:'Delayed sound',files:[{name:'Longbow_4.mp3'}]}
            ]}],ttrpg_environment:[],ttrpg_groups:[],ttrpg_data_version:'3',
            ttrpg_hotkeys:{version:3,bindings:[]},ttrpg_macros:{version:1,macros:[]}
        })`)
        await reload()
        await awaitBoard(ctx, { min: 2 })
        await spy()
        await ctx.closeDrawer()
        await click('button[title="Settings"]')
        const backgroundTabs = await evalJs(`(async () => {
            const upload = document.querySelector('#background-image-upload')
            const panel = upload?.closest('[role=tabpanel]')
            const before = panel?.hidden
            await window.__settingsTab('Background Image')
            const image = panel?.hidden === false
            await window.__settingsTab('Color Theme')
            const custom = !!document.querySelector('[aria-label="Add custom color theme"]')?.offsetWidth
            return before && image && custom && panel.hidden
        })()`)
        log('MACRO', 'MC11: background tabs show the image upload and custom color in their own panels', backgroundTabs)
        await tab('Macros')
        await click('[data-macro-add]')
        await evalJs(`window.__clickText('Choose Icon')`)
        await sleep(100)
        const icon = await evalJs(`(() => {
            const option = document.querySelector('[data-macro-settings] button[aria-label^="Icon "]')
            option?.click()
            return option?.title
        })()`)
        await set('[data-macro-name]', 'Timed cues')
        await click('fieldset:nth-of-type(1) [data-macro-sound]')
        await click('[data-macro-sound-option="mc_a"]')
        await click('[data-macro-add-step]')
        await click('fieldset:nth-of-type(2) [data-macro-sound]')
        await click('[data-macro-sound-option="mc_b"]')
        await set('fieldset:nth-of-type(2) [data-macro-delay]', '1.5')
        await click('[data-macro-save]')
        const saved = (await read('ttrpg_macros'))?.macros?.[0]
        log('MACRO', 'MC1: settings save a two-step macro with a delay in milliseconds', saved?.name === 'Timed cues' && saved.steps[1]?.soundId === 'mc_b' && saved.steps[1]?.delayMs === 1500)
        await tap('[data-macro-run]')
        await sleep(350)
        await tap('[data-macro-run]')
        await sleep(1700)
        const audioState = await evalJs('window.__mcAudio.map(audio => ({ id: audio._soundId, paused: audio.paused }))')
        log('MACRO', 'MC2: repeat keeps playing audio and reschedules the final step once',
            await count('mc_a') === 2 && await count('mc_b') === 1 && audioState?.[0]?.paused === false,
            JSON.stringify(audioState))
        await evalJs(`(() => {
            const actions = document.querySelector('[data-macro-row] button[aria-expanded]')
            if (actions?.offsetWidth) actions.click()
        })()`)
        await sleep(100)
        await evalJs(`window.__clickText('Assign hotkey')`)
        await sleep(100)
        const preselected = await evalJs(`document.querySelector('[data-hotkey-macro]')?.getAttribute('aria-pressed') === 'true'`)
        const pickerGrouped = await evalJs(`(() => {
            const sound = document.querySelector('[data-hotkey-target="mc_a"]')
            return !!sound?.querySelector('svg') && sound.parentElement.parentElement.querySelector('h4')?.textContent === 'Macro Board'
        })()`)
        log('MACRO', 'MC10: assigning from Macros opens Hotkeys with the macro preselected and sounds grouped',
            preselected && pickerGrouped && !!icon && saved?.icon === icon)
        await click('[data-hotkey-record]')
        await cdpInput('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyM', key: 'm', windowsVirtualKeyCode: 77 })
        await cdpInput('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyM', key: 'm', windowsVirtualKeyCode: 77 })
        await click('[data-hotkey-macro]')
        await click('[data-hotkey-save]')
        log('MACRO', 'MC3: a macro can be selected as a distinct shortcut target', !!saved && (await read('ttrpg_hotkeys'))?.bindings?.[0]?.target?.macroId === saved.id)
        await evalJs(`window.__clickText('Close Settings')`)
        await reload()
        await awaitBoard(ctx, { min: 2 })
        await spy()
        await evalJs('document.activeElement?.blur()')
        await cdpInput('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyM', key: 'm', windowsVirtualKeyCode: 77 })
        await cdpInput('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyM', key: 'm', windowsVirtualKeyCode: 77 })
        await sleep(300)
        const started = await count('mc_a')
        await evalJs(`[...document.querySelectorAll('button[title="Stop All Sounds"]')].find(node => node.offsetWidth)?.click()`)
        await sleep(1550)
        log('MACRO', 'MC4: persisted shortcut starts its macro and Stop All cancels the delayed cue', started === 1 && await count('mc_b') === 0)

        await click('button[title="Settings"]')
        await tab('Hotkey Profiles')
        log('MACRO', 'MC5: controls export and import are available in settings', await evalJs(`[...document.querySelectorAll('[data-controls-file] button')].some(node => node.offsetWidth && node.textContent === 'Import controls')`))
        if (!isTauri) {
            const before = await read('ttrpg_hotkeys')
            const exported = await evalJs(`(async () => {
                const original = HTMLAnchorElement.prototype.click
                let url
                HTMLAnchorElement.prototype.click = function() {
                    if (this.download.endsWith('.spellkeys')) url = this.href
                    else original.call(this)
                }
                try { window.__clickText('Export controls') }
                finally { HTMLAnchorElement.prototype.click = original }
                return url ? (await fetch(url)).json() : null
            })()`)
            log('MACRO', 'MC9: browser export contains bindings, macros and references without board content',
                exported?.format === 'spellcaster-controls' && exported?.macros?.macros?.[0]?.id === saved?.id && exported?.macros?.macros?.[0]?.icon === icon &&
                exported?.hotkeys?.bindings?.[0]?.target?.macroId === saved?.id &&
                Object.keys(exported).sort().join(',') === 'format,hotkeys,macros,references,version')
            await evalJs(`(() => {
                const data = {format:'spellcaster-controls',version:1,
                    hotkeys:{version:3,bindings:[{id:'mc_incoming_key',code:'KeyN',modifiers:0,label:'N',displayName:'Imported cue',target:{macroId:'mc_incoming'}}]},
                    macros:{version:1,macros:[{id:'mc_incoming',name:'Imported cue',icon:'Music',steps:[{action:'stopAll',delayMs:0}]}]},references:[]}
                const transfer = new DataTransfer()
                transfer.items.add(new File([JSON.stringify(data)], 'test.spellkeys'))
                const input = document.querySelector('[data-controls-input]')
                input.files = transfer.files
                input.dispatchEvent(new Event('change', { bubbles:true }))
            })()`)
            await sleep(250)
            await evalJs(`window.__clickText('Preview merge')`)
            await sleep(100)
            log('MACRO', 'MC6: merge preview preserves stored controls until confirmed',
                !!before?.bindings?.length && (await read('ttrpg_hotkeys'))?.bindings?.length === before.bindings.length)
            await evalJs(`(() => {
                const original = Storage.prototype.setItem
                const key = window.__pk('ttrpg_macros')
                window.__mcRestoreSet = () => { Storage.prototype.setItem = original }
                let failed = false
                Storage.prototype.setItem = function(k, value) {
                    if (k === key && !failed) {
                        failed = true
                        throw new DOMException('Injected controls write failure', 'QuotaExceededError')
                    }
                    return original.call(this, k, value)
                }
            })()`)
            try { await click('[data-controls-apply]') }
            finally { await evalJs('window.__mcRestoreSet?.()') }
            log('MACRO', 'MC8: a failed second control write restores both previous values',
                JSON.stringify(await read('ttrpg_hotkeys')) === JSON.stringify(before) &&
                (await read('ttrpg_macros'))?.macros?.[0]?.id === saved?.id &&
                await evalJs('!!document.querySelector("[data-controls-file] [role=alert]")'))
            await click('[data-controls-apply]')
            log('MACRO', 'MC7: confirmed merge updates both control keys without touching sounds',
                (await read('ttrpg_hotkeys'))?.bindings?.map(row => row.code).join(',') === 'KeyM,KeyN' &&
                (await read('ttrpg_macros'))?.macros?.map(row => row.id).join(',') === `${saved?.id},mc_incoming` &&
                (await read('ttrpg_characters'))?.[0]?.sounds?.length === 2)
        }
        await evalJs(`window.__clickText('Close Settings'); window.__pseed({ttrpg_hotkeys:{version:3,bindings:[]},ttrpg_macros:{version:1,macros:[]}})`)
        await reload()
    },
}
