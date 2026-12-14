import { useI18n } from "../i18n/core";

// "EN | हिं" toggle. `light` is for dark backgrounds.
export default function LanguageSwitch({ light = false, className = "" }) {
  const { lang, setLang, t } = useI18n();
  const options = [
    { value: "en", label: "EN", title: "English" },
    { value: "hi", label: "हिं", title: "हिन्दी" },
  ];
  return (
    <div
      role="group"
      aria-label={t("Language")}
      className={`inline-flex shrink-0 rounded-lg p-0.5 text-xs font-semibold ${light ? "bg-white/10" : "bg-slate-100"} ${className}`}
    >
      {options.map((o) => {
        const active = lang === o.value;
        return (
          <button
            key={o.value}
            type="button"
            lang={o.value}
            title={o.title}
            aria-pressed={active}
            onClick={() => setLang(o.value)}
            className={`rounded-md px-2.5 py-1 transition ${
              active
                ? light
                  ? "bg-white text-slate-900"
                  : "bg-white text-slate-900 shadow-sm"
                : light
                ? "text-slate-300 hover:text-white"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
