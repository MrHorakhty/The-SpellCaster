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
        log('HELP', 'HG2: help opens with actual board examples and an illustrative bundle', await evalJs(`(() => {
            const article = document.querySelector('[data-help-article="board-terms"]')
            const terms = [...(article?.querySelectorAll('dt') || [])]
            return terms.map(term => term.textContent).join(',') === 'Group,Character,Category,Sound Bundle'
                && terms.every(term => term.nextElementSibling?.matches('dd') && term.nextElementSibling.textContent.length > 20)
                && terms[2].nextElementSibling.textContent.endsWith('Categories sit inside a category group.')
                && terms[3].nextElementSibling.textContent === 'Bundles more than one sound together to be played at the same time, can be linked with the originals or as separate copies.'
                && article.querySelector('p')?.textContent === 'Split View shows characters and categories in separate panels, side by side on wider screens.'
                && article.querySelector('[data-help-example="Group"]')?.textContent === 'Characters and Environment'
                && article.querySelector('[data-help-example="Character"]')?.textContent === 'Bundle Mage in Characters'
                && article.querySelector('[data-help-example="Category"]')?.textContent === 'Weather in Environment'
                && article.querySelector('[data-help-example="Sound Bundle"]')?.textContent.startsWith('Example only')
        })()`))
        log('HELP', 'HG4: article and illustration fit the viewport', await evalJs(`(() => {const d=document.querySelector('[data-help-guide]'),a=document.querySelector('[data-help-article]');return !!d&&a.scrollWidth<=a.clientWidth+1&&d.scrollWidth<=d.clientWidth+1})()`))
        const screenshot = await ctx.cdp('Page.captureScreenshot', { format: 'png' })
        const folder = fileURLToPath(new URL('../../logs/keep/bundles-help-review/', import.meta.url))
        mkdirSync(folder, { recursive: true })
        const imageData = screenshot.result?.data || screenshot.data
        if (imageData) writeFileSync(`${folder}/help-${ctx.label.replace(/[^a-z0-9-]/gi, '_')}.png`, Buffer.from(imageData, 'base64'))
        else console.warn('Diagnostic screenshot unavailable; use the Android screencap fallback.', screenshot.error)
        const topics = await evalJs(`[...document.querySelectorAll('select[aria-label="Help topic"] option')].map(option => option.value)`)
        const unreachable = []
        for (const topic of topics) {
            await evalJs(`(() => {
                const id = ${JSON.stringify(topic)}
                const nav = document.querySelector('nav[aria-label="Help topics"]')
                const select = document.querySelector('select[aria-label="Help topic"]')
                if (nav?.getClientRects().length) {
                    const title = [...select.options].find(option => option.value === id)?.textContent
                    const button = [...nav.querySelectorAll('button')].find(button => button.textContent === title)
                    button?.click()
                } else {
                    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, id)
                    select.dispatchEvent(new Event('change', { bubbles: true }))
                }
            })()`)
            await sleep(70)
            const rendered = await evalJs(`(() => {
                const article = document.querySelector('[data-help-article]')
                return article?.dataset.helpArticle === ${JSON.stringify(topic)}
                    && (article.dataset.helpArticle === 'board-terms' || !!article.querySelector('svg[role="img"] title'))
                    && (article.querySelector('ol li, dl dd')?.textContent.length ?? 0) > 20
            })()`)
            if (!rendered) unreachable.push(topic)
        }
        log('HELP', 'HG3: all ten help topics are navigable', topics.length === 10 && !unreachable.length, unreachable.join(', '))
        await evalJs(`document.querySelector('[data-help-guide] button[aria-label="Close help"]')?.click()`); await sleep(150)
        log('HELP', 'HG5: close dismisses guide without changing board', await evalJs(`!document.querySelector('[data-help-guide]') && !!document.querySelector('[data-sound-card]')`))
        await evalJs(`document.querySelector('button[title="Help"]')?.click()`); await sleep(120)
        await ctx.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await ctx.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(150)
        log('HELP', 'HG6: Escape closes guide and restores focus', await evalJs(`!document.querySelector('[data-help-guide]') && document.activeElement?.title==='Help'`))
    },
}
