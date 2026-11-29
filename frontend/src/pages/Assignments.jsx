// frontend/src/pages/Assignments.jsx
import { useState } from "react";
import { useAssignments } from "../hooks/useAssignments";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n/I18nContext";

const STATUS_BADGE = {
  proposed: "bg-warning",
  accepted: "bg-success",
  rejected: "bg-danger",
  cancelled: "bg-secondary",
};

function fmt(dt) {
  return dt ? new Date(dt).toLocaleString() : "-";
}

function AssignmentRow({ a, children }) {
  const { t } = useI18n();
  return (
    <li className="list-group-item d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
      <div>
        <div className="fw-semibold">
          {a.activity_title || t("panel.Assignments.activity")}
          {a.is_leader ? " · Leader" : ""}
          {" "}
          <span className={`badge ${STATUS_BADGE[a.status] || "bg-secondary"}`}>{(t("panel.status")?.[a.status] || a.status)}</span>
        </div>
        <div className="small text-muted">
          {fmt(a.schedule_start)} – {fmt(a.schedule_end)}
        </div>
        {a.status !== "proposed" && (
          <div className="small text-muted">Proposed by {a.user_display_name || a.proposed_by}</div>
        )}
        {a.decline_reason && <div className="small fst-italic mt-1">Declined: "{a.decline_reason}"</div>}
      </div>
      <div className="d-flex gap-2">{children}</div>
    </li>
  );
}

export default function Assignments() {
  const { t } = useI18n();
  const { incoming, mine, loading, error, respond, cancel } = useAssignments();
  const toast = useToast();
  const [declining, setDeclining] = useState(null);
  const [declineReason, setDeclineReason] = useState("");

  const runAction = async (fn, successMsg) => {
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
    } catch (e) {
      toast.error(e.message || t("panel.Assignments.somethingWentWrong"));
    }
  };

  const submitDecline = async () => {
    if (!declining) return;
    await runAction(() => respond(declining, "decline", declineReason.trim() || undefined), t("panel.Assignments.declined"));
    setDeclining(null);
    setDeclineReason("");
  };

  const history = mine.filter((a) => a.status !== "proposed");

  return (
    <div className="container py-4">
      <h2 className="text-h2 mb-3">{t("panel.Assignments.myAssignments")}</h2>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p className="text-muted">{t("panel.Assignments.loading")}</p>}

      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h5 className="card-title">{t("panel.Assignments.awaitingYourResponse")}</h5>
          {incoming.length === 0 ? (
            <p className="text-muted mb-0">{t("panel.Assignments.nothingNeedsYourAttentionRight")}</p>
          ) : (
            <ul className="list-group">
              {incoming.map((a) => (
                <AssignmentRow key={a.id} a={a}>
                  <button
                    className="btn btn-sm btn-success"
                    onClick={() => runAction(() => respond(a.id, "accept"), t("panel.Assignments.accepted"))}
                  >
                    {t("panel.Assignments.accept")}
                  </button>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => setDeclining(a.id)}
                  >
                    {t("panel.Assignments.decline")}
                  </button>
                </AssignmentRow>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card shadow-card">
        <div className="card-body">
          <h5 className="card-title">{t("panel.Assignments.history")}</h5>
          {history.length === 0 ? (
            <p className="text-muted mb-0">{t("panel.Assignments.noPastOrCurrentAssignments")}</p>
          ) : (
            <ul className="list-group">
              {history.map((a) => (
                <AssignmentRow key={a.id} a={a}>
                  {a.status === "accepted" && (
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => runAction(() => cancel(a.id), t("panel.Assignments.cancelled"))}
                    >
                      {t("panel.Assignments.withdraw")}
                    </button>
                  )}
                </AssignmentRow>
              ))}
            </ul>
          )}
        </div>
      </div>

      {declining && (
        <div className="modal d-block" tabIndex="-1" role="dialog" style={{ background: "rgba(0,0,0,.3)" }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">{t("panel.Assignments.declineAssignment")}</h5>
                <button className="btn-close" onClick={() => setDeclining(null)} />
              </div>
              <div className="modal-body">
                <label className="form-label small">{t("panel.Assignments.reasonOptional")}</label>
                <input
                  className="form-control"
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder={t("panel.Assignments.letTheTeamKnowWhy")}
                />
              </div>
              <div className="modal-footer">
                <button className="btn btn-light" onClick={() => setDeclining(null)}>
                  {t("panel.Assignments.cancel")}
                </button>
                <button className="btn btn-danger" onClick={submitDecline}>
                  {t("panel.Assignments.decline")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
