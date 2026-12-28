import { awaitBoard } from '../lib/page.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const soundBundles = {
    title: 'SUITE SB: PLAYABLE SOUND BUNDLES AND LINK CONFIRMATION',
    async run(ctx) {
        const { evalJs, sleep, driver, reload } = ctx
        const log = (cat, label, passed, details = '') => ctx.log(cat, label, passed ? 'PASS' : 'FAIL', details)
        const click = async selector => { await evalJs(`document.querySelector(${JSON.stringify(selector)})?.click()`); await sleep(120) }
        const button = async (label, within = '[data-bundle-editor]') => {
            await evalJs(`(() => {const root=document.querySelector(${JSON.stringify(within)});[...(root?.querySelectorAll('button')||[])].find(b=>b.textContent.trim()===${JSON.stringify(label)})?.click()})()`)
            await sleep(160)
        }
        const set = async (selector, value) => {
            await evalJs(`(() => {const e=document.querySelector(${JSON.stringify(selector)});if(!e)return;Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`)
            await sleep(100)
        }
        const read = () => evalJs(`window.__liveBoard(JSON.parse(localStorage.getItem(window.__pk('ttrpg_characters'))||'[]'))[0]?.sounds||[]`)
        const save = async () => { await evalJs(`document.querySelector('[data-bundle-editor]')?.requestSubmit()`); await sleep(300) }
        const open = async id => { await click(`[data-sound-layout="${id}"] button[title="Edit Sound Bundle"]`) }
        await evalJs(`window.__pseed({ttrpg_characters:[{id:'sb_c',name:'Bundle Mage',sounds:[
            {id:'sb_a',syncId:'sb_original_a',name:'Rain',volume:0.4,loop:true,files:[{name:'Tavern_Music.mp3'}]},
            {id:'sb_b',syncId:'sb_original_b',name:'Wind',volume:0.2,loop:true,files:[{name:'Tavern_Music.mp3'}]}
        ]}],ttrpg_environment:[{category:'Weather',sounds:[]}],ttrpg_groups:[],ttrpg_data_version:'3',ttrpg_hotkeys:{version:3,bindings:[]},ttrpg_macros:{version:1,macros:[]}})`)
        await reload(); await awaitBoard(ctx, { min: 2 }); await ctx.closeDrawer(); await driver.enterEditMode()
        await click('[data-add-bundle]')
        log('SOUNDBUNDLE', 'SB1: bundle editor opens from the board', await evalJs(`!!document.querySelector('[data-bundle-editor]')?.closest('dialog')?.open`))
        await set('[data-bundle-name]', 'Storm')
        await click('[aria-label="Enable bundle glow"]')
        await set('[aria-label="Bundle glow color"]', '#123456')
        await set('[aria-label="Bundle glow prominence"]', 0.7)
        log('SOUNDBUNDLE', 'SB25: bundle icon and glow controls are inline without sound settings', await evalJs(`!!document.querySelector('[data-bundle-appearance] input[type="file"]') && !!document.querySelector('[aria-label="Bundle glow color"]') && !document.querySelector('[data-sound-modal-close]') && ![...document.querySelectorAll('button')].some(b=>b.textContent==='Edit icon and appearance')`))
        await click('[data-macro-sound-option="sb_a"]')
        await click('[data-macro-sound-option="sb_b"]')
        log('SOUNDBUNDLE', 'SB26: bundle picker keeps multiple sounds selected', await evalJs(`document.querySelectorAll('[data-bundle-editor] [data-macro-sound-option][aria-pressed="true"]').length===2`))
        await click('[data-bundle-add-sounds] summary')
        const collapsed=await evalJs(`!document.querySelector('[data-bundle-add-sounds]').open && document.querySelector('[data-bundle-add-sounds] input[type="search"]').checkVisibility()===false`)
        await click('[data-bundle-add-sounds] summary')
        log('SOUNDBUNDLE', 'SB30: whole add-sounds panel collapses and preserves selection', collapsed && await evalJs(`document.querySelector('[data-bundle-add-sounds]').open && document.querySelectorAll('[data-bundle-add-sounds] [aria-pressed="true"][data-macro-sound-option]').length===2`))
        await button('Add to bundle')
        log('SOUNDBUNDLE', 'SB27: one add inserts every selected sound', await evalJs(`document.querySelectorAll('[data-bundle-member]').length===2 && document.querySelectorAll('[data-bundle-editor] [data-macro-sound-option][aria-pressed="true"]').length===0`))
        await button('Remove', '[data-bundle-member]:first-child')
        await button('Remove', '[data-bundle-member]:first-child')
        await set('[data-bundle-volume]', 0.5)
        await evalJs(`(async()=>{const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;canvas.getContext('2d').fillRect(4,4,24,24);const blob=await new Promise(r=>canvas.toBlob(r));const dt=new DataTransfer();dt.items.add(new File([blob],'bundle-icon.png',{type:'image/png'}));const input=document.querySelector('[data-bundle-appearance] input[type="file"]');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`)
        await sleep(350)
        await click('[data-icon-mode="original"]')
        for(let i=0;i<30;i++){if(await evalJs(`!!document.querySelector('[data-icon-confirm]')&&!document.querySelector('[data-icon-confirm]').disabled`))break;await sleep(100)}
        await click('[data-icon-confirm]')
        await sleep(250)
        log('SOUNDBUNDLE', 'SB28: inline icon upload returns to bundle without sound editor', await evalJs(`!!document.querySelector('img[alt="Bundle icon"]')&&!document.querySelector('[data-icon-prep]')&&!document.querySelector('[data-sound-modal-close]')`))
        await click('[data-macro-sound-option="sb_a"]'); await button('Add to bundle')
        await click('[data-macro-sound-option="sb_b"]'); await set('select[aria-label="How to add sound"]', 'copy'); await button('Add to bundle')
        log('SOUNDBUNDLE', 'SB2: creation offers linked and independent members', await evalJs(`document.querySelectorAll('[data-bundle-member]').length===2 && document.querySelector('[data-bundle-editor]').textContent.includes('Independent copy')`))
        await save()
        let board = await read(), bundle = board.find(sound => sound.kind === 'bundle')
        log('SOUNDBUNDLE', 'SB3: originals remain and bundle members persist', board.length === 3 && bundle?.sounds?.length === 2)
        log('SOUNDBUNDLE', 'SB4: member modes and bundle volume persist', !!bundle?.sounds?.[0]?.linkSyncId && !bundle?.sounds?.[1]?.linkSyncId && bundle?.volume === 0.5 && bundle.glowEnabled && bundle.glowColor === '#123456' && bundle.glowProminence === 0.7)
        if (!bundle) return
        const id = bundle.id, copied = bundle.sounds[1].id
        await reload(); await awaitBoard(ctx, { min: 3 }); await ctx.closeDrawer()
        let decoded=false
        for(let i=0;i<40;i++){
            decoded=await evalJs(`(()=>{const img=document.querySelector('[data-sound-id="${id}"] img');return !!img&&img.complete&&img.naturalWidth>0&&!img.src.includes('/assets/icon_')})()`)
            if(decoded)break
            await sleep(100)
        }
        log('SOUNDBUNDLE', 'SB29: uploaded bundle icon decodes on board after reload', decoded)
        await driver.enterEditMode()
        await open(id)
        await sleep(350)
        const beforePreview = await evalJs(`document.querySelector('[data-bundle-icon-preview] img')?.src`)
        await set('[aria-label="Bundle icon tint"]', '#ff0000')
        await set('[aria-label="Bundle icon brightness"]', 0.5)
        await sleep(500)
        log('SOUNDBUNDLE', 'SB31: settings show saved icon at preview size and update tint live', await evalJs(`(()=>{const panel=document.querySelector('[data-bundle-icon-preview]');const img=panel?.querySelector('img');return !!img&&img.complete&&img.naturalWidth>0&&img.getBoundingClientRect().width>=60&&panel.textContent.includes('bundle-icon.png')&&img.src!==${JSON.stringify(beforePreview)}})()`))
        await button('Edit sound', `[data-bundle-member="${copied}"]`)
        await set('input[name="name"]', 'Independent wind')
        await evalJs(`document.querySelector('[data-sound-modal-close]')?.parentElement?.parentElement?.querySelector('form')?.requestSubmit()`)
        await sleep(250)
        log('SOUNDBUNDLE', 'SB5: normal editor returns to the bundle', await evalJs(`!document.querySelector('[data-sound-modal-close]') && !!document.querySelector('[data-bundle-editor]')?.closest('dialog')?.open`))
        await save(); board = await read(); bundle = board.find(sound => sound.id === id)
        log('SOUNDBUNDLE', 'SB6: independent member edits leave original unchanged', bundle?.sounds?.find(sound => sound.id === copied)?.name === 'Independent wind' && board.find(sound => sound.id === 'sb_b')?.name === 'Wind')
        await open(id)
        await button('Link to sound', `[data-bundle-member="${copied}"]`)
        await set(`[data-bundle-member="${copied}"] input[type="range"]`, 0.3)
        await click('[aria-label="Link sound"] [data-macro-sound-option="sb_b"]'); await button('Review link changes')
        log('SOUNDBUNDLE', 'SB7: destructive linking requires named overwrite confirmation', await evalJs(`document.querySelector('[aria-label="Link sound"] [role="alert"]')?.textContent.includes('Wind') && [...document.querySelectorAll('[data-bundle-editor] button')].some(b=>b.textContent.trim()==='Confirm overwrite and link')`))
        log('SOUNDBUNDLE', 'SB20: bundle editor and link confirmation fit the viewport', await evalJs(`(() => {const d=document.querySelector('[data-bundle-editor]')?.closest('dialog');return !!d&&d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().right<=innerWidth})()`))
        await evalJs(`document.querySelector('[aria-label="Link sound"]')?.scrollIntoView({block:'end'})`)
        const screenshot = await ctx.cdp('Page.captureScreenshot', { format: 'png' })
        const folder = fileURLToPath(new URL('../../logs/keep/bundles-help-review/', import.meta.url))
        mkdirSync(folder, { recursive: true })
        const imageData = screenshot.result?.data || screenshot.data
        if (imageData) writeFileSync(`${folder}/bundle-${ctx.label.replace(/[^a-z0-9-]/gi, '_')}.png`, Buffer.from(imageData, 'base64'))
        else console.warn('Diagnostic screenshot unavailable; use the Android screencap fallback.', screenshot.error)
        await button('Confirm overwrite and link')
        board = await read()
        log('SOUNDBUNDLE', 'SB8: confirmed overwrite remains staged before bundle Save', board.find(sound => sound.id === 'sb_b')?.name === 'Wind')
        await click('button[aria-label="Close bundle editor"]')
        board = await read()
        log('SOUNDBUNDLE', 'SB9: cancelling bundle discards confirmed overwrite', board.find(sound => sound.id === 'sb_b')?.name === 'Wind' && !board.find(sound => sound.id === id)?.sounds?.find(sound => sound.id === copied)?.linkSyncId)
        await open(id); await button('Link to sound', `[data-bundle-member="${copied}"]`)
        await set(`[data-bundle-member="${copied}"] input[type="range"]`, 0.3)
        await click('[aria-label="Link sound"] [data-macro-sound-option="sb_b"]'); await button('Review link changes'); await button('Confirm overwrite and link'); await save()
        board = await read(); bundle = board.find(sound => sound.id === id)
        log('SOUNDBUNDLE', 'SB10: link uses the currently edited member as source', board.find(sound => sound.id === 'sb_b')?.name === 'Independent wind' && board.find(sound => sound.id === 'sb_b')?.volume === 0.3 && !!bundle?.sounds?.find(sound => sound.id === copied)?.linkSyncId)
        await open(id); await button('Unlink', `[data-bundle-member="${copied}"]`); await save()
        board = await read(); bundle = board.find(sound => sound.id === id)
        log('SOUNDBUNDLE', 'SB11: unlink retains current settings as independent sound', !bundle?.sounds?.find(sound => sound.id === copied)?.linkSyncId && bundle?.sounds?.find(sound => sound.id === copied)?.name === 'Independent wind')
        const linked = bundle.sounds[0].id
        await open(id); await button('Edit sound', `[data-bundle-member="${linked}"]`)
        log('SOUNDBUNDLE', 'SB12: linked editor explains shared edits', await evalJs(`!![...document.querySelectorAll('[role="status"]')].find(e=>e.textContent.includes('every other link'))`))
        await set('input[name="name"]', 'Shared rain')
        await evalJs(`document.querySelector('[data-sound-modal-close]')?.parentElement?.parentElement?.querySelector('form')?.requestSubmit()`); await sleep(200); await save()
        board = await read()
        log('SOUNDBUNDLE', 'SB13: editing linked member updates original', board.find(sound => sound.id === 'sb_a')?.name === 'Shared rain')
        await reload(); await awaitBoard(ctx, { min: 3 }); await ctx.closeDrawer(); await driver.enterEditMode(); await open(id)
        log('SOUNDBUNDLE', 'SB14: linked and independent settings survive reload', await evalJs(`document.querySelector('[data-bundle-editor]')?.textContent.includes('Shared rain') && document.querySelector('[data-bundle-editor]')?.textContent.includes('Independent wind')`))
        await click('button[aria-label="Close bundle editor"]')
        await click('[data-sound-layout="sb_a"] button[title="Edit Sound"]'); await set('input[name="name"]', 'Board rain')
        await evalJs(`document.querySelector('[data-sound-modal-close]')?.parentElement?.parentElement?.querySelector('form')?.requestSubmit()`); await sleep(200)
        await open(id)
        log('SOUNDBUNDLE', 'SB22: editing original also changes its linked member', await evalJs(`document.querySelector('[data-bundle-editor]')?.textContent.includes('Board rain')`))
        await click('button[aria-label="Close bundle editor"]'); await driver.exitEditMode()
        await evalJs(`(() => {window.__sbAudio=[];const previous=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...args){if(this._soundId)window.__sbAudio.push(this);return previous.apply(this,args)}})()`)
        const tap = async selector => { const p = await driver.centeredCard(selector); if (p) await driver.trustedTap(p.x, p.y); await sleep(550) }
        await tap('[data-sound-id="sb_a"]')
        await tap(`[data-sound-id="${id}"]`)
        const audio = await evalJs(`window.__sbAudio.filter(a=>a._bundleId===${JSON.stringify(id)}).map(a=>({paused:a.paused,time:a.currentTime,trim:a._soundVolume,member:a._memberVolume,bundle:a._bundleVolume}))`)
        log('SOUNDBUNDLE', 'SB15: bundle starts two real overlapping audio instances', audio.length === 2 && audio.every(a => !a.paused && a.time > 0), JSON.stringify(audio))
        log('SOUNDBUNDLE', 'SB16: bundle volume multiplies member trim', audio.length === 2 && audio.every(a => Math.abs(a.trim - a.member * 0.5) < 0.001))
        await set(`[data-sound-layout="${id}"] input[type="range"]`, 0.25)
        await evalJs(`document.querySelector('[data-sound-layout="${id}"] input[type="range"]')?.dispatchEvent(new Event('pointerup',{bubbles:true}))`)
        log('SOUNDBUNDLE', 'SB17: bundle slider rescales playing members live', await evalJs(`window.__sbAudio.filter(a=>a._bundleId===${JSON.stringify(id)}&&!a.paused).every(a=>Math.abs(a._soundVolume-a._memberVolume*0.25)<0.001)`))
        await driver.enterEditMode(); await open(id)
        await set(`[data-bundle-member="${copied}"] input[type="range"]`, 0.1); await save(); await driver.exitEditMode()
        log('SOUNDBUNDLE', 'SB21: saved independent member volume updates its live audio', await evalJs(`window.__sbAudio.some(a=>a._soundId===${JSON.stringify(copied)}&&!a.paused&&Math.abs(a._memberVolume-0.1)<0.001&&Math.abs(a._soundVolume-0.025)<0.001)`))
        await click(`[data-sound-id="${id}"] button[title="Stop Sound"]`)
        log('SOUNDBUNDLE', 'SB18: bundle Stop leaves separate original playback running', await evalJs(`window.__sbAudio.some(a=>a._soundId==='sb_a'&&!a._bundleId&&!a.paused) && window.__sbAudio.filter(a=>a._bundleId===${JSON.stringify(id)}).every(a=>a.paused)`))
        await click('button[title="Stop All Sounds"]')
        log('SOUNDBUNDLE', 'SB19: Stop All stops remaining audio', await evalJs(`window.__sbAudio.every(a=>a.paused)`))
        await driver.enterEditMode(); await click('[data-sound-layout="sb_a"] button[title="Move or Copy Sound"]')
        await evalJs(`(() => {const row=[...document.querySelectorAll('[data-transfer-target]')].find(e=>{const r=JSON.parse(e.dataset.transferTarget);return r.containerType==='environment'&&r.containerId==='Weather'});row?.querySelector('[data-transfer-action="move"]')?.click()})()`); await sleep(250)
        await open(id)
        log('SOUNDBUNDLE', 'SB23: moving the original to another section preserves its link', await evalJs(`document.querySelector('[data-bundle-editor]')?.textContent.includes('Board rain') && !document.querySelector('[data-bundle-editor]')?.textContent.includes('Original is missing')`))
        await click('button[aria-label="Close bundle editor"]'); await reload(); await awaitBoard(ctx, { min: 2 }); await ctx.closeDrawer(); await driver.enterEditMode(); await open(id)
        log('SOUNDBUNDLE', 'SB24: original move retains linked identity after reload', await evalJs(`document.querySelector('[data-bundle-editor]')?.textContent.includes('Board rain') && !document.querySelector('[data-bundle-editor]')?.textContent.includes('Original is missing')`))
        await click('button[aria-label="Close bundle editor"]'); await driver.exitEditMode()
    },
}
