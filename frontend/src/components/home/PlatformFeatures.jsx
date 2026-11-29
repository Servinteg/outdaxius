// src/components/Home/PlatformFeatures.jsx
import React from "react";

import { useI18n } from "../../i18n/I18nContext";

export default function PlatformFeatures() {
  const { t } = useI18n();
  const features = t("features"); // array por idioma, ver locales/*.js
  return (
    <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-3">
      {features.map((f, i) => (
        <div className="col" key={i}>
          <div className="card h-100 border-200 shadow-sm">
            <div className="card-body">
              <h5 className="fw-semibold mb-2">{f.title}</h5>
              <p className="text-muted mb-0">{f.desc}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
