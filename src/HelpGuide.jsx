import { useLanguage } from './language.js'
import { useLayoutEffect, useRef, useState } from 'react'

const topics = [
    {
        group: 'Organizing',
        id: 'board-terms',
        title: 'Groups, characters, categories and bundles',
        terms: [
            ['Group', 'A section of the board that holds either characters or categories. Open a group to browse its contents.'],
            ['Character', 'A collection of sound cards and Sound Bundles for a person, creature, or named role. Characters sit inside a character group.'],
            ['Category', 'A collection of sound cards and Sound Bundles under a shared theme. Categories sit inside a category group.'],
            ['Sound Bundle', 'Bundles more than one sound together to be played at the same time, can be linked with the originals or as separate copies.'],
        ],
        note: 'Split View shows characters and categories in separate panels, side by side on wider screens.',
    },
    { group: 'Organizing', id: 'transfers', title: 'Moving and copying', labels: ['Choose source', 'Move / Copy', 'Destination'], caption: 'Move keeps a sound’s identity. Copy creates independent settings.', steps: ['Turn on Edit Mode. Drag a sound or bundle card to reorder it.', 'Use its Move or Copy button for another character, category or group. Select a destination or create one in the picker.', 'Choose Move to relocate it or Copy to keep both. Copied bundles keep their linked targets; independent members get fresh identities.', 'Use the container’s transfer action to move or copy all its sounds, or transfer the whole character/category.'], note: 'Organizational Groups hold characters or categories. A Sound Bundle is a playable card inside one of those containers.' },
    { group: 'Playing together', id: 'bundles', title: 'Sound Bundles', labels: ['Rain', 'Thunder', 'Wind'], caption: 'One bundle card starts all three sounds. Each keeps its own loop and fade settings.', steps: ['Turn on Edit Mode, select a character or category, then choose Add Bundle.', 'Name the bundle and add sounds as linked members or independent copies. Their original cards stay on the board.', 'Save, leave Edit Mode and click the bundle card to start its sounds together. Its Stop button stops that bundle; Stop All also cancels pending macros.', 'Use the bundle volume to balance the whole mix. Each member still has its own sound volume.'], note: 'Master volume × bundle volume × member volume determines the final level. Several clicks can overlap, just like ordinary sounds.' },
    { group: 'Playing together', id: 'links', title: 'Linking and unlinking', labels: ['Your member', 'Confirm', 'Other sound'], caption: 'The sound you are editing supplies the settings when you link it to another sound.', steps: ['Open the bundle editor. A Linked badge means this member shares the original sound’s settings.', 'Edit a linked member to change the original too. Choose Unlink to keep its current settings as an independent copy.', 'To link an existing copy, choose Link to sound and select the target. Review the sound that will be overwritten.', 'Confirm overwrite and link, then Save bundle. Cancel discards the staged overwrite. Once linked, edits from either place stay synchronized.'], note: 'If the original is deleted, the link is marked missing and skipped during playback. Relink it to another sound or remove it from the bundle.' },
    { group: 'Playing together', id: 'priming', title: 'Priming sounds', labels: ['Prime Rain', 'Play Thunder', 'Both play'], caption: 'A primed sound joins the next sound you trigger, then leaves the queue.', steps: ['Outside Edit Mode, right-click a sound on desktop or hold it briefly on a touch screen. Look for its amber Primed badge.', 'Prime more sounds, or use Prime All for the selected character or category.', 'Play another sound. The queued sounds start alongside it and their badges clear.', 'Use Undo to reverse queue changes, or Clear to empty the queue before triggering.'], note: 'Priming is temporary and consumed once. Use a Sound Bundle when you want to save a combination for repeated use.' },
    { group: 'Controls', id: 'macros', title: 'Timed macros', labels: ['Play now', 'Wait 2 s', 'Next cue'], caption: 'A macro schedules cues over time. A bundle starts sounds together.', steps: ['Open Settings → Controls → Macros and create a macro.', 'Add sound actions, pauses and any stop actions you need. Choose the sound from its character, category or group.', 'Save and run the macro, or assign it a hotkey.', 'Restart replaces pending steps and leaves sounds already playing. Cancel stops pending steps; Stop All also stops the audio.'], note: 'Profile switches and Edit Mode cancel pending macro steps. A sound that has been deleted must be repaired in the macro editor.' },
    { group: 'Controls', id: 'hotkeys', title: 'Hotkeys and controls files', labels: ['Record key', 'Choose cue', 'Save'], caption: 'A binding can target a sound, a Sound Bundle or a macro.', steps: ['Open Settings → Controls → Hotkeys. Add a binding and record the key or modifier combination.', 'Choose its target and save. Test it while the board is in Play Mode.', 'On Windows, enable Global if you want the shortcut to work while another app has focus. Check any registration or conflict warning.', 'Use the Controls tab to export bindings/macros to a .spellkeys file, or preview and merge a file from another board.'], note: 'Global shortcuts may consume keys in other apps. Text entry, Settings and other dialogs block playback shortcuts. Controls files contain references and settings, not audio bytes.' },
    { group: 'Sound editing', id: 'fades', title: 'Fades, loops and random files', labels: ['Fade in', 'Play until', 'Fade out'], caption: 'Each audio file has its own fade settings and playback end point.', steps: ['Edit a sound and expand the audio file you want to adjust.', 'Set Fade In and Fade Out in seconds. Play Until sets the audible end; leave it at 0 to use the whole file.', 'Enable Loop to repeat up to that end point. Fade-out leads into the loop seam and fade-in runs again after the rewind.', 'Add several files and enable random play to choose one on each trigger. A bundle instead plays each of its member sounds.'], note: 'A red timeline warns when the fades meet or overlap. Changes to sound volume preserve the progress of a fade already playing.' },
    { group: 'Sound editing', id: 'icons', title: 'Preparing sound icons', labels: ['Upload', 'Crop / silhouette', 'Confirm'], caption: 'Preview an uploaded icon before committing it to the sound.', steps: ['Edit a sound and upload an icon.', 'Choose Use as-is, Crop to square, or Make silhouette.', 'For a crop, drag the image and adjust zoom while checking the card-size preview. For a silhouette, wait for the processed preview.', 'Confirm the preparation, then save the sound. Cancel keeps the saved icon.'], note: 'Use-as-is preserves the original image. Crop creates a square PNG; silhouette is useful for a simple tinted symbol.' },
    { group: 'Profiles', id: 'profiles', title: 'Profiles, export and import', labels: ['Your profile', '.spellcaster', 'Another device'], caption: 'A full profile export carries the board, settings, controls and uploaded audio/icons.', steps: ['Open Settings → Profiles to create, rename or switch boards. A profile owns its sounds and settings.', 'Export a full .spellcaster profile file before transferring your board to another device.', 'Import the file, then choose a new profile or merge it into the active profile. Review the merge before applying it.', 'A full export includes Sound Bundles and their members. Use the same or a newer app version on the receiving device.'], note: 'Missing uploads block export so you can repair them first. Custom background images and the temporary priming queue do not travel. There is no cloud sync.' },
]

