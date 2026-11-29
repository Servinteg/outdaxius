// frontend/src/pages/ViewActivityModal.jsx
import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, ApiError } from "../lib/api";
import CancellationRateBadge from "../components/CancellationRateBadge";
import { useI18n } from "../i18n/I18nContext";

export default function ViewActivityModal({
  activity: activityProp,
  activityId,
  onClose,
  hideBookings = false,
}) {
  const { t, fmtDateTime } = useI18n();
  const { token, user } = useAuth();
  const toast = useToast();

  const [activity, setActivity] = useState(activityProp || null);
  const [schedules, setSchedules] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [error, setError] = useState("");

  const BLANK = {
    first_name: "",
    last_name: "",
    id_type: "national_id",
    id_number: "",
    birth_date: "",
  };
  const [participants, setParticipants] = useState([{ ...BLANK }]);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [thirdParty, setThirdParty] = useState(false);
  const guideIdsRef = useRef({ national_id: "", passport_number: "" });
  const normId = (s) => String(s || "").replace(/[\s.\-]/g, "").toUpperCase();
  const prefilledRef = useRef(false);

  const fetchMe = async () => {
    if (!token) return null;
    let me;
    try {
      me = await api.get(`/users/me`);
    } catch {
      return null;
    }
    guideIdsRef.current = {
      national_id: me?.national_id || "",
      passport_number: me?.passport_number || "",
    };
    return me;
  };

  const prefillFromMe = async () => {
    if (prefilledRef.current || thirdParty) return;
    const me = await fetchMe();
    if (!me) return;
    const idType = me.national_id
      ? "national_id"
      : me.passport_number
      ? "passport"
      : "national_id";
    const idNum = me.national_id || me.passport_number || "";
    const birth =
      typeof me.birth_date === "string"
        ? me.birth_date.split("T")[0]
        : me.birth_date || "";
    setParticipants([
      {
        first_name: me.first_name || "",
        last_name: me.last_name || "",
        id_type: idType,
        id_number: idNum,
        birth_date: birth,
      },
    ]);
    prefilledRef.current = true;
  };

  const handleSelectSchedule = async (s) => {
    setSelectedSchedule(s);
    prefilledRef.current = false;
    await prefillFromMe();
  };

  useEffect(() => {
    if (!selectedSchedule || prefilledRef.current) return;
    prefillFromMe();
  }, [selectedSchedule]);

  useEffect(() => {
    if (activity || !activityId) return;
    setLoadingActivity(true);
    api
      .get(`/activities/${activityId}`, { skipAuth: !token })
      .then((a) => setActivity(a || null))
      .catch(() => setError(t("view.loadActivityError")))
      .finally(() => setLoadingActivity(false));
  }, [activity, activityId, token]);

  useEffect(() => {
    if (hideBookings || !activity?.id) return;
    setLoadingSchedules(true);
    api
      .get(`/activity-schedules/?activity_id=${activity.id}`, { skipAuth: !token })
      .then((rows) => {
        const arr = Array.isArray(rows) ? rows : [];
        const clean = arr
          .filter((s) => !s.program_schedule_id && !s.program_id)
          .filter((s, i, a) => a.findIndex((x) => x.id === s.id) === i);
        setSchedules(clean);
      })
      .catch(() => setSchedules([]))
      .finally(() => setLoadingSchedules(false));
  }, [activity?.id, token, hideBookings]);

  const gallery = Array.isArray(activity?.gallery) ? activity.gallery : [];
  const normalized = gallery
    .map((g, i) =>
      typeof g === "string"
        ? { url: g, tag: "", position: i }
        : {
            url: g?.url,
            tag: g?.tag || "",
            position:
              Number.isFinite(Number(g?.position)) ? Number(g.position) : i,
          }
    )
    .filter((x) => !!x.url)
    .sort((a, b) => a.position - b.position);

  const [centerIdx, setCenterIdx] = useState(0);
  useEffect(() => {
    const idx0 = normalized.findIndex((x) => x.position === 0);
    setCenterIdx(idx0 >= 0 ? idx0 : 0);
  }, [activity?.id, activity?.gallery]);

  const n = normalized.length;
  const leftIdx = n ? (centerIdx - 1 + n) % n : 0;
  const rightIdx = n ? (centerIdx + 1) % n : 0;
  const prev = () => n && setCenterIdx((i) => (i - 1 + n) % n);
  const next = () => n && setCenterIdx((i) => (i + 1) % n);

  const addPassenger = () =>
    setParticipants((p) => [...p, { ...BLANK }]);
  const removePassenger = (i) =>
    setParticipants((p) => p.filter((_, idx) => idx !== i));
  const setP = (i, k, v) =>
    setParticipants((p) => p.map((row, idx) => (idx === i ? { ...row, [k]: v } : row)));

  const isOwner =
    !!user?.id &&
    (activity?.creator_id === user?.id ||
      activity?.creator?.id === user?.id ||
      activity?.creator?.email === user?.email);
  const canBook = !hideBookings && !isOwner;

  const resetSelection = () => {
    setSelectedSchedule(null);
    setParticipants([{ ...BLANK }]);
    prefilledRef.current = false;
  };

  return (
    <div
      className="modal show d-block"
      style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-modal rounded-xl2">
          <div className="modal-header">
            <h2 className="text-h2 mb-0">
              {loadingActivity ? t("common.loading") : activity?.title || t("catalog.activity")}
            </h2>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="modal-body">
            {error && <p className="text-state-danger">{error}</p>}
            {activity?.description && <p className="mb-2">{activity.description}</p>}

            {/* 🔥 RESPONSIVE: Info Grid */}
            <div className="row g-2 mb-3">
              <div className="col-12 col-sm-6">
                <strong>{t("view.type")}</strong> {activity?.type?.type_name || "—"}
              </div>
              {activity?.location?.display_name && (
                <div className="col-12 col-sm-6">
                  <strong>{t("view.location")}</strong> {activity.location.display_name}
                </div>
              )}
            </div>

            {/* 🔥 RESPONSIVE: Gallery */}
            {n > 0 && (
              <div className="mb-3">
                <div className="position-relative" style={{ width: "100%" }}>
                  <div className="d-flex flex-column flex-md-row justify-content-center align-items-center gap-2 gap-md-3" style={{ userSelect: "none" }}>
                    {n > 1 && (
                      <img
                        src={normalized[leftIdx].url}
                        alt={normalized[leftIdx].tag || "left"}
                        onClick={prev}
                        className="d-none d-md-block"
                        style={{ width: 180, height: 120, objectFit: "cover", borderRadius: 12, opacity: 0.85, cursor: "pointer" }}
                      />
                    )}
                    <div className="position-relative w-100" style={{ maxWidth: 480 }}>
                      <img
                        src={normalized[centerIdx].url}
                        alt={normalized[centerIdx].tag || "center"}
                        className="w-100"
                        style={{ height: 220, objectFit: "cover", borderRadius: 16, boxShadow: "0 8px 24px rgba(0,0,0,0.25)" }}
                      />
                      {normalized[centerIdx].position === 0 && (
                        <span className="badge bg-light text-dark position-absolute" style={{ top: 8, left: 8 }}>
                          {t("view.cover")}
                        </span>
                      )}
                    </div>
                    {n > 1 && (
                      <img
                        src={normalized[rightIdx].url}
                        alt={normalized[rightIdx].tag || "right"}
                        onClick={next}
                        className="d-none d-md-block"
                        style={{ width: 180, height: 120, objectFit: "cover", borderRadius: 12, opacity: 0.85, cursor: "pointer" }}
                      />
                    )}
                  </div>
                  {n > 1 && (
                    <>
                      <button type="button" className="btn btn-light position-absolute top-50 start-0 translate-middle-y" onClick={prev} aria-label={t("common.prev")}>
                        ‹
                      </button>
                      <button type="button" className="btn btn-light position-absolute top-50 end-0 translate-middle-y" onClick={next} aria-label={t("common.next")}>
                        ›
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {!hideBookings && (
              <>
                <h4 className="mt-3">{t("view.availableSchedules")}</h4>
                {loadingSchedules ? (
                  <p>{t("common.loading")}</p>
                ) : schedules.length === 0 ? (
                  <p>{t("view.noSchedules")}</p>
                ) : (
                  <ul className="list-group">
                    {schedules.map((s) => (
                      <li
                        key={s.id}
                        className="list-group-item d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"
                      >
                        <span className="flex-grow-1">
                          {fmtDateTime(s.start_time)} – {fmtDateTime(s.end_time)}
                          {s.price ? ` | $${s.price}` : ""}
                        </span>
                        {canBook && (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => handleSelectSchedule(s)}
                            type="button"
                          >
                            {t("common.select")}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {canBook && selectedSchedule && (
                  <div className="card mt-3 p-3">
                    <h5 className="mb-2">{t("view.passengerData")}</h5>
                    {user?.role === "guide" && (
                      <div className="form-check form-switch mb-2">
                        <input
                          id="tp-activity"
                          className="form-check-input"
                          type="checkbox"
                          checked={thirdParty}
                          onChange={(e) => {
                            const v = e.target.checked;
                            setThirdParty(v);
                            prefilledRef.current = true;
                            setParticipants([{ ...BLANK }]);
                          }}
                        />
                        <label className="form-check-label" htmlFor="tp-activity">
                          {t("view.bookForOthers")}
                        </label>
                      </div>
                    )}
                    <div className="text-muted small mb-2">
                      {t("view.schedule")} {fmtDateTime(selectedSchedule.start_time)} – {fmtDateTime(selectedSchedule.end_time)}
                    </div>

                    {/* 🔥 RESPONSIVE: Participant Form Headers (hidden on mobile) */}
                    <div className="row g-2 mb-1 d-none d-md-flex">
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold mb-0">{t("view.firstName")}</label>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold mb-0">{t("view.lastName")}</label>
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold mb-0">{t("view.idType")}</label>
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold mb-0">{t("view.idNumber")}</label>
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold mb-0">{t("view.birthDate")}</label>
                      </div>
                    </div>

                    {participants.map((p, i) => (
                      <div key={i} className="border rounded p-2 mb-2">
                        <div className="row g-2 align-items-end">
                          <div className="col-12 col-md-3">
                            <label className="form-label small d-md-none">{t("view.firstName")}</label>
                            <input
                              className="form-control form-control-sm"
                              placeholder={t("view.firstName")}
                              value={p.first_name}
                              onChange={(e) => setP(i, "first_name", e.target.value)}
                            />
                          </div>
                          <div className="col-12 col-md-3">
                            <label className="form-label small d-md-none">{t("view.lastName")}</label>
                            <input
                              className="form-control form-control-sm"
                              placeholder={t("view.lastName")}
                              value={p.last_name}
                              onChange={(e) => setP(i, "last_name", e.target.value)}
                            />
                          </div>
                          <div className="col-12 col-md-2">
                            <label className="form-label small d-md-none">{t("view.idType")}</label>
                            <select
                              className="form-select form-select-sm"
                              value={p.id_type}
                              onChange={(e) => setP(i, "id_type", e.target.value)}
                            >
                              <option value="national_id">{t("view.nationalId")}</option>
                              <option value="passport">{t("view.passport")}</option>
                            </select>
                          </div>
                          <div className="col-12 col-md-2">
                            <label className="form-label small d-md-none">{t("view.idNumber")}</label>
                            <input
                              className="form-control form-control-sm"
                              placeholder={t("view.idNumber")}
                              value={p.id_number}
                              onChange={(e) => setP(i, "id_number", e.target.value)}
                            />
                          </div>
                          <div className="col-12 col-md-2">
                            <label className="form-label small d-md-none">{t("view.birthDate")}</label>
                            <input
                              type="date"
                              className="form-control form-control-sm"
                              value={p.birth_date}
                              onChange={(e) => setP(i, "birth_date", e.target.value)}
                            />
                          </div>
                        </div>
                        {participants.length > 1 && (
                          <button
                            className="btn btn-sm btn-outline-danger mt-2"
                            type="button"
                            onClick={() => removePassenger(i)}
                          >
                            {t("view.remove")}
                          </button>
                        )}
                      </div>
                    ))}

                    <div className="d-flex flex-column flex-sm-row gap-2 mt-3">
                      <button
                        className="btn btn-light"
                        type="button"
                        onClick={addPassenger}
                      >
                        + {t("view.addPassenger")}
                      </button>
                      <button
                        className="btn btn-success"
                        type="button"
                        onClick={async () => {
                          if (!token) return toast.error(t("view.loginFirst"));
                          const gids = [
                            guideIdsRef.current.national_id,
                            guideIdsRef.current.passport_number,
                          ].filter(Boolean).map(normId);
                          const clash = participants.find(
                            (pp) => gids.includes(normId(pp.id_number))
                          );
                          if (clash) {
                            toast.error(t("view.guideIdUsed"));
                            return;
                          }
                          try {
                            await api.post(`/bookings/`, {
                              activity_schedule_id: selectedSchedule.id,
                              participants,
                            });
                            toast.success(t("view.bookingCreated"));
                            resetSelection();
                          } catch (err) {
                            if (err instanceof ApiError && err.status === 401) {
                              toast.error(t("view.sessionExpired"));
                            } else if (err instanceof ApiError) {
                              toast.error(err.message || t("common.error"));
                            } else {
                              toast.error(t("common.networkError"));
                            }
                          }
                        }}
                      >
                        {t("view.bookNow")}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        type="button"
                        onClick={resetSelection}
                      >
                        {t("common.cancel")}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="modal-footer d-flex justify-content-between align-items-center">
            <span className="small text-muted d-flex align-items-center gap-2">
              {t("common.by", { name: activity?.creator?.display_name || activity?.creator?.email || t("common.unknown") })}
              <CancellationRateBadge companyId={activity?.company_id} />
            </span>
            <button onClick={onClose} className="btn btn-secondary">
              {t("common.close")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}