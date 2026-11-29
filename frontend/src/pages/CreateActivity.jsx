import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import SearchableSelect from "../components/SearchableSelect";
import SupportNudge from "../components/SupportNudge";
import { api, ApiError } from "../lib/api";
import { useI18n } from "../i18n/I18nContext";

async function searchLocations(query) {
  try {
    return await api.get(`/locations/search?q=${encodeURIComponent(query)}`, { skipAuth: true });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return [];
    throw err;
  }
}

async function createLocation(payload) {
  return api.post("/locations/", payload, { skipAuth: true });
}

export default function CreateActivity() {
  const { t: tr } = useI18n();
  const { token } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [guides, setGuides] = useState([]);
  const [loadingGuides, setLoadingGuides] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    activity_type: "",
    location_id: null,
    guide_leader: null,
    is_shared: false,
  });
  const [gallery, setGallery] = useState([]);
  const [error, setError] = useState("");
  const [createdCount, setCreatedCount] = useState(0);

  const [types, setTypes] = useState([]);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [typesError, setTypesError] = useState("");

  const [locationQuery, setLocationQuery] = useState("");
  const [locationResults, setLocationResults] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [searching, setSearching] = useState(false);

  const [plusCode, setPlusCode] = useState("");
  const [gmapsUrl, setGmapsUrl] = useState("");
  const [lat, setLat] = useState(0);
  const [lon, setLon] = useState(0);

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  // Cargar tipos filtrados por 'activity' o 'both'
  useEffect(() => {
    const fetchTypes = async () => {
      setLoadingTypes(true);
      setTypesError("");
      try {
        const data = await api.get(`/types/?experience_type=activity`, { skipAuth: true });
        console.log("Types loaded:", data);

        if (!Array.isArray(data)) {
          throw new Error(tr("panel.CreateActivity.apiDidNotReturnAn"));
        }
        
        setTypes(data);
        
        if (data.length > 0) {
          setForm(prev => ({ ...prev, activity_type: data[0].id }));
        } else {
          setTypesError(tr("panel.CreateActivity.noTypesInDb"));
        }
      } catch (err) {
        console.error("Error loading types:", err);
        setTypesError(err.message || tr("panel.CreateActivity.failedToLoadTypes"));
        setTypes([]);
      } finally {
        setLoadingTypes(false);
      }
    };

    fetchTypes();
  }, []);

