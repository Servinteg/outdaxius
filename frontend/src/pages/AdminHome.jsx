import { useI18n } from "../i18n/I18nContext";
export default function AdminHome() {
  const { t } = useI18n();
  return (
    <div className="container py-4">
      <h2 className="text-h2 mb-3">{t("panel.AdminHome.adminDashboardHome")}</h2>
      <p className="text-body text-muted">
        {t("panel.AdminHome.welcomeAdminFromHereYou")}
      </p>
    </div>
  );
}
