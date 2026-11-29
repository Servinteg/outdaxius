// frontend/src/components/SupportNudge.jsx
import { useEffect, useState } from "react";
import usePromotions from "../hooks/usePromotions";
import { SUPPORT_OPTIONS, SUPPORT_NUDGE_INTERVAL_DAYS } from "../config/support";

const STATE_KEY = "supportNudge"; // { lastShown: epoch ms, never: bool }
const DAY_MS = 24 * 60 * 60 * 1000;

function readState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY)) || {};
  } catch {
    return {};
  }
}

function writeState(state) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: the nudge may simply show again */
  }
}

function isDue() {
  const { lastShown, never } = readState();
  if (never) return false;
  return !lastShown || Date.now() - lastShown > SUPPORT_NUDGE_INTERVAL_DAYS * DAY_MS;
}

// Occasional contribution prompt after creating content. Bump `trigger` after each successful
// creation; it shows on the first one and then at most every SUPPORT_NUDGE_INTERVAL_DAYS, only to
// viewers outside a licensed company, and never when no contribution links are configured.
export default function SupportNudge({ trigger }) {
  const { show: unlicensed } = usePromotions();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!trigger || !unlicensed || !SUPPORT_OPTIONS.length || !isDue()) return;
    writeState({ ...readState(), lastShown: Date.now() });
    setOpen(true);
  }, [trigger, unlicensed]);

  if (!open) return null;

  const neverAgain = () => {
    writeState({ ...readState(), never: true });
    setOpen(false);
  };

  return (
    <div className="alert alert-success d-flex flex-wrap align-items-center gap-2 mt-3" role="status">
      <span className="flex-grow-1">
        <strong>Thanks for publishing on Outdaxius!</strong> If it's useful to you and you'd like
        to help us grow, you can make a voluntary contribution.
      </span>
      {SUPPORT_OPTIONS.map((o) => (
        <a
          key={o.url}
          href={o.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-success"
        >
          {o.label}
        </a>
      ))}
      <button type="button" className="btn btn-sm btn-link" onClick={neverAgain}>
        Don't show again
      </button>
      <button type="button" className="btn-close" aria-label="Close" onClick={() => setOpen(false)} />
    </div>
  );
}