function GuideImage({ topic }) {
    const { t } = useLanguage()
    return <figure className="my-5 rounded-xl border border-dark-600 bg-dark-900 p-3">
        <svg viewBox="0 0 540 140" role="img" aria-labelledby={`guide-image-${topic.id}`} className="w-full text-lime-300">
            <title id={`guide-image-${topic.id}`}>{t(topic.caption)}</title>
            {topic.labels.map((label, index) => <g key={label} transform={`translate(${index * 180 + 5},20)`}>
                <rect x="0" y="0" width="155" height="84" rx="12" fill="#263144" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="78" cy="24" r="11" fill="currentColor" opacity="0.2" />
                <text x="78" y="29" textAnchor="middle" fill="currentColor" fontSize="14">{index + 1}</text>
                <text x="78" y="61" textAnchor="middle" fill="#e2e8f0" fontSize="14">{t(label)}</text>
                {index < 2 && <path d="M160 42h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" />}
            </g>)}
        </svg>
        <figcaption className="text-center text-xs text-slate-400">{t(topic.caption)}</figcaption>
    </figure>
}

export default function HelpGuide({ examples, onClose }) {
    const { t } = useLanguage()
    const ref = useRef(null), panel = useRef(null)
    const [active, setActive] = useState(topics[0].id)
    const topic = topics.find(row => row.id === active)
    useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
    }, [])
    useLayoutEffect(() => { panel.current.scrollTop = 0 }, [active])
    return <dialog ref={ref} data-help-guide aria-labelledby="help-guide-title" onCancel={event => { event.preventDefault(); onClose() }}
        className="m-auto h-[min(85dvh,48rem)] max-h-[90dvh] w-[calc(100%-1rem)] max-w-4xl overflow-hidden rounded-xl border border-dark-600 bg-dark-800 p-0 text-slate-100 shadow-xl backdrop:bg-black/70">
        <div className="flex h-full flex-col">
            <header className="flex shrink-0 items-center justify-between border-b border-dark-700 px-4 py-3 sm:px-6"><h2 id="help-guide-title" className="text-xl font-bold">{t("How to use The SpellCaster")}</h2><button type="button" aria-label={t("Close help")} onClick={onClose} className="min-h-11 rounded-lg px-3 text-slate-300 hover:bg-dark-700">{t("Close ✕")}</button></header>
            <label className="shrink-0 p-3 text-sm sm:hidden">{t("Help topic")}<select aria-label={t("Help topic")} value={active} onChange={event => setActive(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-dark-600 bg-dark-900 px-2">{topics.map(row => <option key={row.id} value={row.id}>{t(row.title)}</option>)}</select></label>
            <div className="flex min-h-0 flex-1">
                <nav aria-label={t("Help topics")} className="hidden w-52 shrink-0 overflow-y-auto border-r border-dark-700 p-3 sm:block">{[...new Set(topics.map(row => row.group))].map(group => <section key={group} className="mb-4"><h3 className="mb-1 px-2 text-xs uppercase tracking-wide text-slate-500">{t(group)}</h3>{topics.filter(row => row.group === group).map(row => <button key={row.id} type="button" aria-current={row.id === active ? 'page' : undefined} onClick={() => setActive(row.id)} className={`min-h-10 w-full rounded-lg px-2 py-2 text-left text-sm ${row.id === active ? 'bg-dark-700 text-lime-300' : 'text-slate-300 hover:bg-dark-700'}`}>{t(row.title)}</button>)}</section>)}</nav>
                <article ref={panel} data-help-article={active} className="min-w-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6 sm:pt-5">
                    <h3 className="text-xl font-semibold">{t(topic.title)}</h3>
                    {topic.labels && <GuideImage topic={topic} />}
                    {topic.terms ? (
                        <dl className="my-4 space-y-3 text-sm leading-relaxed text-slate-200">
                            {topic.terms.map(([term, definition]) => <div key={term}>
                                <dt className="font-semibold text-lime-300">{t(term)}</dt>
                                <dd>{t(definition)}</dd>
                                {examples[term] && <dd className="mt-1 break-words text-slate-400" data-help-example={term}>{examples[term]}</dd>}
                            </div>)}
                        </dl>
                    ) : (
                        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-200">
                            {topic.steps.map(step => <li key={step}>{t(step)}</li>)}
                        </ol>
                    )}
                    {topic.note && <p className="mt-5 rounded-lg border border-lime-500/20 bg-dark-900 p-3 text-sm leading-relaxed text-slate-300">{t(topic.note)}</p>}
                </article>
            </div>
        </div>
    </dialog>
}
