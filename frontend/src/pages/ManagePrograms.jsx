import { useI18n } from "../i18n/I18nContext";
export default function ManagePrograms() {
  const { t } = useI18n();
  return (
    <div>
      <h2 className="h2 mb-4">{t("panel.ManagePrograms.managePrograms")}</h2>
      <p>{t("panel.ManagePrograms.thisIsWhereGuidesCan")}</p>
    </div>
  );
}
