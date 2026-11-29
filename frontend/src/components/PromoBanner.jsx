// frontend/src/components/PromoBanner.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import usePromotions from "../hooks/usePromotions";
import { SUPPORT_OPTIONS } from "../config/support";
import { useI18n } from "../i18n/I18nContext";

// Sponsored (licensed companies) get most of the airtime; the public-catalogue rotation and the
// contribution slide appear less often and for less time.
const DURATION_MS = { sponsored: 8000, rotating: 4000, support: 6000 };
const ROTATING_EVERY = 4; // one rotating slide after every N sponsored ones
const SUPPORT_EVERY = 6;  // one contribution slide after every N slides
const DISMISS_KEY = "promoBannerDismissed";

function readDismissed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function buildSlides(sponsored, rotating) {
  const slides = [];
  let r = 0;
  sponsored.forEach((item, i) => {
    slides.push({ type: "sponsored", item });
    if ((i + 1) % ROTATING_EVERY === 0 && r < rotating.length) {
      slides.push({ type: "rotating", item: rotating[r++] });
    }
  });
  // With few or no sponsors, the rotation still gets a (small) place.
  if (r === 0 && rotating.length) slides.push({ type: "rotating", item: rotating[0] });

  if (!SUPPORT_OPTIONS.length) return slides;
  const withSupport = [];
  slides.forEach((s, i) => {
    withSupport.push(s);
    if ((i + 1) % SUPPORT_EVERY === 0) withSupport.push({ type: "support" });
  });
  if (withSupport.length === slides.length) withSupport.push({ type: "support" });
  return withSupport;
}

export default function PromoBanner() {
  const { t } = useI18n();
  const { show, sponsored, rotating } = usePromotions();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [idx, setIdx] = useState(0);

  const slides = useMemo(() => buildSlides(sponsored, rotating), [sponsored, rotating]);
  const n = slides.length;
  const current = n ? slides[idx % n] : null;

  useEffect(() => {
    if (!current || n < 2) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % n), DURATION_MS[current.type]);
    return () => clearTimeout(t);
  }, [current, n]);

  if (!show || dismissed || !current) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* storage unavailable: hide for this render only */
    }
    setDismissed(true);
  };

  return (
    <div className="border-bottom bg-surface-light">
      <div className="container-xl d-flex align-items-center gap-3 py-2" style={{ minHeight: 56 }}>
        {current.type === "support" ? (
          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1 text-small">
            <span>
              <strong>{t("promo.thanksUsing")}</strong> {t("promo.thanksUsingRest")}
            </span>
            {SUPPORT_OPTIONS.map((o) => (
              <a
                key={o.url}
                href={o.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-outline-success"
              >
                {o.label}
              </a>
            ))}
          </div>
        ) : (
          <Link
            to={`/companies/${current.item.company_id}`}
            className="d-flex align-items-center gap-3 flex-grow-1 text-decoration-none text-reset"
            style={{ minWidth: 0 }}
          >
            {current.item.cover_url && (
              <img
                src={current.item.cover_url}
                alt=""
                className="rounded flex-shrink-0"
                style={{ width: 64, height: 40, objectFit: "cover" }}
              />
            )}
            <span
              className={`badge flex-shrink-0 ${
                current.type === "sponsored" ? "bg-role-guide" : "bg-state-neutral"
              }`}
            >
              {current.type === "sponsored" ? t("promo.featured") : t("promo.discover")}
            </span>
            <span className="text-truncate text-small">
              <strong>{current.item.title}</strong>
              <span className="text-muted"> · {current.item.company_name}</span>
            </span>
          </Link>
        )}
        <button
          type="button"
          className="btn-close flex-shrink-0"
          aria-label={t("promo.hide")}
          onClick={dismiss}
        />
      </div>
    </div>
  );
}
