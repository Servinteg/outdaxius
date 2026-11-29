// frontend/src/components/InviteGuideModal.jsx

import { useState } from "react";
import { api } from "../lib/api";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n/I18nContext";

export default function InviteGuideModal({ companyId, onClose, onSuccess }) {
  const { t } = useI18n();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [expires, setExpires] = useState(7);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const invitation = await api.post(`/companies/${companyId}/invitations`, {
        invited_email: email,
        expires_in_days: expires,
      });

      // Show success with invitation link
      const link = `${window.location.origin}/accept-invitation?code=${invitation.code}`;

      toast.success(t("panel.InviteGuideModal.createdLink", { link }), { duration: 10000 });

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">{t("panel.InviteGuideModal.inviteGuideToCompany")}</h5>
            <button className="btn-close" onClick={onClose}></button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && (
                <div className="alert alert-danger">{error}</div>
              )}

              <div className="mb-3">
                <label className="form-label">{t("panel.InviteGuideModal.guideEmail")}</label>
                <input
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("panel.InviteGuideModal.guideExampleCom")}
                  required
                />
                <div className="form-text">
                  The guide must have an account with role "guide"
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label">{t("panel.InviteGuideModal.expiresIn")}</label>
                <select
                  className="form-select"
                  value={expires}
                  onChange={(e) => setExpires(Number(e.target.value))}
                >
                  <option value={3}>{t("panel.InviteGuideModal.n3Days")}</option>
                  <option value={7}>{t("panel.InviteGuideModal.n7DaysRecommended")}</option>
                  <option value={14}>{t("panel.InviteGuideModal.n14Days")}</option>
                  <option value={30}>{t("panel.InviteGuideModal.n30Days")}</option>
                </select>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={loading}
              >
                {t("panel.InviteGuideModal.cancel")}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? t("panel.InviteGuideModal.creating") : t("panel.InviteGuideModal.sendInvitation")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}