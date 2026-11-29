// frontend/src/pages/MembershipRequests.jsx
import { useState } from "react";
import { useMembershipRequests } from "../hooks/useMembershipRequests";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n/I18nContext";

const STATUS_BADGE = {
  pending: "bg-warning",
  accepted: "bg-success",
  rejected: "bg-danger",
  cancelled: "bg-secondary",
  expired: "bg-secondary",
};

function RequestRow({ req, children }) {
  const { t } = useI18n();
  return (
    <li className="list-group-item d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2">
      <div>
        <div className="fw-semibold">
          {req.direction === "invitation" ? t("panel.MembershipRequests.invitation") : t("panel.MembershipRequests.application")} · {req.team_name || t("panel.MembershipRequests.team")}
          {" "}
          <span className={`badge ${STATUS_BADGE[req.status] || "bg-secondary"}`}>{(t("panel.status")?.[req.status] || req.status)}</span>
        </div>
        <div className="small text-muted">
          {req.company_name} · offered level {req.offered_level}
          {req.target_display_name ? ` · for ${req.target_display_name}` : ""}
        </div>
        {req.message && <div className="small fst-italic mt-1">"{req.message}"</div>}
        {req.target_consent === "pending" && (
          <div className="small text-warning-emphasis mt-1">{t("panel.MembershipRequests.waitingOnTheProposedGuide")}</div>
        )}
      </div>
      <div className="d-flex gap-2">{children}</div>
    </li>
  );
}

