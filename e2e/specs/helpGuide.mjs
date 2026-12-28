import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const helpGuide = {
    title: 'SUITE HG: OFFLINE ILLUSTRATED HELP',
    async run(ctx) {
        const { evalJs, sleep } = ctx
        const log = (cat, label, value, details = '') => ctx.log(cat, label, value ? 'PASS' : 'FAIL', details)
        await ctx.closeDrawer()
        log('HELP', 'HG7: help button has matching hover highlight', await evalJs(`document.querySelector('button[title="Help"]')?.classList.contains('hover:bg-dark-600')`))
        // Priming exposes Undo and Clear alongside Stop/Settings/Help. Even on
        // the narrow mobile header, the question mark must stay reachable.
        await evalJs(`document.querySelector('[data-sound-card]')?.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))`); await sleep(100)
        const reachable = await evalJs(`(() => {const r=document.querySelector('button[title="Help"]')?.getBoundingClientRect();return !!r&&r.left>=0&&r.right<=innerWidth})()`)
        await evalJs(`document.querySelector('button[title="Help"]')?.click()`); await sleep(200)
        log('HELP', 'HG1: top-right question mark opens modal guide', reachable && await evalJs(`document.querySelector('button[title="Help"]')?.textContent==='?' && !!document.querySelector('[data-help-guide]')?.open`))
        log('HELP', 'HG2: guide contains readable instructions and illustration', await evalJs(`document.querySelector('[data-help-article] ol li')?.textContent.length>20 && !!document.querySelector('[data-help-article] svg[role="img"] title')`))
        const topics = await evalJs(`(() => {const select=document.querySelector('select[aria-label="Help topic"]');return [...(select?.options||[])].map(option=>({id:option.value,name:option.textContent}))})()`)
        for (const topic of topics) {
            await evalJs(`(() => {const s=document.querySelector('select[aria-label="Help topic"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,${JSON.stringify(topic.id)});s.dispatchEvent(new Event('change',{bubbles:true}))})()`)
            await sleep(70)
        }
        log('HELP', 'HG3: all nine advanced topics are navigable', topics.length === 9 && await evalJs(`document.querySelector('[data-help-article]')?.dataset.helpArticle==='profiles'`))
        log('HELP', 'HG4: article and illustration fit the viewport', await evalJs(`(() => {const d=document.querySelector('[data-help-guide]'),a=document.querySelector('[data-help-article]');return !!d&&a.scrollWidth<=a.clientWidth+1&&d.scrollWidth<=d.clientWidth+1})()`))
        const screenshot = await ctx.cdp('Page.captureScreenshot', { format: 'png' })
        const folder = fileURLToPath(new URL('../../logs/keep/bundles-help-review/', import.meta.url))
        mkdirSync(folder, { recursive: true })
        const imageData = screenshot.result?.data || screenshot.data
        if (imageData) writeFileSync(`${folder}/help-${ctx.label.replace(/[^a-z0-9-]/gi, '_')}.png`, Buffer.from(imageData, 'base64'))
        else console.warn('Diagnostic screenshot unavailable; use the Android screencap fallback.', screenshot.error)
        await evalJs(`document.querySelector('[data-help-guide] button[aria-label="Close help"]')?.click()`); await sleep(150)
        log('HELP', 'HG5: close dismisses guide without changing board', await evalJs(`!document.querySelector('[data-help-guide]') && !!document.querySelector('[data-sound-card]')`))
        await evalJs(`document.querySelector('button[title="Help"]')?.click()`); await sleep(120)
        await ctx.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await ctx.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(150)
        log('HELP', 'HG6: Escape closes guide and restores focus', await evalJs(`!document.querySelector('[data-help-guide]') && document.activeElement?.title==='Help'`))
    },
}
