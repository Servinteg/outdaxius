import { useI18n } from "../i18n/I18nContext";
export default function SearchPrograms() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("panel.SearchPrograms.searchPrograms")}</h2>
      <p>{t("panel.SearchPrograms.thisIsWhereUsersCan")}</p>
    </div>
  );
}