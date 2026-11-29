import { useI18n } from "../i18n/I18nContext";
export default function UserHome() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="text-h2 mb-4">{t("panel.UserHome.userDashboardHome")}</h2>
      <p>{t("panel.UserHome.welcomeToYourDashboardHere")}</p>
    </div>
  );
}