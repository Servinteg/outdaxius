import { useI18n } from "../i18n/I18nContext";
export default function Dashboard() {
  const { t } = useI18n();
  return (
    <div className="container py-4">
      <h2 className="text-h1 text-role-admin mb-3">
        {t("panel.Dashboard.welcomeToYourDashboard")}
      </h2>
      <p className="text-body text-state-neutral">
        {t("panel.Dashboard.hereYouCanManageYour")}
      </p>
    </div>
  );
}
