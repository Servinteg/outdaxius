// src/components/common/OneRowCarousel.jsx
import React, { useRef } from "react";
import { useI18n } from "../../i18n/I18nContext";

export default function OneRowCarousel({ children, className = "" }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const scrollBy = (dir) => {
    const el = ref.current; if (!el) return;
    const dx = Math.round(el.clientWidth * 0.9) * (dir === "left" ? -1 : 1);
    el.scrollBy({ left: dx, behavior: "smooth" });
  };
  return (
    <div className={className}>
      <div className="d-flex justify-content-between align-items-end mb-3">
        <div></div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={() => scrollBy("left")} aria-label={t("common.prev")}>‹</button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => scrollBy("right")} aria-label={t("common.next")}>›</button>
        </div>
      </div>
      <div
        ref={ref}
        style={{ whiteSpace: "nowrap", overflowX: "auto", scrollbarWidth: "thin", paddingBottom: 6 }}
      >
        {children}
      </div>
    </div>
  );
}
