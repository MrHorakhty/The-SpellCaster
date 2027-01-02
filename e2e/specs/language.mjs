import { awaitBoard } from '../lib/page.mjs'

export const language = {
    title: 'SUITE LA: INTERFACE LANGUAGE',
    async run(ctx) {
        const { evalJs, reload, log: report, closeDrawer, driver, sleep } = ctx
        const select = value => evalJs(`(() => {
            const field = document.querySelector('[data-settings-language]')
            if (!field) return
            field.value = ${JSON.stringify(value)}
            field.dispatchEvent(new Event('change', { bubbles: true }))
        })()`)
        const click = selector => evalJs(`document.querySelector(${JSON.stringify(selector)})?.click()`)
        const state = () => evalJs(`(() => {
            const field = document.querySelector('[data-settings-language]')
            return {
                lang: document.documentElement.lang,
                choice: field?.value,
                label: field?.labels[0]?.textContent,
                options: [...(field?.options || [])].map(option => option.textContent).join('/'),
                settings: document.querySelector('[data-open-settings]')?.title,
                general: document.querySelector('[data-settings-group="General"]')?.textContent.trim(),
            }
        })()`)
        const log = (category, label, passed) => report(category, label, passed ? 'PASS' : 'FAIL')
        const seed = `window.__pseed({
            ttrpg_characters: [{id: 'la_board', name: 'Language Board', sounds: [
                {id: 's_3', name: 'Fireball', type: 'Fire', files: [{name: 'Fireball_1.mp3'}]},
                {id: 's_4', name: 'My Renamed Sound', type: 'Custom Type', files: []},
                {id: 'la_custom', name: 'Fireball', files: []},
            ]}],
            ttrpg_environment: [], ttrpg_groups: [], ttrpg_data_version: '3'
        })`

        try {
            await evalJs(seed)
            await reload()
            await awaitBoard(ctx, { min: 3, seed })
            await closeDrawer()
            await driver.enterEditMode()
            await click('[data-open-settings]')
            const english = await state()
            log('LANGUAGE', 'LA1: English is the default and both languages are available in General',
                english.lang === 'en' && english.choice === 'en' && english.label.startsWith('Language') &&
                english.options === 'English/Türkçe')

            await select('tr')
            const turkish = await state()
            log('LANGUAGE', 'LA2: Turkish immediately updates settings, navigation and the document language',
                turkish.lang === 'tr' && turkish.choice === 'tr' && turkish.label.startsWith('Dil') &&
                turkish.settings === 'Ayarlar' && turkish.general === 'Genel')

            await click('[data-settings-close]')
            const names = await evalJs(`(
                ['s_3', 's_4', 'la_custom'].map(id => document.querySelector('[data-sound-id="' + id + '"]')?.textContent.trim())
            )`)
            const storedNames = await evalJs(`JSON.parse(localStorage.getItem(window.__pk('ttrpg_characters')))[0].sounds.map(sound => sound.name)`)
            log('LANGUAGE', 'LA6: translated starter names preserve renamed and custom sounds and storage',
                names?.[0]?.includes('Ateş Topu') && names[1]?.includes('My Renamed Sound') &&
                names[2]?.includes('Fireball') && storedNames?.join('|') === 'Fireball|My Renamed Sound|Fireball')
            const types = await evalJs(`['s_3', 's_4'].map(id =>
                document.querySelector('[data-sound-id="' + id + '"] [data-sound-type]')?.textContent.trim()
            )`)

            await click('[data-sound-layout="s_3"] button[title="Sesi düzenle"]')
            for (let attempt = 0; attempt < 20; attempt++) {
                if (await evalJs(`!!document.querySelector('[data-sound-modal-close]')`)) break
                await sleep(100)
            }
            const upload = await evalJs(`[...document.querySelectorAll('[data-upload-field]')].map(field => ({
                text: field.textContent, hidden: field.querySelector('input[type="file"]')?.hidden,
            }))`)
            log('LANGUAGE', 'LA7: the icon and audio upload fields display Turkish controls and status',
                upload?.length === 2 && upload.every(field => field.hidden && field.text.includes('Dosya seç')) &&
                upload[0].text.includes('Dosya seçilmedi') && upload[1].text.includes('1 dosya seçildi'))
            const editType = await evalJs(`document.querySelector('input[name="type"]')?.value`)
            const savedEdit = await ctx.submitModal('Değişiklikleri kaydet')
            for (let attempt = 0; attempt < 20; attempt++) {
                if (await evalJs(`!document.querySelector('[data-sound-modal-close]')`)) break
                await sleep(100)
            }
            const savedType = await evalJs(`JSON.parse(localStorage.getItem(window.__pk('ttrpg_characters')))[0].sounds[0].type`)
            log('LANGUAGE', 'LA9: built-in sound types translate in cards and the editor without rewriting stored or custom types',
                types?.join('|') === 'Ateş|Custom Type' && editType === 'Ateş' && savedEdit === 'OK' && savedType === 'Fire')

            await evalJs(`[...document.querySelectorAll('button')].find(button => button.offsetWidth &&
                (button.title === 'Yeni grup ekle' || button.textContent.trim() === 'Grup ekle'))?.click()`)
            await evalJs(`[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'İkon seç')?.click()`)
            await evalJs(`[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Emoji')?.click()`)
            const emoji = await evalJs(`document.body.textContent.includes('İnsanlar ve Karakterler')`)
            await evalJs(`[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'İkonlar')?.click()`)
            const icon = await evalJs(`document.body.textContent.includes('İnsanlar ve Varlıklar') &&
                !!document.querySelector('[placeholder="Ör. Rakipler, Yolcular, Gece Atmosferi"]')`)
            log('LANGUAGE', 'LA8: group creation displays Turkish icon groups and example names', emoji && icon)

            await reload()
            await closeDrawer()
            await click('[data-open-settings]')
            const saved = await state()
            log('LANGUAGE', 'LA3: Turkish is still selected after reloading', saved.lang === 'tr' && saved.choice === 'tr')

            await click('[data-settings-close]')
            await click('[data-open-help]')
            const help = await evalJs(`document.querySelector('[data-help-article] h3')?.textContent`)
            log('LANGUAGE', 'LA4: Help displays a Turkish article', help === 'Gruplar, karakterler, kategoriler ve paketler')
            await click('[data-help-guide] header button')
            await click('[data-open-settings]')
            await select('en')
            const reverted = await state()
            log('LANGUAGE', 'LA5: choosing English restores the English interface',
                reverted.lang === 'en' && reverted.choice === 'en' && reverted.settings === 'Settings')
        } finally {
            await evalJs(`localStorage.removeItem('ttrpg_ui_language')`)
            await reload()
        }
    },
}
