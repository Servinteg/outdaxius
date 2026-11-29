import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import SearchableSelect from "../components/SearchableSelect";
import SupportNudge from "../components/SupportNudge";
import { api, ApiError } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

export default function CreateProgram() {
  const { t: tr } = useI18n();
  const { token } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState(1);

  const [form, setForm] = useState({
    title: "",
    description: "",
    program_type: "",
    min_activities: 1,
    is_shared: false,
  });
  const [gallery, setGallery] = useState([]);
  const [error, setError] = useState("");
  const [createdCount, setCreatedCount] = useState(0);

  // States para tipos
  const [types, setTypes] = useState([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [typesError, setTypesError] = useState("");

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  // Cargar tipos para programas
  useEffect(() => {
    const fetchTypes = async () => {
      setLoadingTypes(true);
      setTypesError("");
      try {
        const data = await api.get(`/types/?experience_type=program`, { skipAuth: true });
        console.log("Program types loaded:", data);

        if (!Array.isArray(data)) {
          throw new Error(tr("panel.CreateProgram.apiDidNotReturnAn"));
        }
        
        setTypes(data);
        
        if (data.length > 0) {
          setForm(prev => ({ ...prev, program_type: data[0].id }));
        } else {
          setTypesError(tr("panel.CreateProgram.noTypesInDb"));
        }
      } catch (err) {
        console.error("Error loading types:", err);
        setTypesError(err.message || tr("panel.CreateProgram.failedToLoadTypes"));
        setTypes([]);
      } finally {
        setLoadingTypes(false);
      }
    };

    fetchTypes();
  }, []);

  const typeOptions = Array.isArray(types) ? types.map(t => ({
    value: t.id,
    label: t.type_name,
    badge: t.experience_type === "both" ? "both" : undefined
  })) : [];

  const addGalleryItem = () =>
    setGallery((prev) => [
      ...prev,
      { tag: "", url: "", position: prev.length },
    ]);

  const updateGalleryItem = (idx, field, value) =>
    setGallery((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );

  const removeGalleryItem = (idx) =>
    setGallery((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, position: i }))
    );

  const handleSubmit = async () => {
    setError("");
    if (!token) {
      setError(tr("panel.CreateProgram.sessionNotValidLogin"));
      return;
    }

    if (!form.program_type) {
      setError(tr("panel.CreateProgram.debesSeleccionarUnTipoDe"));
      return;
    }

    try {
      const payload = { ...form, gallery };
      console.log("Sending payload:", payload);

      const created = await api.post("/programs/", payload);
      console.log("Program created:", created);
      toast.success(tr("panel.CreateProgram.programCreatedSuccessfully"));
      setCreatedCount((n) => n + 1);

      // Reset form
      setForm({
        title: "",
        description: "",
        program_type: types.length > 0 ? types[0].id : "",
        min_activities: 1,
        is_shared: false,
      });
      setGallery([]);
      setStep(1);
    } catch (e) {
      const errorMsg = e.message || String(e);
      setError(errorMsg);
      console.error("Submit error:", e);
    }
  };

  return (
    <div className="container my-4">
      <div className="card shadow-card rounded-xl2">
        <div className="card-body">
          <h2 className="text-h2 mb-4">{tr("panel.CreateProgram.createProgram")}</h2>
          <SupportNudge trigger={createdCount} />
          {error && <div className="alert alert-danger">{error}</div>}

          {step === 1 && (
            <>
              <input
                className="form-control mb-3"
                placeholder={tr("panel.CreateProgram.title")}
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
              />
              <textarea
                className="form-control mb-3"
                placeholder={tr("panel.CreateProgram.description")}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
              />
              <button
                className="btn btn-primary"
                onClick={() => setStep(2)}
                disabled={!form.title.trim()}
              >
                {tr("panel.CreateProgram.next")}
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mb-3">
                <label className="form-label fw-semibold">{tr("panel.CreateProgram.programType")}</label>
                {loadingTypes ? (
                  <div className="text-muted">{tr("panel.CreateProgram.loadingTypes")}</div>
                ) : typesError ? (
                  <div className="alert alert-warning">
                    <strong>{tr("panel.CreateProgram.errorLoadingTypes")}</strong> {typesError}
                    <br />
                    <small>{tr("panel.CreateProgram.checkConsoleForDetailsOr")}</small>
                  </div>
                ) : types.length === 0 ? (
                  <div className="alert alert-danger">
                    {tr("panel.CreateProgram.noProgramTypesAvailablePlease")}
                  </div>
                ) : (
                  <SearchableSelect
                    options={typeOptions}
                    value={form.program_type}
                    onChange={(val) => setField("program_type", val)}
                    placeholder={tr("panel.CreateProgram.selectProgramType")}
                    loading={loadingTypes}
                  />
                )}
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">{tr("panel.CreateProgram.minimumActivities")}</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder={tr("panel.CreateProgram.minActivities")}
                  min="1"
                  value={form.min_activities}
                  onChange={(e) =>
                    setField("min_activities", Number(e.target.value) || 1)
                  }
                />
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn btn-secondary"
                  onClick={() => setStep(1)}
                >
                  {tr("panel.CreateProgram.back")}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => setStep(3)}
                  disabled={!form.program_type}
                >
                  {tr("panel.CreateProgram.next")}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="fw-semibold mb-3">{tr("panel.CreateProgram.galleryOptional")}</h3>
              <p className="text-muted small mb-3">{tr("panel.CreateProgram.addImagesForYourProgram")}</p>

              {gallery.map((item, idx) => (
                <div key={idx} className="d-flex align-items-center gap-2 mb-2">
                  <input
                    type="text"
                    placeholder={tr("panel.CreateProgram.tag")}
                    className="form-control"
                    style={{ maxWidth: 150 }}
                    value={item.tag}
                    onChange={(e) =>
                      updateGalleryItem(idx, "tag", e.target.value)
                    }
                  />
                  <input
                    type="text"
                    placeholder={tr("panel.CreateProgram.imageUrl")}
                    className="form-control flex-grow-1"
                    value={item.url}
                    onChange={(e) =>
                      updateGalleryItem(idx, "url", e.target.value)
                    }
                  />
                  <input
                    type="number"
                    className="form-control"
                    style={{ maxWidth: 80 }}
                    placeholder={tr("panel.CreateProgram.order")}
                    value={item.position}
                    onChange={(e) =>
                      updateGalleryItem(idx, "position", Number(e.target.value))
                    }
                  />
                  <button
                    onClick={() => removeGalleryItem(idx)}
                    className="btn btn-sm btn-danger"
                  >
                    ✕
                  </button>
                </div>
              ))}

              <button
                onClick={addGalleryItem}
                className="btn btn-outline-primary mb-4"
              >
                + {tr("panel.common.addImage")}
              </button>

              <div className="form-check mb-4">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="programIsShared"
                  checked={form.is_shared}
                  onChange={(e) => setField("is_shared", e.target.checked)}
                />
                <label className="form-check-label" htmlFor="programIsShared">
                  {tr("panel.CreateProgram.allowTeamsInOtherCompanies")}
                </label>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn btn-secondary"
                  onClick={() => setStep(2)}
                >
                  {tr("panel.CreateProgram.back")}
                </button>
                <button
                  className="btn btn-success"
                  onClick={handleSubmit}
                >
                  {tr("panel.CreateProgram.createProgram")}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}