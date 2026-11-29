import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

/* --- Modal para subir voucher --- */
function PayModal({ booking, onClose, onDone }) {
  const { t } = useI18n();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [voucherUrl, setVoucherUrl] = useState("");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const submit = async () => {
    setErr("");
    if (!amount) {
      setErr(t("panel.Bookings.amountRequired"));
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/bookings/${booking.id}/pay`, {
        amount: Number(amount),
        currency,
        voucher_url: voucherUrl || null,
        reference: reference || null,
      });
      onDone();
      onClose();
    } catch (e) {
      setErr(String(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      role="dialog"
      style={{ background: "rgba(0,0,0,.3)" }}
    >
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">{t("panel.Bookings.paymentVoucher")}</h5>
            <button className="btn-close" onClick={onClose} />
          </div>
          <div className="modal-body">
            <div className="mb-2">
              <label className="form-label">{t("panel.Bookings.amount")}</label>
              <input
                className="form-control"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="mb-2">
              <label className="form-label">{t("panel.Bookings.currency")}</label>
              <input
                className="form-control"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              />
            </div>
            <div className="mb-2">
              <label className="form-label">{t("panel.Bookings.voucherImageUrl")}</label>
              <input
                className="form-control"
                placeholder="https://..."
                value={voucherUrl}
                onChange={(e) => setVoucherUrl(e.target.value)}
              />
            </div>
            <div className="mb-2">
              <label className="form-label">{t("panel.Bookings.reference")}</label>
              <input
                className="form-control"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
            {err && <div className="text-danger small">{err}</div>}
          </div>
          <div className="modal-footer">
            <button className="btn btn-light" onClick={onClose} disabled={submitting}>
              {t("panel.Bookings.close")}
            </button>
            <button className="btn btn-primary" onClick={submit} disabled={submitting}>
              {t("panel.Bookings.submit")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const REFUND_BADGE = {
  manual: "bg-warning",
  succeeded: "bg-success",
  failed: "bg-danger",
  not_required: "bg-secondary",
};

/* --- Modal de confirmación de cancelación --- */
function CancelModal({ booking, onClose, onDone }) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();

  const submit = async () => {
    setSubmitting(true);
    setErr("");
    try {
      const data = await api.post(`/bookings/${booking.id}/cancel`, { reason: reason.trim() || null });
      const fee = Number(data.cancellation_fee || 0);
      toast.success(
        fee > 0
          ? t("panel.Bookings.cancelledFee", { fee: data.cancellation_fee, refund: data.refund_amount }) +
            (data.refund_status === "manual" ? t("panel.Bookings.refundByVendor") : "")
          : t("panel.Bookings.cancelledNoFee")
      );
      onDone();
      onClose();
    } catch (e) {
      setErr(e.message || t("panel.Bookings.couldNotCancelThisBooking"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal d-block" tabIndex="-1" role="dialog" style={{ background: "rgba(0,0,0,.3)" }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">{t("panel.Bookings.cancelBooking")}</h5>
            <button className="btn-close" onClick={onClose} disabled={submitting} />
          </div>
          <div className="modal-body">
            <p className="text-muted small mb-3">
              {t("panel.Bookings.cancellationFeesDependOnHow")}
            </p>
            <label className="form-label small">{t("panel.Bookings.reasonOptional")}</label>
            <input
              className="form-control"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("panel.Bookings.letUsKnowWhyYou")}
            />
            {err && <div className="text-danger small mt-2">{err}</div>}
          </div>
          <div className="modal-footer">
            <button className="btn btn-light" onClick={onClose} disabled={submitting}>
              {t("panel.Bookings.keepBooking")}
            </button>
            <button className="btn btn-danger" onClick={submit} disabled={submitting}>
              {submitting ? t("panel.Bookings.cancelling") : t("panel.Bookings.confirmCancellation")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Página principal --- */
export default function Bookings() {
  const { t } = useI18n();
  const { token, loading } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [payingNow, setPayingNow] = useState(null);
  const [programSchedules, setProgramSchedules] = useState([]);
  const [activitySchedules, setActivitySchedules] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [activities, setActivities] = useState([]);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [editingParticipant, setEditingParticipant] = useState(null);
  const [participant, setParticipant] = useState(null);

  const fetchData = async () => {
    try {
      const [bookingsData, progSchedData, actSchedData, progData, actData] = await Promise.all([
        api.get(`/bookings/`).catch(() => []),
        api.get(`/program-schedules/`).catch(() => []),
        api.get(`/activity-schedules/`).catch(() => []),
        api.get(`/programs/`).catch(() => []),
        api.get(`/activities/`).catch(() => []),
      ]);

      setBookings(bookingsData);
      setProgramSchedules(progSchedData);
      setActivitySchedules(actSchedData);
      setPrograms(progData);
      setActivities(actData);
    } catch (err) {
      console.error(err);
      setError(t("panel.Bookings.errorFetchingBookings"));
    }
  };

  const payNow = async (booking) => {
    setPayingNow(booking.id);
    try {
      const data = await api.post(`/bookings/${booking.id}/pay`);
      if (/^https?:\/\//i.test(data.redirect_url)) {
        window.location.href = data.redirect_url;
      } else {
        navigate(data.redirect_url);
      }
    } catch (e) {
      toast.error(e.message || t("panel.Bookings.couldNotStartPayment"));
      setPayingNow(null);
    }
  };

  const resolveTitle = (booking) => {
    if (booking.activity_schedule_id) {
      const sched = activitySchedules.find((s) => s.id === booking.activity_schedule_id);
      if (sched) {
        const activity = activities.find((a) => a.id === sched.activity_id);
        return activity?.title || "(activity)";
      }
    }
    if (booking.program_schedule_id) {
      const sched = programSchedules.find((s) => s.id === booking.program_schedule_id);
      if (sched) {
        const program = programs.find((p) => p.id === sched.program_id);
        return program?.title || "(program)";
      }
    }
    return "(unknown)";
  };

  useEffect(() => {
    if (token) fetchData();
  }, [token]);

  if (loading) return null;

  return (
    <div className="min-vh-100 d-flex flex-column bg-surface-light">
      <main className="flex-grow-1 container-lg px-3 py-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h2 className="text-h1">{t("panel.Bookings.myBookings")}</h2>
        </div>

        {error && <p className="text-state-danger">{error}</p>}

        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th>{t("panel.Bookings.schedule")}</th>
                <th>{t("panel.Bookings.status")}</th>
                <th>{t("panel.Bookings.attendance")}</th>
                <th>{t("panel.Bookings.updated")}</th>
                <th>{t("panel.Bookings.cancelled")}</th>
                <th>{t("panel.Bookings.fee")}</th>
                <th>{t("panel.Bookings.refund")}</th>
                <th className="d-flex gap-2 text-nowrap">{t("panel.Bookings.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                return (
                  <tr key={b.id}>
                    <td>{resolveTitle(b)}</td>
                    <td>{(t("panel.status")?.[b.status] || b.status)}</td>
                    <td>{b.attendance_status ? (t("panel.status")?.[b.attendance_status] || b.attendance_status) : "-"}</td>
                    <td>{b.updated_at ? new Date(b.updated_at).toLocaleString() : "-"}</td>
                    <td>{b.cancelled_at ? new Date(b.cancelled_at).toLocaleString() : "-"}</td>
                    <td>{b.cancellation_fee != null ? `$${b.cancellation_fee}` : "-"}</td>
                    <td>
                      {b.refund_status ? (
                        <>
                          {b.refund_amount != null && `$${b.refund_amount} `}
                          <span className={`badge ${REFUND_BADGE[b.refund_status] || "bg-secondary"}`}>
                            {(t("panel.status")?.[b.refund_status] || b.refund_status)}
                          </span>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="d-flex gap-2">
                      {b.status !== "cancelled" ? (
                        <>
                        <button onClick={() => setEditingParticipant(participant)}>{t("panel.Bookings.editar")}</button>

                                    {editingParticipant &&
                                      <ParticipantEditModal
                                        participant={editingParticipant}
                                        onClose={() => setEditingParticipant(null)}
                                        onSave={async (updated) => {
                                          await api.patch(`/bookings/${booking.id}/participants/${updated.id}`, updated);
                                          setEditingParticipant(null);
                                          fetchData(); // refresca lista
                                        }}
                                      />
                                    }

                          <button className="btn btn-sm btn-outline-primary" onClick={() => setPaying(b)}>
                            {t("panel.Bookings.payVoucher")}
                          </button>
                          {b.status === "pending" && (
                            <button
                              className="btn btn-sm btn-primary"
                              disabled={payingNow === b.id}
                              onClick={() => payNow(b)}
                            >
                              {payingNow === b.id ? t("panel.Bookings.starting") : t("panel.Bookings.payNow")}
                            </button>
                          )}
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setCancelling(b)}
                          >
                            {t("panel.Bookings.cancel")}
                          </button>

                        </>
                      ) : (
                        <span className="text-muted">{t("panel.Bookings.cancelled")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {paying && (
          <PayModal booking={paying} onClose={() => setPaying(null)} onDone={fetchData} />
        )}
        {cancelling && (
          <CancelModal booking={cancelling} onClose={() => setCancelling(null)} onDone={fetchData} />
        )}
      </main>
    </div>
  );
}
