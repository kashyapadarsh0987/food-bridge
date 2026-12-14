import { useCallback, useEffect, useMemo, useState } from "react";
import { I18nContext, getLang, loadHindi, setCurrentLang, translate } from "./core";

export default function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getLang());

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback(async (next) => {
    if (next === "hi") {
      try {
        await loadHindi();
      } catch {
        return; // Offline or a failed download: stay in the current language.
      }
    }
    setCurrentLang(next);
    setLangState(getLang());
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: (text, vars) => translate(lang, text, vars) }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
