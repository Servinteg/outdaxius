// frontend/src/i18n/I18nContext.jsx
// Escenario B — i18n propio, sin dependencias nuevas.
// - Español por defecto; inglés opcional.
// - El idioma elegido se guarda en localStorage("lang") y se refleja en <html lang>.
// - ?lang=en en la URL fuerza el idioma (útil para enviar a un cliente un enlace ya en inglés).
// - t("clave.anidada", { nombre: "Ana" }) con interpolación {nombre}.
// - Si falta una clave en inglés cae al español; si falta en ambos, muestra la clave
//   (así una traducción olvidada se ve en pantalla en vez de romper la página).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import es from "./locales/es";
import en from "./locales/en";

export const LANGS = { es, en };
export const DEFAULT_LANG = "es";
const STORAGE_KEY = "lang";

function initialLang() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (fromUrl && LANGS[fromUrl]) return fromUrl;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGS[saved]) return saved;
  } catch { /* SSR / storage bloqueado */ }
  return DEFAULT_LANG; // deliberadamente NO se usa navigator.language: el default es español
}

function lookup(dict, key) {
  return key.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), dict);
}

function interpolate(str, vars) {
  if (!vars || typeof str !== "string") return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  }, [lang]);

  const setLang = useCallback((l) => { if (LANGS[l]) setLangState(l); }, []);

  const t = useCallback(
    (key, vars) => {
      const v = lookup(LANGS[lang], key) ?? lookup(LANGS[DEFAULT_LANG], key) ?? key;
      return interpolate(v, vars);
    },
    [lang]
  );

  // Locale para fechas/números: reemplaza los toLocaleString() sin argumento actuales.
  const locale = lang === "es" ? "es-CL" : "en-US";
  const fmtDate = useCallback((d) => (d ? new Date(d).toLocaleDateString(locale) : "-"), [locale]);
  const fmtDateTime = useCallback((d) => (d ? new Date(d).toLocaleString(locale) : "-"), [locale]);

  const value = useMemo(() => ({ lang, setLang, t, locale, fmtDate, fmtDateTime }), [lang, setLang, t, locale, fmtDate, fmtDateTime]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n debe usarse dentro de <I18nProvider>");
  return ctx;
}

// Para código fuera de React (p. ej. lib/api.js) que necesite saber el idioma.
export function currentLang() {
  try { return localStorage.getItem(STORAGE_KEY) || DEFAULT_LANG; } catch { return DEFAULT_LANG; }
}
