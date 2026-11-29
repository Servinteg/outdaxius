// frontend/src/pages/CompanyDashboard.jsx
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCompany } from "../hooks/useCompany";
import InviteGuideModal from "../components/InviteGuideModal";
import CompanyPaymentSettings from "../components/CompanyPaymentSettings";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

// Cascading hierarchy, lower number = more power (see app/core/permissions.py).

export default function CompanyDashboard() {
  const { t } = useI18n();
  const { companyId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const toast = useToast();
  const {
    company,
    license,
    members,
    invitations,
    loading,
    error,
    createInvitation,
    removeMember,
  } = useCompany(companyId);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [actionError, setActionError] = useState("");
  
  // Teams state
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDescription, setNewTeamDescription] = useState("");
  const [teamsError, setTeamsError] = useState("");
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [loadingTeamMembers, setLoadingTeamMembers] = useState(false);
  
  // Add member modal
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [selectedMemberToAdd, setSelectedMemberToAdd] = useState("");

  // Invite an outside guide (not yet a company member) to this team via membership_requests
  const [showInviteExternalModal, setShowInviteExternalModal] = useState(false);
  const [inviteExternalEmail, setInviteExternalEmail] = useState("");
  const [inviteExternalLevel, setInviteExternalLevel] = useState(4);
  const [inviteExternalMessage, setInviteExternalMessage] = useState("");
  const [invitingExternal, setInvitingExternal] = useState(false);

  const [limitsData, setLimitsData] = useState(null);

  const isAdmin = members.some(
    (m) => m.userid === user?.id && m.is_admin && m.is_active
  );

  // Load teams
  useEffect(() => {
    if (!companyId || !token) return;
    api
      .get(`/companies/${companyId}/teams`)
      .then(setTeams)
      .catch((err) => {
        console.error("Error loading teams:", err);
        setTeams([]);
      });
  }, [companyId, token, creatingTeam]);

  // Load team members when team is selected
  useEffect(() => {
    if (!selectedTeam || !token) return;

    setLoadingTeamMembers(true);
    api
      .get(`/companies/${companyId}/teams/${selectedTeam.id}/members`)
      .then(setTeamMembers)
      .catch((err) => {
        console.error("Error loading team members:", err);
        setTeamMembers([]);
      })
      .finally(() => setLoadingTeamMembers(false));
  }, [selectedTeam, companyId, token]);

  useEffect(() => {
    if (companyId) localStorage.setItem("activeCompanyId", companyId);
  }, [companyId]);

  useEffect(() => {
    if (!companyId || !token) return;
    api
      .get(`/companies/${companyId}/limits`)
      .then(setLimitsData)
      .catch(() => setLimitsData(null));
  }, [companyId, token]);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setTeamsError("");
    if (!newTeamName.trim()) {
      setTeamsError(t("panel.CompanyDashboard.teamNameRequired"));
      return;
    }
    setCreatingTeam(true);
    try {
      const newTeam = await api.post(`/companies/${companyId}/teams`, {
        name: newTeamName,
        description: newTeamDescription || null,
      });
      setTeams(prev => [...prev, newTeam]);
      setNewTeamName("");
      setNewTeamDescription("");
    } catch (e) {
      setTeamsError(e.message);
    } finally {
      setCreatingTeam(false);
    }
  };

  const handleAddMember = async () => {
    if (!selectedMemberToAdd) return;
    
    try {
      await api.post(`/companies/${companyId}/teams/${selectedTeam.id}/members`, {
        user_id: selectedMemberToAdd,
      });

      // Reload team members
      const updatedMembers = await api
        .get(`/companies/${companyId}/teams/${selectedTeam.id}/members`)
        .catch(() => null);
      if (updatedMembers) setTeamMembers(updatedMembers);

      setShowAddMemberModal(false);
      setSelectedMemberToAdd("");
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (!window.confirm(t("panel.CompanyDashboard.removeThisMemberFromThe"))) return;
    
    try {
      await api.delete(`/companies/${companyId}/teams/${selectedTeam.id}/members/${memberId}`);

      // Update local state
      setTeamMembers(prev => prev.filter(m => m.id !== memberId));
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    }
  };

  const handleInviteExternal = async () => {
    if (!inviteExternalEmail.trim() || !selectedTeam) return;
    setInvitingExternal(true);
    try {
      await api.post("/membership-requests/invite", {
        team_id: selectedTeam.id,
        target_email: inviteExternalEmail.trim(),
        offered_level: Number(inviteExternalLevel),
        message: inviteExternalMessage.trim() || null,
      });
      toast.success(t("panel.CompanyDashboard.invitationSentTo", { email: inviteExternalEmail.trim() }));
      setShowInviteExternalModal(false);
      setInviteExternalEmail("");
      setInviteExternalLevel(4);
      setInviteExternalMessage("");
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    } finally {
      setInvitingExternal(false);
    }
  };

  const handleRoleChange = async (memberId, newRoleLevel) => {
    const roleLevel = Number(newRoleLevel);
    try {
      await api.patch(`/companies/${companyId}/teams/${selectedTeam.id}/members/${memberId}/role`, {
        role_level: roleLevel,
      });

      // Update local state
      setTeamMembers(prev =>
        prev.map(m => (m.id === memberId ? { ...m, role_level: roleLevel } : m))
      );
    } catch (err) {
      toast.error(`Error: ${err.message}`);
    }
  };

  const handleInvite = async (email, expiresInDays) => {
    try {
      await createInvitation(email, expiresInDays);
      setShowInviteModal(false);
      setActionError("");
    } catch (err) {
      throw err;
    }
  };

  const handleRemoveCompanyMember = async (userId) => {
    if (!window.confirm(t("panel.CompanyDashboard.areYouSureYouWant"))) return;
    try {
      await removeMember(userId);
      setActionError("");
    } catch (err) {
      setActionError(err.message);
    }
  };

  // Available guides for adding to team (must hold the guide role, be active,
  // and not already be in the selected team)
  const availableGuides = members.filter(
    m => m.is_active &&
    m.user_role === "guide" &&
    !teamMembers.some(tm => tm.user_id === m.userid)
  );

  if (loading) {
    return (
      <div className="container py-4">
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">{t("panel.CompanyDashboard.loading")}</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      {/* Company Header */}
      <div className="card shadow-card mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start">
            <div>
              <h2 className="text-h2 mb-2">{company?.name}</h2>
              <p className="text-muted mb-0">{company?.description}</p>
            </div>
            {isAdmin && (
              <button
                className="btn btn-outline-primary"
                onClick={() => navigate(`/main/${user.email}/company/${companyId}/edit`)}
              >
                {t("panel.CompanyDashboard.editCompany")}
              </button>
            )}
          </div>

          {/* License Info */}
          {license && (
            <div className="mt-3 p-3 bg-light rounded">
              <h6 className="fw-semibold mb-2">{t("panel.CompanyDashboard.licenseInformation")}</h6>
              <div className="row g-3">
                <div className="col-md-3">
                  <div className="small text-muted">{t("panel.CompanyDashboard.tier")}</div>
                  <div className="fw-semibold text-capitalize">{license.tier}</div>
                </div>
                <div className="col-md-3">
                  <div className="small text-muted">{t("panel.CompanyDashboard.guides")}</div>
                  <div className="fw-semibold">
                    {license.current_guides} / {license.max_guides || '∞'}
                  </div>
                </div>
                <div className="col-md-3">
                  <div className="small text-muted">{t("panel.CompanyDashboard.status")}</div>
                  <div className={`badge ${license.can_add_guides ? 'bg-success' : 'bg-warning'}`}>
                    {license.can_add_guides ? 'Can Add Guides' : 'Limit Reached'}
                  </div>
                </div>
                {license.expires_at && (
                  <div className="col-md-3">
                    <div className="small text-muted">{t("panel.CompanyDashboard.expires")}</div>
                    <div className="fw-semibold">
                      {new Date(license.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {limitsData && (
            <div className="card shadow-card mb-4">
              <div className="card-header">
                <h5 className="mb-0">Freeware Limits (Tier: {limitsData.tier})</h5>
              </div>
              <div className="card-body">
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t("panel.CompanyDashboard.metric")}</th>
                        <th>{t("panel.CompanyDashboard.usage")}</th>
                        <th>{t("panel.CompanyDashboard.limit")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{t("panel.CompanyDashboard.guides")}</td>
                        <td>{license?.current_guides ?? "-"}</td>
                        <td>{limitsData.limits.guides_max ?? "∞"}</td>
                      </tr>
                      <tr>
                        <td>{t("panel.CompanyDashboard.totalActivitiesHistorical")}</td>
                        <td>{limitsData.usage_historical.activities}</td>
                        <td>{limitsData.limits.max_activities ?? "∞"}</td>
                      </tr>
                      <tr>
                        <td>{t("panel.CompanyDashboard.totalProgramsHistorical")}</td>
                        <td>{limitsData.usage_historical.programs}</td>
                        <td>{limitsData.limits.max_programs ?? "∞"}</td>
                      </tr>
                      <tr>
                        <td>{t("panel.CompanyDashboard.totalSchedulesHistorical")}</td>
                        <td>{limitsData.usage_historical.schedules_total}</td>
                        <td>{limitsData.limits.max_schedules_total ?? "∞"}</td>
                      </tr>
                      <tr>
                        <td>{t("panel.CompanyDashboard.monthlyBookingsCurrentMonth")}</td>
                        <td>{limitsData.usage_current_month.bookings}</td>
                        <td>{limitsData.limits.max_monthly_bookings ?? "∞"}</td>
                      </tr>
                      <tr>
                        <td>{t("panel.CompanyDashboard.monthlyParticipantsCurrentMonth")}</td>
                        <td>{limitsData.usage_current_month.participants}</td>
                        <td>{limitsData.limits.max_monthly_participants ?? "∞"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <small className="text-muted">{t("panel.CompanyDashboard.historicalUsageIncludesExMembers")}</small>
              </div>
            </div>
          )}

      {actionError && (
        <div className="alert alert-danger alert-dismissible">
          {actionError}
          <button type="button" className="btn-close" onClick={() => setActionError("")}></button>
        </div>
      )}

      {/* Teams Section */}
      <div className="card shadow-card mb-4">
        <div className="card-body">
          <h4 className="mb-3">{t("panel.CompanyDashboard.teams")}</h4>
          
          {isAdmin && (
            <form onSubmit={handleCreateTeam} className="mb-3">
              <div className="row g-2">
                <div className="col-md-4">
                  <input
                    className="form-control"
                    value={newTeamName}
                    onChange={e => setNewTeamName(e.target.value)}
                    placeholder={t("panel.CompanyDashboard.teamName")}
                    disabled={creatingTeam}
                  />
                </div>
                <div className="col-md-5">
                  <input
                    className="form-control"
                    value={newTeamDescription}
                    onChange={e => setNewTeamDescription(e.target.value)}
                    placeholder={t("panel.CompanyDashboard.descriptionOptional")}
                    disabled={creatingTeam}
                  />
                </div>
                <div className="col-md-3">
                  <button type="submit" className="btn btn-primary w-100" disabled={creatingTeam}>
                    {creatingTeam ? t("panel.CompanyDashboard.creating") : t("panel.CompanyDashboard.createTeam")}
                  </button>
                </div>
              </div>
              {teamsError && <div className="alert alert-danger mt-2 mb-0">{teamsError}</div>}
            </form>
          )}

          <div className="row">
            {/* Teams List */}
            <div className="col-md-4">
              <div className="list-group">
                {teams.length === 0 && (
                  <div className="list-group-item">{t("panel.CompanyDashboard.noTeamsCreatedYet")}</div>
                )}
                {teams.map(team => (
                  <button
                    key={team.id}
                    type="button"
                    className={`list-group-item list-group-item-action ${
                      selectedTeam?.id === team.id ? 'active' : ''
                    }`}
                    onClick={() => setSelectedTeam(team)}
                  >
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <strong>{team.name}</strong>
                        {team.description && (
                          <div className="small text-muted">{team.description}</div>
                        )}
                      </div>
                      <span className="badge bg-secondary">{team.member_count || 0}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Team Members */}
            <div className="col-md-8">
              {selectedTeam ? (
                <>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="mb-0">Members of {selectedTeam.name}</h5>
                    {isAdmin && (
                      <div className="d-flex gap-2">
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => setShowInviteExternalModal(true)}
                        >
                          + {t("panel.CompanyDashboard.inviteExternalGuide")}
                        </button>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => setShowAddMemberModal(true)}
                          disabled={availableGuides.length === 0}
                        >
                          + {t("panel.CompanyDashboard.addMember")}
                        </button>
                      </div>
                    )}
                  </div>

                  {loadingTeamMembers ? (
                    <div className="text-center py-4">
                      <div className="spinner-border spinner-border-sm" role="status"></div>
                    </div>
                  ) : teamMembers.length === 0 ? (
                    <p className="text-muted">{t("panel.CompanyDashboard.noMembersInThisTeam")}</p>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover">
                        <thead>
                          <tr>
                            <th>{t("panel.CompanyDashboard.name")}</th>
                            <th>{t("panel.CompanyDashboard.email")}</th>
                            <th>{t("panel.CompanyDashboard.role")}</th>
                            {isAdmin && <th>{t("panel.CompanyDashboard.actions")}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {teamMembers.map(member => (
                            <tr key={member.id}>
                              <td>{member.user_name || '-'}</td>
                              <td>{member.user_email}</td>
                              <td>
                                {isAdmin ? (
                                  <select
                                    className="form-select form-select-sm"
                                    value={member.role_level}
                                    onChange={(e) => handleRoleChange(member.id, e.target.value)}
>
<option value={1}>{t("panel.roleLevels.1")}</option>
<option value={2}>{t("panel.roleLevels.2")}</option>
<option value={3}>{t("panel.roleLevels.3")}</option>
<option value={4}>{t("panel.roleLevels.4")}</option>
</select>
) : (
<span className="badge bg-secondary">{t("panel.roleLevels")?.[member.role_level] || member.role_level}</span>
)}
</td>
{isAdmin && (
<td>
<button
className="btn btn-sm btn-outline-danger"
onClick={() => handleRemoveMember(member.id)}
>
{t("panel.CompanyDashboard.remove")}
</button>
</td>
)}
</tr>
))}
</tbody>
</table>
</div>
)}
</>
) : (
<div className="text-center text-muted py-5">
{t("panel.CompanyDashboard.selectATeamToView")}
</div>
)}
</div>
</div>
</div>
</div>
  {/* Company Members */}
  <div className="card shadow-card mb-4">
    <div className="card-header d-flex justify-content-between align-items-center">
      <h5 className="mb-0">Company Members ({members.length})</h5>
      {isAdmin && license?.can_add_guides && (
        <button className="btn btn-primary btn-sm" onClick={() => setShowInviteModal(true)}>
          + {t("panel.CompanyDashboard.inviteGuide")}
        </button>
      )}
    </div>
    <div className="card-body">
      <div className="table-responsive">
        <table className="table table-hover">
          <thead>
            <tr>
              <th>{t("panel.CompanyDashboard.user")}</th>
              <th>{t("panel.CompanyDashboard.position")}</th>
              <th>{t("panel.CompanyDashboard.admin")}</th>
              {isAdmin && <th>{t("panel.CompanyDashboard.actions")}</th>}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.userid}>
                <td>{m.user_display_name || m.user_full_name || m.user?.display_name}</td>
                <td>{m.position}</td>
                <td>
                  {m.is_admin ? (
                    <span className="badge bg-primary">{t("panel.CompanyDashboard.admin")}</span>
                  ) : (
                    <span className="badge bg-secondary">{t("panel.CompanyDashboard.member")}</span>
                  )}
                </td>
                {isAdmin && (
                  <td>
                    {m.userid !== user?.id && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRemoveCompanyMember(m.userid)}
                      >
                        {t("panel.CompanyDashboard.remove")}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  {/* Pending Invitations */}
  {isAdmin && invitations.length > 0 && (
    <div className="card shadow-card">
      <div className="card-header">
        <h5 className="mb-0">{t("panel.CompanyDashboard.pendingInvitations")}</h5>
      </div>
      <div className="card-body">
        <div className="table-responsive">
          <table className="table table-hover">
            <thead>
              <tr>
                <th>{t("panel.CompanyDashboard.email")}</th>
                <th>{t("panel.CompanyDashboard.status")}</th>
                <th>{t("panel.CompanyDashboard.created")}</th>
                <th>{t("panel.CompanyDashboard.expires")}</th>
              </tr>
            </thead>
            <tbody>
              {invitations
                .filter((inv) => inv.status === 'pending')
                .map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.invited_email}</td>
                    <td><span className="badge bg-warning">{t("panel.CompanyDashboard.pending")}</span></td>
                    <td>{new Date(inv.created_at).toLocaleDateString()}</td>
                    <td>{new Date(inv.expires_at).toLocaleDateString()}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )}

  {isAdmin && <CompanyPaymentSettings companyId={companyId} token={token} />}

  {/* Invite Modal */}
  {showInviteModal && (
    <InviteGuideModal
      companyId={companyId}
      onClose={() => setShowInviteModal(false)}
      onSuccess={() => {
        setShowInviteModal(false);
        window.location.reload();
      }}
    />
  )}

{/* Add Member Modal */}
{showAddMemberModal && (
  <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
    <div className="modal-dialog">
      <div className="modal-content">
        <div className="modal-header">
          <h5 className="modal-title">Add Member to {selectedTeam.name}</h5>
          <button className="btn-close" onClick={() => setShowAddMemberModal(false)}></button>
        </div>
        <div className="modal-body">
          <select
            className="form-select"
            value={selectedMemberToAdd}
            onChange={(e) => setSelectedMemberToAdd(e.target.value)}
          >
            <option value="">{t("panel.CompanyDashboard.selectAGuide")}</option>
            {availableGuides.map(guide => (
              <option key={guide.userid} value={guide.userid}>
                {/* 🔥 CAMBIO: Mostrar display_name en el dropdown */}
                {guide.user_display_name || 
                 guide.user_full_name || 
                 guide.user?.display_name || 
                 guide.user_email || 
                 guide.user?.email || 
                 guide.userid}
              </option>
            ))}
          </select>
          {availableGuides.length === 0 && (
            <div className="alert alert-info mt-2">
              {t("panel.CompanyDashboard.allCompanyGuidesAreAlready")}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setShowAddMemberModal(false)}>
            {t("panel.CompanyDashboard.cancel")}
          </button>
          <button
            className="btn btn-primary"
            onClick={handleAddMember}
            disabled={!selectedMemberToAdd}
          >
            {t("panel.CompanyDashboard.addMember")}
          </button>
        </div>
      </div>
    </div>
  </div>
)}

{/* Invite External Guide Modal */}
{showInviteExternalModal && (
  <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
    <div className="modal-dialog">
      <div className="modal-content">
        <div className="modal-header">
          <h5 className="modal-title">Invite external guide to {selectedTeam?.name}</h5>
          <button className="btn-close" onClick={() => setShowInviteExternalModal(false)}></button>
        </div>
        <div className="modal-body">
          <p className="text-muted small">
            {t("panel.CompanyDashboard.inviteExternalHelp")}
          </p>
          <div className="mb-2">
            <label className="form-label small">{t("panel.CompanyDashboard.guideEmail")}</label>
            <input
              type="email"
              className="form-control"
              value={inviteExternalEmail}
              onChange={(e) => setInviteExternalEmail(e.target.value)}
              placeholder={t("panel.CompanyDashboard.guideExampleCom")}
            />
          </div>
          <div className="mb-2">
            <label className="form-label small">{t("panel.CompanyDashboard.roleLevel")}</label>
            <select
              className="form-select"
              value={inviteExternalLevel}
              onChange={(e) => setInviteExternalLevel(e.target.value)}
            >
              <option value={1}>{t("panel.roleLevels.1")}</option>
              <option value={2}>{t("panel.roleLevels.2")}</option>
              <option value={3}>{t("panel.roleLevels.3")}</option>
              <option value={4}>{t("panel.roleLevels.4")}</option>
            </select>
          </div>
          <div className="mb-2">
            <label className="form-label small">{t("panel.CompanyDashboard.messageOptional")}</label>
            <textarea
              className="form-control"
              rows={2}
              value={inviteExternalMessage}
              onChange={(e) => setInviteExternalMessage(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setShowInviteExternalModal(false)}>
            {t("panel.CompanyDashboard.cancel")}
          </button>
          <button
            className="btn btn-primary"
            onClick={handleInviteExternal}
            disabled={invitingExternal || !inviteExternalEmail.trim()}
          >
            {invitingExternal ? t("panel.CompanyDashboard.sending") : t("panel.CompanyDashboard.sendInvitation")}
          </button>
        </div>
      </div>
    </div>
  </div>
)}
</div>
);
}
