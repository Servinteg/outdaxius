import { useI18n } from "../i18n/I18nContext";
export default function About() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("about.title")}</h2>
     
    </div>
  );
}