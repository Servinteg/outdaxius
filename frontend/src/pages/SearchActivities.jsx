import { useI18n } from "../i18n/I18nContext";
export default function SearchActivities() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("panel.SearchActivities.searchActivities")}</h2>
      <p>{t("panel.SearchActivities.thisIsWhereUsersCan")}</p>
    </div>
  );
}