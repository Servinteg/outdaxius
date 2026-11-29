import { useI18n } from "../i18n/I18nContext";
export default function Reports() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("panel.Reports.reportsDashboard")}</h2>
      <p>{t("panel.Reports.thisIsWhereAdminsCan")}</p>
    </div>
  );
}