useEffect(() => {
  const fetchGuides = async () => {
    if (!token) {
      console.log("No token available, skipping guides fetch");
      return;
    }
    
    setLoadingGuides(true);
    try {
      const data = await api.get(`/users?role=guide`);
      console.log("Guides loaded:", data);
      setGuides(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error loading guides:", err);
      setGuides([]);
    } finally {
      setLoadingGuides(false);
    }
  };

  fetchGuides();
}, [token]);

// Preparar opciones para guide_leader
const guideOptions = guides.map(g => ({
  value: g.id,
  label: g.display_name || g.email
}));

  const typeOptions = Array.isArray(types) ? types.map(t => ({
    value: t.id,
    label: t.type_name,
    badge: t.experience_type === "both" ? "both" : undefined
  })) : [];

  const addGalleryItem = () =>
    setGallery((prev) => [...prev, { tag: "", url: "", position: prev.length }]);
  const updateGalleryItem = (idx, field, value) =>
    setGallery((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const removeGalleryItem = (idx) =>
    setGallery((prev) => prev.filter((_, i) => i !== idx).map((it, i) => ({ ...it, position: i })));

  const handleSearchLocation = async () => {
    setSearching(true);
    try {
      const results = await searchLocations(locationQuery.trim());
      setLocationResults(results);
    } catch {
      setLocationResults([]);
    } finally {
      setSearching(false);
    }
  };

  const validGmaps = (u) =>
    /^https?:\/\//i.test(u) && /(google\.com\/maps|goo\.gl\/maps|maps\.app\.goo\.gl)/i.test(u);

  const handleCreateLocation = async () => {
    setError("");
    const name = locationQuery.trim();
    if (!name) return setError(tr("panel.CreateActivity.ingresaUnNombreDeUbicaci"));
    if (!plusCode.trim()) return setError(tr("panel.CreateActivity.ingresaElPlusCode"));
    if (!gmapsUrl.trim()) return setError(tr("panel.CreateActivity.ingresaLaGoogleMapsUrl"));
    if (!validGmaps(gmapsUrl.trim())) return setError(tr("panel.CreateActivity.urlDeGoogleMapsInv"));

    try {
      const newLoc = await createLocation({
        display_name: name,
        lat: Number(lat) || 0,
        lon: Number(lon) || 0,
        plus_code: plusCode.trim(),
        google_maps_url: gmapsUrl.trim(),
      });
      setSelectedLocation(newLoc);
      setField("location_id", newLoc.id);
      setLocationResults([]);
    } catch (e) {
      setError((e instanceof ApiError && e.detail?.detail) || e?.message || tr("panel.CreateActivity.errorCreandoLaUbicaciN"));
    }
  };

  const handleSubmit = async () => {
    setError("");

    if (!token) {
      setError(tr("panel.CreateActivity.sesiNNoVLida"));
      return;
    }

    if (!form.activity_type) {
      setError(tr("panel.CreateActivity.debesSeleccionarUnTipoDe"));
      return;
    }

    if (!form.location_id) {
      setError(tr("panel.CreateActivity.debesSeleccionarUnaUbicaciN"));
      return;
    }

    try {
      const payload = {
        title: form.title,
        description: form.description,
        activity_type: form.activity_type,
        location_id: form.location_id,
        guide_leader: form.guide_leader,
        is_shared: form.is_shared,
        gallery: gallery
      };

      console.log("Sending payload:", payload);

      const created = await api.post("/activities/", payload);
      console.log("Activity created:", created);
      toast.success(tr("panel.CreateActivity.activityCreatedSuccessfully"));
      setCreatedCount((n) => n + 1);

      // Reset form
      setForm({
        title: "",
        description: "",
        activity_type: types.length > 0 ? types[0].id : "",
        location_id: null,
        guide_leader: null,
        is_shared: false,
      });
      setGallery([]);
      setStep(1);
      setSelectedLocation(null);
      setLocationQuery("");
    } catch (e) {
      let errorMsg = e.message || String(e);
      if (e instanceof ApiError && Array.isArray(e.detail?.detail)) {
        errorMsg = e.detail.detail
          .map((err) => `${Array.isArray(err.loc) ? err.loc.join(".") : "unknown"}: ${err.msg}`)
          .join("\n");
      }
      setError(errorMsg);
      console.error("Submit error:", e);
    }
  };

  return (
    <div className="container my-4">
      <div className="card shadow-card rounded-xl2">
        <div className="card-body">
          <h2 className="text-h2 mb-4">{tr("panel.CreateActivity.createActivity")}</h2>
          <SupportNudge trigger={createdCount} />
          {error && (
            <div className="alert alert-danger" style={{ whiteSpace: 'pre-wrap' }}>
              {error}
            </div>
          )}

          {step === 1 && (
            <>
              <input
                className="form-control mb-3"
                placeholder={tr("panel.CreateActivity.title")}
                value={form.title}
                onChange={(e) => setField("title", e.target.value)}
              />
              <textarea
                className="form-control mb-3"
                placeholder={tr("panel.CreateActivity.description")}
                rows={4}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
              />
              <button 
                className="btn btn-primary" 
                onClick={() => setStep(2)}
                disabled={!form.title.trim()}
              >
                {tr("panel.CreateActivity.next")}
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="mb-3">
                <label className="form-label fw-semibold">{tr("panel.CreateActivity.activityType")}</label>
                {loadingTypes ? (
                  <div className="text-muted">{tr("panel.CreateActivity.loadingTypes")}</div>
                ) : typesError ? (
                  <div className="alert alert-warning">
                    <strong>{tr("panel.CreateActivity.errorLoadingTypes")}</strong> {typesError}
                    <br />
                    <small>{tr("panel.CreateActivity.checkConsoleForDetailsOr")}</small>
                  </div>
                ) : types.length === 0 ? (
                  <div className="alert alert-danger">
                    {tr("panel.CreateActivity.noActivityTypesAvailablePlease")}
                  </div>
                ) : (
                  <SearchableSelect
                    options={typeOptions}
                    value={form.activity_type}
                    onChange={(val) => setField("activity_type", val)}
                    placeholder={tr("panel.CreateActivity.selectActivityType")}
                    loading={loadingTypes}
                  />
                )}
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">{tr("panel.CreateActivity.location")}</label>
                     <input
                       className="form-control mb-2"
                       placeholder={tr("panel.CreateActivity.searchLocationByName")}
                       value={locationQuery}
                       onChange={(e) => setLocationQuery(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && handleSearchLocation()}
                          />
                          <button 
                            type="button" 
                            className="btn btn-outline-secondary w-100 mb-3" 
                            onClick={handleSearchLocation}
                            disabled={searching || !locationQuery.trim()}
                          >
                            {searching ? tr("panel.CreateActivity.searching") : tr("panel.CreateActivity.searchLocation")}
                          </button>
                        </div>
                <div className="mb-3">
                <label className="form-label fw-semibold">{tr("panel.CreateActivity.guideLeaderOptional")}</label>
                <p className="small text-muted">{tr("panel.CreateActivity.defaultsToYouIfNot")}</p>
                {loadingGuides ? (
                  <div className="text-muted">{tr("panel.CreateActivity.loadingGuides")}</div>
                ) : guides.length === 0 ? (
                  <div className="alert alert-info">{tr("panel.CreateActivity.noGuidesAvailable")}</div>
                ) : (
                  <SearchableSelect
                    options={guideOptions}
                    value={form.guide_leader}
                    onChange={(val) => setField("guide_leader", val)}
                    placeholder={tr("panel.CreateActivity.selectGuideLeader")}
                    loading={loadingGuides}
                  />
                )}
              </div>

              <div className="d-flex gap-2 mt-4">
                {/* ... botones existentes ... */}
              </div>
              {locationResults.length > 0 && (
                <ul className="list-group mb-3">
                  {locationResults.map((loc) => (
                    <li
                      key={loc.id}
                      className={`list-group-item list-group-item-action ${selectedLocation?.id === loc.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedLocation(loc);
                        setField("location_id", loc.id);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <strong>{loc.display_name}</strong>
                      {loc.google_maps_url && (
                        <a 
                          href={loc.google_maps_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="ms-2 small"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {tr("panel.CreateActivity.maps")}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {selectedLocation && (
                <div className="alert alert-success">
                  {tr("panel.CreateActivity.selected")} <strong>{selectedLocation.display_name}</strong>
                </div>
              )}

              {locationResults.length === 0 && locationQuery.trim() && !searching && (
                <div className="border rounded p-3 bg-light mb-3">
                  <h6 className="mb-3">{tr("panel.CreateActivity.createNewLocation")}</h6>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <label className="form-label small">{tr("panel.CreateActivity.plusCode")}</label>
                      <input
                        className="form-control form-control-sm"
                        value={plusCode}
                        onChange={(e) => setPlusCode(e.target.value)}
                        placeholder={tr("panel.CreateActivity.eG8g2p4cSantiago")}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small">{tr("panel.CreateActivity.googleMapsUrl")}</label>
                      <input
                        className="form-control form-control-sm"
                        value={gmapsUrl}
                        onChange={(e) => setGmapsUrl(e.target.value)}
                        placeholder="https://maps.google.com/..."
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small">{tr("panel.CreateActivity.latitudeOptional")}</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={lat}
                        onChange={(e) => setLat(e.target.value)}
                        step="any"
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small">{tr("panel.CreateActivity.longitudeOptional")}</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={lon}
                        onChange={(e) => setLon(e.target.value)}
                        step="any"
                      />
                    </div>
                  </div>
                  <button 
                    type="button" 
                    className="btn btn-warning btn-sm mt-3" 
                    onClick={handleCreateLocation}
                  >
                    {tr("panel.CreateActivity.createLocation")}
                  </button>
                </div>
              )}

              <div className="d-flex gap-2 mt-4">
                <button className="btn btn-secondary" onClick={() => setStep(1)}>
                  {tr("panel.CreateActivity.back")}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => setStep(3)}
                  disabled={!form.location_id || !form.activity_type}
                >
                  {tr("panel.CreateActivity.next")}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="fw-semibold mb-3">{tr("panel.CreateActivity.galleryOptional")}</h3>
              <p className="text-muted small mb-3">{tr("panel.CreateActivity.addImagesForYourActivity")}</p>
              
              {gallery.map((item, idx) => (
                <div key={idx} className="d-flex align-items-center gap-2 mb-2">
                  <input
                    type="text"
                    placeholder={tr("panel.CreateActivity.tag")}
                    className="form-control"
                    style={{ maxWidth: 150 }}
                    value={item.tag}
                    onChange={(e) => updateGalleryItem(idx, "tag", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder={tr("panel.CreateActivity.imageUrl")}
                    className="form-control flex-grow-1"
                    value={item.url}
                    onChange={(e) => updateGalleryItem(idx, "url", e.target.value)}
                  />
                  <input
                    type="number"
                    className="form-control"
                    style={{ maxWidth: 80 }}
                    placeholder={tr("panel.CreateActivity.order")}
                    value={item.position}
                    onChange={(e) => updateGalleryItem(idx, "position", Number(e.target.value))}
                  />
                  <button 
                    onClick={() => removeGalleryItem(idx)} 
                    className="btn btn-sm btn-danger"
                  >
                    ✕
                  </button>
                </div>
              ))}

              <button onClick={addGalleryItem} className="btn btn-outline-primary mb-4">
                + {tr("panel.common.addImage")}
              </button>

              <div className="form-check mb-4">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="activityIsShared"
                  checked={form.is_shared}
                  onChange={(e) => setField("is_shared", e.target.checked)}
                />
                <label className="form-check-label" htmlFor="activityIsShared">
                  {tr("panel.CreateActivity.allowTeamsInOtherCompanies")}
                </label>
              </div>

              <div className="d-flex gap-2">
                <button className="btn btn-secondary" onClick={() => setStep(2)}>
                  {tr("panel.CreateActivity.back")}
                </button>
                <button className="btn btn-success" onClick={handleSubmit}>
                  {tr("panel.CreateActivity.createActivity")}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}