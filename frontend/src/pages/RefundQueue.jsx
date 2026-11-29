// frontend/src/pages/RefundQueue.jsx
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

export default function RefundQueue() {
  const { t } = useI18n();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resolvingId, setResolvingId] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setBookings(await api.get(`/admin/refunds/manual-queue`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  const resolve = async (bookingId, outcome) => {
    const note = window.prompt(t("panel.RefundQueue.notePrompt", { outcome: t("panel.status")?.[outcome] || outcome })) || "";
    setResolvingId(bookingId);
    try {
      await api.post(`/admin/refunds/${bookingId}/resolve`, { outcome, note });
      await loadQueue();
    } catch (e) {
      setError(e.message);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="container py-4">
      <h2 className="text-h2 mb-3">{t("panel.RefundQueue.manualRefundQueue")}</h2>
      <p className="text-muted">
        {t("panel.RefundQueue.bookingsWhereTheVendorS")}
      </p>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="text-center py-4">
          <div className="spinner-border" role="status" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="alert alert-info">{t("panel.RefundQueue.noRefundsPendingManualResolution")}</div>
      ) : (
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>{t("panel.RefundQueue.booking")}</th>
                <th>{t("panel.RefundQueue.cancelledAt")}</th>
                <th>{t("panel.RefundQueue.refundAmount")}</th>
                <th>{t("panel.RefundQueue.reason")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.booking_id}>
                  <td><code>{b.booking_id}</code></td>
                  <td>{b.cancelled_at ? new Date(b.cancelled_at).toLocaleString() : "-"}</td>
                  <td>{b.refund_amount ?? "-"}</td>
                  <td>{b.cancellation_reason || "-"}</td>
                  <td className="text-end">
                    <button
                      className="btn btn-sm btn-success me-2"
                      disabled={resolvingId === b.booking_id}
                      onClick={() => resolve(b.booking_id, "succeeded")}
                    >
                      {t("panel.RefundQueue.markResolved")}
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      disabled={resolvingId === b.booking_id}
                      onClick={() => resolve(b.booking_id, "failed")}
                    >
                      {t("panel.RefundQueue.markFailed")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
