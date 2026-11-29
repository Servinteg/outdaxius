// src/components/home/CTASection.jsx
import React from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../../i18n/I18nContext";

export default function CTASection() {
  const { t } = useI18n();
  return (
    <div className="text-center text-white">
      <h3 className="display-6 fw-bold mb-2">{t("cta.title")}</h3>
      <p className="mb-4 opacity-75">{t("cta.lead")}</p>
      <div className="d-flex gap-2 justify-content-center">
        <Link to="/register" className="btn btn-light btn-lg">{t("cta.start")}</Link>
        <Link to="/contact" className="btn btn-outline-light btn-lg">{t("cta.demo")}</Link>
      </div>
    </div>
  );
}
