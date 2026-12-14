// Tiny translation helper. Strings are written in English in the code and looked up in hi.js.
// Anything without a Hindi entry (for example a message from the server) stays in English.
// The Hindi words load only when someone picks Hindi, so English users don't download them.
import { createContext, useContext } from "react";

const KEY = "lang";
const readSaved = () => {
  try {
    return localStorage.getItem(KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
};

let current = readSaved();
let hi = null;

export const loadHindi = async () => {
  if (!hi) hi = (await import("./hi")).default;
};

export const getLang = () => current;
export const setCurrentLang = (lang) => {
  current = lang === "hi" ? "hi" : "en";
  try {
    localStorage.setItem(KEY, current);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
  if (typeof document !== "undefined") document.documentElement.lang = current;
};

const fill = (text, vars) =>
  vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? vars[k] : m)) : text;

export const translate = (lang, text, vars) => {
  if (text === null || text === undefined) return text;
  const s = String(text);
  return fill(lang === "hi" && hi ? (hi[s] ?? s) : s, vars);
};

// Usable outside components (helpers, toasts). Inside components prefer useT() so they re-render on switch.
export const t = (text, vars) => translate(current, text, vars);

// Locale for dates and numbers.
export const locale = () => (current === "hi" ? "hi-IN" : undefined);

export const I18nContext = createContext({ lang: current, setLang: () => {}, t });
export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
