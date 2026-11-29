import { useI18n } from "../i18n/I18nContext";
export default function SearchTrips() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("panel.SearchTrips.searchTrips")}</h2>
      <p>{t("panel.SearchTrips.thisIsWhereUsersCan")}</p>
    </div>
  );
}