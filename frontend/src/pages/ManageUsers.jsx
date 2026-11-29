import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

// Helper para normalizar roles
function normalizeRole(role) {
  switch (role) {
    case "admin":
      return "Admin";
    case "guide":
      return "Guide";
    case "client":
      return "Traveler";
    default:
      return role;
  }
}

export default function ManageUsers() {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState();
  const [refreshing, setRefreshing] = useState(false);
  const [isCompanyAdmin, setIsCompanyAdmin] = useState(false);

  // Verificar permisos - sólo admin y guide pueden acceder
  useEffect(() => {
    if (!user) return;
    if (user.role !== "admin" && user.role !== "guide") {
      navigate("/main");
    }
  }, [user, navigate]);

  // Company admins (commercial axis, company_members.is_admin) can also manage their own
  // company's members here, alongside platform admins.
  useEffect(() => {
    if (!user || user.role === "admin") return;
    api
      .get("/users/me/company-info")
      .then((info) => setIsCompanyAdmin(!!(info?.type === "company_member" && info?.is_admin)))
      .catch(() => setIsCompanyAdmin(false));
  }, [user]);

  const canManage = user?.role === "admin" || isCompanyAdmin;

  // Función para cargar usuarios - CORREGIDA con URLs completas
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      let endpoint = "/users";
      if (q.trim().length > 0) {
        endpoint += `?search=${encodeURIComponent(q.trim())}`;
      }

      const items = await api.get(endpoint);
      setUsers(Array.isArray(items) ? items : []);
    } catch (e) {
      setError(String(e.message || e));
      console.error("Error fetching users:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [q]);

  // Cargar usuarios cuando el componente se monta o cambian las dependencias
  useEffect(() => {
    if (user && (user.role === "admin" || user.role === "guide")) {
      fetchUsers();
    }
  }, [user, fetchUsers]);

  // Platform admins: activate/deactivate the user's platform account (users.is_active).
  const handleToggleActive = async (userId, currentActive) => {
    if (!window.confirm(currentActive ? t("panel.ManageUsers.confirmDeactivate") : t("panel.ManageUsers.confirmActivate"))) return;

    try {
      setRefreshing(true);
      await api.patch(`/users/${userId}`, { is_active: !currentActive });

      // Recargar la lista de usuarios
      await fetchUsers();
    } catch (e) {
      setError(String(e.message || e));
      setRefreshing(false);
    }
  };

  // Company admins: remove the person from THIS company (company_members.is_active) -- does not
  // touch their platform account. They stop appearing in this company-scoped list once removed.
  // PUT /companymembers/{id} requires position (no default), so it must be resent unchanged;
  // is_admin is resent too so removal doesn't silently reset a fellow admin's commercial role.
  const handleRemoveFromCompany = async (targetUser) => {
    if (!window.confirm(t("panel.ManageUsers.removeThisPersonFromThe"))) return;

    try {
      setRefreshing(true);
      await api.put(`/companymembers/${targetUser.company_member_id}`, {
        position: targetUser.company_position,
        is_admin: !!targetUser.is_company_admin,
        is_active: false,
      });

      await fetchUsers();
    } catch (e) {
      setError(String(e.message || e));
      setRefreshing(false);
    }
  };

  // Manejar asignación de roles
  const handleAssignRole = async (userId, newRole) => {
    if (!window.confirm(t("panel.ManageUsers.confirmRole", { role: t("panel.roles")?.[newRole] || newRole }))) return;
    
    try {
      setRefreshing(true);
      await api.post(`/roles/assign?userid=${userId}&role=${newRole}`);

      // Recargar la lista de usuarios
      await fetchUsers();
    } catch (e) {
      toast.error(t("panel.ManageUsers.roleError", { msg: e.message }));
      setError(String(e.message || e));
      setRefreshing(false);
    }
  };

  return (
    <div className="container py-4">
      <h2 className="text-h2 mb-3">{t("panel.ManageUsers.manageUsers")}</h2>
      <p className="mb-3">
        {user?.role === "admin"
          ? t("panel.ManageUsers.platformAdminsHelp")
          : isCompanyAdmin
          ? t("panel.ManageUsers.showingYourselfAndYourCompany") : t("panel.ManageUsers.showingYourselfAndYourCompany2")}
      </p>
      
      {/* Barra de búsqueda */}
      <div className="mb-4 d-flex gap-2 flex-wrap align-items-center">
        <input
          type="text"
          className="form-control"
          placeholder={t("panel.ManageUsers.searchByNameEmail")}
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => e.key === "Enter" && fetchUsers()}
          style={{ maxWidth: 340 }}
        />
        <button 
          className="btn btn-outline-primary" 
          onClick={fetchUsers} 
          disabled={loading || refreshing}
        >
          {loading || refreshing ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              {t("panel.ManageUsers.searching")}
            </>
          ) : (
            t("panel.ManageUsers.search")
          )}
        </button>
        <button 
          className="btn btn-outline-secondary" 
          onClick={() => {
            setQ("");
            setTimeout(() => fetchUsers(), 100);
          }}
          disabled={loading || refreshing}
        >
          {t("panel.ManageUsers.clear")}
        </button>
      </div>
      
      {/* Mensajes de error */}
      {error && (
        <div className="alert alert-danger d-flex align-items-center" role="alert">
          <i className="bi bi-exclamation-triangle-fill me-2"></i>
          <div style={{ whiteSpace: 'pre-wrap' }}>{error}</div>
        </div>
      )}
      
      {/* Estado de carga */}
      {loading && (
        <div className="text-center py-4">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">{t("panel.ManageUsers.loadingUsers")}</span>
          </div>
          <p className="text-muted mt-2">{t("panel.ManageUsers.loadingUsers")}</p>
        </div>
      )}
      
      {/* Sin resultados */}
      {!loading && users.length === 0 && !error && (
        <div className="text-center py-4">
          <p className="text-muted">{t("panel.ManageUsers.noUsersFound")}</p>
          {q && <p className="text-muted">{t("panel.ManageUsers.tryAdjustingYourSearchTerms")}</p>}
        </div>
      )}
      
      {/* Tabla de usuarios */}
      {!loading && users.length > 0 && (
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead className="table-light">
              <tr>
                <th>{t("panel.ManageUsers.displayName")}</th>
                <th>{t("panel.ManageUsers.email")}</th>
                <th>{t("panel.ManageUsers.role")}</th>
                <th>{t("panel.ManageUsers.status")}</th>
                <th>{t("panel.ManageUsers.firstLastName")}</th>
                <th>{t("panel.ManageUsers.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.display_name || u.displayname || "-"}</strong>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge ${
                      u.role === "admin" ? "bg-danger" : 
                      u.role === "guide" ? "bg-warning" : "bg-secondary"
                    }`}>
                      {t("panel.roles")?.[u.role] || u.role}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${u.is_active ? "bg-success" : "bg-danger"}`}>
                      {u.is_active ? t("panel.ManageUsers.active") : t("panel.ManageUsers.inactive")}
                    </span>
                  </td>
                  <td>
                    {u.first_name || u.firstname || "-"} {u.last_name || u.lastname || "-"}
                  </td>
                  <td>
                    {/* Platform admins: full control over role + platform account status. */}
                    {user?.role === "admin" && u.role !== "admin" && (
                      <div className="d-flex flex-column gap-2">
                        <select
                          className="form-select form-select-sm"
                          value={u.role}
                          onChange={(e) => handleAssignRole(u.id, e.target.value)}
                          disabled={refreshing}
                          title={t("panel.ManageUsers.changeUserRole")}
                        >
                          <option value="client">{t("panel.ManageUsers.traveler")}</option>
                          <option value="guide">{t("panel.ManageUsers.guide")}</option>
                          <option value="admin">{t("panel.ManageUsers.admin")}</option>
                        </select>

                        <button
                          className={`btn btn-sm ${u.is_active ? "btn-outline-warning" : "btn-outline-success"}`}
                          onClick={() => handleToggleActive(u.id, u.is_active)}
                          disabled={refreshing}
                          title={u.is_active ? t("panel.ManageUsers.deactivateUser") : t("panel.ManageUsers.activateUser")}
                        >
                          {refreshing ? (
                            <span className="spinner-border spinner-border-sm" role="status"></span>
                          ) : u.is_active ? (
                            t("panel.ManageUsers.deactivate")
                          ) : (
                            t("panel.ManageUsers.activate")
                          )}
                        </button>
                      </div>
                    )}

                    {/* Company admins: remove company-mates from the company. Never touches
                        platform role or platform account status -- see handleRemoveFromCompany. */}
                    {user?.role !== "admin" && isCompanyAdmin && u.id !== user?.id && u.company_member_id && (
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleRemoveFromCompany(u)}
                        disabled={refreshing}
                        title={t("panel.ManageUsers.removeFromCompany")}
                      >
                        {refreshing ? (
                          <span className="spinner-border spinner-border-sm" role="status"></span>
                        ) : (
                          t("panel.ManageUsers.removeFromCompany")
                        )}
                      </button>
                    )}

                    {!canManage && (
                      <span className="text-muted">{t("panel.ManageUsers.viewOnly")}</span>
                    )}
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