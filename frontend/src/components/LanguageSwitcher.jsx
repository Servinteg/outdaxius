// frontend/src/components/LanguageSwitcher.jsx — botón ES | EN para PublicHeader y MainLayout.
import { useI18n } from "../i18n/I18nContext";

export default function LanguageSwitcher({ className = "" }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div className={`btn-group btn-group-sm ${className}`} role="group" aria-label={t("common.language")}>
      {["es", "en"].map((l) => (
        <button
          key={l}
          type="button"
          className={`btn ${lang === l ? "btn-primary" : "btn-outline-primary"}`}
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
