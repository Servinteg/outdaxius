import React, { useState, useEffect } from "react";
import { api } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

export default function EditActivityModal({ activity, onClose, onSaved, onDeleted }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    title: activity?.title || "",
    description: activity?.description || "",
    activity_type: activity?.activity_type || "exploration",
    location_id: activity?.location_id || null,
    is_shared: !!activity?.is_shared,
  });
  const [gallery, setGallery] = useState(activity?.gallery || []);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
    useEffect(() => {
    if (!activity) return;
    setForm({
      title: activity.title ?? "",
      description: activity.description ?? "",
      activity_type: activity.type?.type_name ?? "exploration",
      location_id: activity.location_id ?? null,
      is_shared: !!activity.is_shared,
    });
    setGallery(Array.isArray(activity.gallery) ? activity.gallery : []);
  }, [activity]);
  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const addGalleryItem = () => setGallery((p) => [...p, { tag: "", url: "", position: p.length }]);
  const updateGalleryItem = (idx, field, value) =>
    setGallery((p) => p.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const removeGalleryItem = (idx) =>
    setGallery((p) => p.filter((_, i) => i !== idx).map((it, i) => ({ ...it, position: i })));

  const handleSave = async () => {
    setSaving(true); setError("");
    try {
      const payload = { ...form, gallery };
      const updated = await api.put(`/activities/${activity.id}`, payload);
      onSaved?.(updated);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true); setError("");
    try {
      await api.delete(`/activities/${activity.id}`);
      onDeleted?.(activity.id);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content shadow-modal rounded-xl2">
          <div className="modal-header">
            <h2 className="text-h2 mb-0">{t("panel.EditActivityModal.editActivity")}</h2>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body">
            {error && <p className="text-state-danger">{error}</p>}

            <input className="form-control mb-3" placeholder={t("panel.EditActivityModal.title")}
              value={form.title} onChange={(e) => setField("title", e.target.value)} />
            <textarea className="form-control mb-3" placeholder={t("panel.EditActivityModal.description")}
              value={form.description} onChange={(e) => setField("description", e.target.value)} />
            <input className="form-control mb-3" placeholder={t("panel.EditActivityModal.type")}
              value={form.activity_type} onChange={(e) => setField("activity_type", e.target.value)} />

            <h3 className="fw-semibold mb-2">{t("panel.EditActivityModal.gallery")}</h3>
            {gallery.map((item, idx) => (
              <div key={idx} className="d-flex align-items-center gap-2 mb-2">
                <input className="form-control w-25" placeholder={t("panel.EditActivityModal.tag")}
                  value={item.tag} onChange={(e) => updateGalleryItem(idx, "tag", e.target.value)} />
                <input className="form-control flex-grow-1" placeholder={t("panel.EditActivityModal.imageUrl")}
                  value={item.url} onChange={(e) => updateGalleryItem(idx, "url", e.target.value)} />
                <input type="number" className="form-control w-25"
                  value={item.position}
                  onChange={(e) => updateGalleryItem(idx, "position", Number(e.target.value))} />
                <button onClick={() => removeGalleryItem(idx)} className="btn btn-sm btn-danger">✕</button>
              </div>
            ))}
            <button onClick={addGalleryItem} className="btn btn-light mb-3">+ {t("panel.common.addImage")}</button>

            <div className="form-check mb-3">
              <input
                type="checkbox"
                className="form-check-input"
                id="editActivityIsShared"
                checked={form.is_shared}
                onChange={(e) => setField("is_shared", e.target.checked)}
              />
              <label className="form-check-label" htmlFor="editActivityIsShared">
                {t("panel.EditActivityModal.allowTeamsInOtherCompanies")}
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button onClick={onClose} className="btn btn-secondary">{t("panel.EditActivityModal.cancel")}</button>
            <button onClick={handleDelete} disabled={deleting} className="btn btn-outline-danger">
              {deleting ? t("panel.EditActivityModal.deleting") : t("panel.EditActivityModal.delete")}
            </button>
            <button onClick={handleSave} disabled={saving} className="btn btn-primary">
              {saving ? t("panel.EditActivityModal.saving") : t("panel.EditActivityModal.save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
