// frontend/src/components/CompanyPaymentSettings.jsx
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

const PROVIDER_CREDENTIAL_FIELDS = {
  flow: [
    { key: "api_key", label: "API Key" },
    { key: "secret_key", label: "Secret Key" },
  ],
  stripe: [{ key: "secret_key", label: "Secret Key" }],
  transbank: [
    { key: "commerce_code", label: "Commerce Code" },
    { key: "api_key", label: "API Key" },
  ],
  mercadopago: [{ key: "access_token", label: "Access Token" }],
  // No credentials at all -- app.services.payments.demo.DemoProvider never leaves the app.
  demo: [],
};

export default function CompanyPaymentSettings({ companyId, token }) {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [provider, setProvider] = useState("demo");
  const [isSandbox, setIsSandbox] = useState(true);
  const [currency, setCurrency] = useState("CLP");
  const [credentialValues, setCredentialValues] = useState({});

  const loadAccounts = () => {
    if (!companyId || !token) return;
    setLoading(true);
    api
      .get(`/companies/${companyId}/payment-accounts`)
      .then((data) => {
        setAccounts(data);
        setError("");
      })
      .catch(() => setError(t("panel.CompanyPaymentSettings.couldNotLoadPaymentAccounts")))
      .finally(() => setLoading(false));
  };

  useEffect(loadAccounts, [companyId, token]);

  const handleCredentialChange = (key, value) => {
    setCredentialValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.post(`/companies/${companyId}/payment-accounts`, {
        provider,
        is_sandbox: provider === "demo" ? true : isSandbox,
        currency,
        credentials: credentialValues,
      });
      setCredentialValues({});
      loadAccounts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (accountId) => {
    setError("");
    try {
      await api.post(`/companies/${companyId}/payment-accounts/${accountId}/verify`);
      loadAccounts();
    } catch (err) {
      setError(err.message);
    }
  };

  const fields = PROVIDER_CREDENTIAL_FIELDS[provider] || [];

  return (
    <div className="card shadow-card mb-4">
      <div className="card-body">
        <h5 className="card-title mb-3">{t("panel.CompanyPaymentSettings.paymentAccounts")}</h5>
        <p className="text-muted small">
          {t("panel.CompanyPaymentSettings.thisCompanyIsItsOwn")}
        </p>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="text-center py-3">
            <div className="spinner-border spinner-border-sm" role="status" />
          </div>
        ) : (
          <table className="table table-sm">
            <thead>
              <tr>
                <th>{t("panel.CompanyPaymentSettings.provider")}</th>
                <th>{t("panel.CompanyPaymentSettings.mode")}</th>
                <th>{t("panel.CompanyPaymentSettings.currency")}</th>
                <th>{t("panel.CompanyPaymentSettings.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-muted">{t("panel.CompanyPaymentSettings.noPaymentAccountsConfiguredYet")}</td>
                </tr>
              )}
              {accounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="text-capitalize">{acc.provider}</td>
                  <td>{acc.is_sandbox ? t("panel.CompanyPaymentSettings.sandbox") : t("panel.CompanyPaymentSettings.production")}</td>
                  <td>{acc.currency}</td>
                  <td>
                    {acc.charges_enabled ? (
                      <span className="badge bg-success">{t("panel.CompanyPaymentSettings.chargesEnabled")}</span>
                    ) : (
                      <span className="badge bg-warning">{t("panel.CompanyPaymentSettings.notVerified")}</span>
                    )}
                  </td>
                  <td>
                    {!acc.charges_enabled && acc.is_sandbox && (
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => handleVerify(acc.id)}
                      >
                        {t("panel.CompanyPaymentSettings.verifySandbox")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        <h6 className="mb-3">{t("panel.CompanyPaymentSettings.addUpdateAProvider")}</h6>
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label">{t("panel.CompanyPaymentSettings.provider")}</label>
              <select
                className="form-select"
                value={provider}
                onChange={(e) => { setProvider(e.target.value); setCredentialValues({}); }}
              >
                <option value="demo">{t("panel.CompanyPaymentSettings.demoInstantNoSignup")}</option>
                <option value="flow">{t("panel.CompanyPaymentSettings.flow")}</option>
                <option value="stripe">{t("panel.CompanyPaymentSettings.stripe")}</option>
                <option value="transbank">{t("panel.CompanyPaymentSettings.transbank")}</option>
                <option value="mercadopago">{t("panel.CompanyPaymentSettings.mercadoPago")}</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">{t("panel.CompanyPaymentSettings.currency")}</label>
              <input
                className="form-control"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              />
            </div>
            {provider !== "demo" && (
              <div className="col-md-4 d-flex align-items-end">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="isSandbox"
                    checked={isSandbox}
                    onChange={(e) => setIsSandbox(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor="isSandbox">{t("panel.CompanyPaymentSettings.sandboxMode")}</label>
                </div>
              </div>
            )}

            {provider === "demo" && (
              <div className="col-12">
                <p className="text-muted small mb-0">
                  {t("panel.CompanyPaymentSettings.simulatesRealPaymentsEndTo")}
                </p>
              </div>
            )}

            {fields.map((f) => (
              <div className="col-md-6" key={f.key}>
                <label className="form-label">{f.label}</label>
                <input
                  type="password"
                  className="form-control"
                  value={credentialValues[f.key] || ""}
                  onChange={(e) => handleCredentialChange(f.key, e.target.value)}
                  required
                />
              </div>
            ))}
          </div>

          <button type="submit" className="btn btn-primary mt-3" disabled={saving}>
            {saving ? t("panel.CompanyPaymentSettings.saving") : t("panel.CompanyPaymentSettings.saveCredentials")}
          </button>
        </form>
      </div>
    </div>
  );
}