export default function MembershipRequests() {
  const { t } = useI18n();
  const {
    incoming,
    outgoing,
    teamPending,
    departure,
    loading,
    error,
    invite,
    apply,
    consent,
    accept,
    reject,
    cancel,
    leaveTeam,
  } = useMembershipRequests();
  const toast = useToast();

  const [applyTeamId, setApplyTeamId] = useState("");
  const [applyMessage, setApplyMessage] = useState("");
  const [applying, setApplying] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const runAction = async (fn, successMsg) => {
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
    } catch (e) {
      toast.error(e.message || t("panel.MembershipRequests.somethingWentWrong"));
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!applyTeamId.trim()) return;
    setApplying(true);
    try {
      await apply({ teamId: applyTeamId.trim(), message: applyMessage.trim() || undefined });
      toast.success(t("panel.MembershipRequests.applicationSent"));
      setApplyTeamId("");
      setApplyMessage("");
    } catch (e) {
      toast.error(e.message || t("panel.MembershipRequests.couldNotSendApplication"));
    } finally {
      setApplying(false);
    }
  };

  const handleLeave = async () => {
    if (!window.confirm(t("panel.MembershipRequests.leaveYourCurrentTeam"))) return;
    setLeaving(true);
    try {
      await leaveTeam();
      toast.success(t("panel.MembershipRequests.youHaveLeftYourTeam"));
    } catch (e) {
      toast.error(e.message || t("panel.MembershipRequests.couldNotLeaveTeam"));
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div className="container py-4">
      <h2 className="text-h2 mb-3">{t("panel.MembershipRequests.teamMembership")}</h2>
      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p className="text-muted">{t("panel.MembershipRequests.loading")}</p>}

      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h5 className="card-title">{t("panel.MembershipRequests.leaveYourTeam")}</h5>
          {departure.can_leave ? (
            <p className="text-muted mb-2">{t("panel.MembershipRequests.youReFreeToLeave")}</p>
          ) : (
            <div className="alert alert-warning mb-2">{departure.reason}</div>
          )}
          <button
            className="btn btn-outline-danger"
            disabled={!departure.can_leave || leaving}
            onClick={handleLeave}
          >
            {leaving ? t("panel.MembershipRequests.leaving") : t("panel.MembershipRequests.leaveTeam")}
          </button>
        </div>
      </div>

      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h5 className="card-title">{t("panel.MembershipRequests.applyToATeam")}</h5>
          <p className="text-muted small">
            {t("panel.MembershipRequests.askTheTeamYouWant")}
          </p>
          <form className="row g-2 align-items-end" onSubmit={handleApply}>
            <div className="col-12 col-md-5">
              <label className="form-label small">{t("panel.MembershipRequests.teamId")}</label>
              <input
                className="form-control"
                value={applyTeamId}
                onChange={(e) => setApplyTeamId(e.target.value)}
                placeholder={t("panel.MembershipRequests.teamUuid")}
              />
            </div>
            <div className="col-12 col-md-5">
              <label className="form-label small">{t("panel.MembershipRequests.messageOptional")}</label>
              <input
                className="form-control"
                value={applyMessage}
                onChange={(e) => setApplyMessage(e.target.value)}
                placeholder={t("panel.MembershipRequests.whyYouDLikeTo")}
              />
            </div>
            <div className="col-12 col-md-2">
              <button className="btn btn-primary w-100" disabled={applying || !applyTeamId.trim()}>
                {applying ? t("panel.MembershipRequests.sending") : t("panel.MembershipRequests.apply")}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h5 className="card-title">{t("panel.MembershipRequests.incoming")}</h5>
          {incoming.length === 0 ? (
            <p className="text-muted mb-0">{t("panel.MembershipRequests.nothingNeedsYourAttentionRight")}</p>
          ) : (
            <ul className="list-group">
              {incoming.map((req) => (
                <RequestRow key={req.id} req={req}>
                  {req.target_consent === "pending" ? (
                    <>
                      <button
                        className="btn btn-sm btn-success"
                        onClick={() => runAction(() => consent(req.id, "granted"), t("panel.MembershipRequests.consentGranted"))}
                      >
                        {t("panel.MembershipRequests.grantConsent")}
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => runAction(() => consent(req.id, "refused"), t("panel.MembershipRequests.consentRefused"))}
                      >
                        {t("panel.MembershipRequests.refuse")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn btn-sm btn-success"
                        onClick={() => runAction(() => accept(req.id), t("panel.MembershipRequests.accepted"))}
                      >
                        {t("panel.MembershipRequests.accept")}
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => runAction(() => reject(req.id), t("panel.MembershipRequests.declined"))}
                      >
                        {t("panel.MembershipRequests.decline")}
                      </button>
                    </>
                  )}
                </RequestRow>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h5 className="card-title">{t("panel.MembershipRequests.requestsForTeamsYouManage")}</h5>
          {teamPending.length === 0 ? (
            <p className="text-muted mb-0">{t("panel.MembershipRequests.noPendingRequestsForYour")}</p>
          ) : (
            <ul className="list-group">
              {teamPending.map((req) => (
                <RequestRow key={req.id} req={req}>
                  <button
                    className="btn btn-sm btn-success"
                    disabled={req.target_consent === "pending"}
                    onClick={() => runAction(() => accept(req.id), t("panel.MembershipRequests.accepted"))}
                    title={req.target_consent === "pending" ? t("panel.MembershipRequests.waitingConsentFirst") : undefined}
                  >
                    {t("panel.MembershipRequests.accept")}
                  </button>
                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => runAction(() => reject(req.id), t("panel.MembershipRequests.rejected"))}
                  >
                    {t("panel.MembershipRequests.reject")}
                  </button>
                </RequestRow>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card shadow-card">
        <div className="card-body">
          <h5 className="card-title">{t("panel.MembershipRequests.sentByYou")}</h5>
          {outgoing.length === 0 ? (
            <p className="text-muted mb-0">{t("panel.MembershipRequests.youHavenTSentAny")}</p>
          ) : (
            <ul className="list-group">
              {outgoing.map((req) => (
                <RequestRow key={req.id} req={req}>
                  {req.status === "pending" && (
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => runAction(() => cancel(req.id), t("panel.MembershipRequests.cancelled"))}
                    >
                      {t("panel.MembershipRequests.cancel")}
                    </button>
                  )}
                </RequestRow>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
