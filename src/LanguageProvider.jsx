import { useLayoutEffect, useMemo, useState } from 'react'
import { isLanguage, LanguageContext, translate } from './language.js'
import { languageKey } from './profileStorage.js'

function readLanguage() {
    try {
        const saved = localStorage.getItem(languageKey)
        if (isLanguage(saved)) return saved
    } catch (error) {
        console.warn('Could not read the interface language preference.', error)
    }
    return 'en'
}

export default function LanguageProvider({ children }) {
    const [language, setLanguage] = useState(readLanguage)
    useLayoutEffect(() => {
        document.documentElement.lang = language
    }, [language])

    const context = useMemo(() => ({
        language,
        t: (message, ...values) => translate(language, message, ...values),
        setLanguage(next) {
            if (!isLanguage(next)) return
            setLanguage(next)
            try {
                localStorage.setItem(languageKey, next)
            } catch (error) {
                console.warn('Could not save the interface language preference.', error)
            }
        },
    }), [language])

    return <LanguageContext.Provider value={context}>{children}</LanguageContext.Provider>
}
