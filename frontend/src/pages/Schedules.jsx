import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import AssignmentsModal from "../components/AssignmentsModal";
import { useI18n } from "../i18n/I18nContext";

export default function Schedules() {
  const { t } = useI18n();
  const { token, user, loading } = useAuth();
  const [programSchedules, setProgramSchedules] = useState([]);
  const [activitySchedules, setActivitySchedules] = useState([]);
  const [error, setError] = useState("");
  const [staffingSchedule, setStaffingSchedule] = useState(null);

  const deduplicateById = (arr) => {
    const seen = new Set();
    return arr.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  };

  const fetchSchedules = async () => {
    try {
      const [progSchedulesData, actSchedulesData, allPrograms, allActivities] = await Promise.all([
        api.get(`/program-schedules/?mine_only=true`).catch(() => []),
        api.get(`/activity-schedules/?mine_only=true`).catch(() => []),
        api.get(`/programs/?mine_only=true`).catch(() => []),
        api.get(`/activities/?mine_only=true`).catch(() => []),
      ]);

      // Normalize Program Schedules
      const progNormalized = progSchedulesData.map((p) => {
        const program = allPrograms.find((pr) => pr.id === p.program_id);
        return {
          id: p.id,
          title: program?.title ?? "(no title)",
          start_time: p.start_time,
          end_time: p.end_time,
          max_participants: program?.max_participants ?? "-",
          bookings_count: p.bookings_count ?? 0,
          price: p.price ?? "-",
          updated_at: p.updated_at,
          status: p.status ?? "pending",
        };
      });

      // Normalize Activity Schedules (exclude those linked to a program)
      const actNormalized = actSchedulesData
        .filter((a) => !a.program_schedule_id) // FIX: remove program-linked activities
        .map((a) => {
          const activity = allActivities.find((ac) => ac.id === a.activity_id);

          return {
            id: a.id,
            relatedProgram: "-",
            title: activity?.title ?? "(no title)",
            start_time: a.start_time,
            end_time: a.end_time,
            max_participants: activity?.max_participants ?? "-",
            bookings_count: a.bookings_count ?? 0,
            price: a.price ?? "-",
            updated_at: a.updated_at,
            status: a.status ?? "pending",
            team_id: activity?.team_id ?? null,
            selling_company_id: a.selling_company_id ?? null,
          };
        });

      setProgramSchedules(deduplicateById(progNormalized));
      setActivitySchedules(deduplicateById(actNormalized));
    } catch (err) {
      console.error(err);
      setError(t("panel.Schedules.errorFetchingSchedules"));
    }
  };

  useEffect(() => {
    if (token) fetchSchedules();
  }, [token]);

  if (loading) return null;

  return (
    <div className="min-vh-100 d-flex flex-column bg-surface-light">
      <main className="flex-grow-1 container-lg px-3 py-4">
        <div className="d-flex justify-content-between align-items-center mb-1">
          <h2 className="text-h1">{t("panel.Schedules.schedules")}</h2>
        </div>
        <p className="text-muted mb-4">{t("panel.Schedules.showingSchedulesCreatedByYour")}</p>

        {error && <p className="text-state-danger">{error}</p>}

        {/* Program Schedules */}
        <h3 className="mt-4">{t("panel.Schedules.programSchedules")}</h3>
        <div className="table-responsive mb-5">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th>{t("panel.Schedules.title")}</th>
                <th>{t("panel.Schedules.start")}</th>
                <th>{t("panel.Schedules.end")}</th>
                <th>{t("panel.Schedules.maxParticipants")}</th>
                <th>{t("panel.Schedules.bookings")}</th>
                <th>{t("panel.Schedules.price")}</th>
                <th>{t("panel.Schedules.updated")}</th>
                <th>{t("panel.Schedules.status")}</th>
              </tr>
            </thead>
            <tbody>
              {programSchedules.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center">{t("panel.Schedules.noProgramSchedulesFound")}</td>
                </tr>
              ) : (
                programSchedules.map((p) => (
                  <tr key={p.id}>
                    <td>{p.title}</td>
                    <td>{new Date(p.start_time).toLocaleString()}</td>
                    <td>{new Date(p.end_time).toLocaleString()}</td>
                    <td>{p.max_participants}</td>
                    <td>{p.bookings_count}</td>
                    <td>{p.price ? `$${p.price}` : "-"}</td>
                    <td>{p.updated_at ? new Date(p.updated_at).toLocaleString() : "-"}</td>
                    <td>{(t("panel.status")?.[p.status] || p.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Activity Schedules */}
        <h3 className="mt-4">{t("panel.Schedules.activitySchedules")}</h3>
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th>{t("panel.Schedules.relatedProgram")}</th>
                <th>{t("panel.Schedules.title")}</th>
                <th>{t("panel.Schedules.start")}</th>
                <th>{t("panel.Schedules.end")}</th>
                <th>{t("panel.Schedules.maxParticipants")}</th>
                <th>{t("panel.Schedules.bookings")}</th>
                <th>{t("panel.Schedules.price")}</th>
                <th>{t("panel.Schedules.updated")}</th>
                <th>{t("panel.Schedules.status")}</th>
                {user?.role !== "client" && <th>{t("panel.Schedules.staffing")}</th>}
              </tr>
            </thead>
            <tbody>
              {activitySchedules.length === 0 ? (
                <tr>
                  <td colSpan={user?.role !== "client" ? 10 : 9} className="text-center">{t("panel.Schedules.noActivitySchedulesFound")}</td>
                </tr>
              ) : (
                activitySchedules.map((a) => (
                  <tr key={a.id}>
                    <td>{a.relatedProgram}</td>
                    <td>{a.title}</td>
                    <td>{new Date(a.start_time).toLocaleString()}</td>
                    <td>{new Date(a.end_time).toLocaleString()}</td>
                    <td>{a.max_participants}</td>
                    <td>{a.bookings_count}</td>
                    <td>{a.price ? `$${a.price}` : "-"}</td>
                    <td>{a.updated_at ? new Date(a.updated_at).toLocaleString() : "-"}</td>
                    <td>{(t("panel.status")?.[a.status] || a.status)}</td>
                    {user?.role !== "client" && (
                      <td>
                        {a.team_id && a.selling_company_id ? (
                          <button className="btn btn-sm btn-outline-primary" onClick={() => setStaffingSchedule(a)}>
                            {t("panel.Schedules.staff")}
                          </button>
                        ) : (
                          <span className="text-muted small">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      {staffingSchedule && (
        <AssignmentsModal schedule={staffingSchedule} onClose={() => setStaffingSchedule(null)} />
      )}
    </div>
  );
}
