import styled from "styled-components";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useState, useEffect, useCallback, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import api from "../services/api.js";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useLanguage } from "../context/LanguageContext.jsx";
import { ApiError } from "../services/api.js";
import { MAX_PHOTO_MB, REPORT_RADIUS_METERS } from "../config.js";
import { compressPhoto } from "../utils/image.js";
import { distanceMeters, formatDistance, parsePoint, toEWKT } from "../utils/location.js";
import { formatDate, formatTime } from "../utils/time.js";
import { dayStatusMeta } from "../utils/practice.js";
import { getErrorMessage, getFieldErrors, translateServerMessage } from "../utils/errors.js";
import { Modal, ProgressBar, SecondaryButton, Spin } from "../components/ui.jsx";

// Leaflet icon fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const Layout = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 85vh;
  padding: 20px;
  box-sizing: border-box;
  z-index: 0;
`;

const FormContainer = styled.div`
  width: 100%;
  max-width: 1200px;
  border-radius: 20px;
  box-shadow: 0px 4px 20px ${(p) => p.theme.inputBorder || "rgba(0,0,0,0.1)"};
  overflow: hidden;
`;

const RowContainer = styled.div`
  display: flex;
  gap: 30px;
  padding: 30px;
  @media (max-width: 768px) {
    flex-direction: column;
    padding: 20px;
    gap: 20px;
  }
`;

const Side = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
`;

const PracticeDayInfo = styled.div`
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 20px;

  h3 {
    margin: 0 0 16px 0;
    font-size: 20px;
    font-weight: 600;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .info-row {
    display: flex;
    flex-direction: column;
    margin-bottom: 12px;

    &:last-child {
      margin-bottom: 0;
    }

    strong {
      font-weight: 600;
      margin-bottom: 4px;
      font-size: 14px;
    }

    span {
      word-break: break-word;
      line-height: 1.5;
    }
  }

  @media (max-width: 480px) {
    padding: 16px;
  }
`;

const MapWrapper = styled.div`
  width: 100%;
  height: 300px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  margin-bottom: 20px;

  @media (max-width: 768px) {
    height: 250px;
  }

  @media (max-width: 480px) {
    height: 220px;
  }
`;

const BigButton = styled.button`
  background: ${(p) => p.theme.buttonBg};
  color: white;
  width: 100%;
  max-width: 300px;
  padding: 14px 20px;
  font-size: 18px;
  font-weight: 600;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  align-self: flex-end;

  &:hover {
    background: ${(p) => p.theme.buttonHover};
    transform: translateY(-2px);
  }

  @media (max-width: 768px) {
    max-width: none;
    align-self: stretch;
  }
`;

const ImageUploadBox = styled.label`
  width: 100%;
  height: 320px;
  border-radius: 16px;
  border: 2px dashed #90c2ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 48px;
  color: #3a8dfd;
  margin-bottom: 15px;
  border-color: ${(props) => (props.$hasError ? "#ef4444" : "#90c2ff")};
  background: ${(props) => (props.$hasError ? "#fef2f2" : "transparent")};

  &:hover {
    background: #d9ebff51;
    border-color: #3b82f6;
  }

  input {
    display: none;
  }

  .placeholder {
    text-align: center;
    font-size: 16px;
    color: #6b7280;
    margin-top: 10px;
  }

  @media (max-width: 480px) {
    height: 280px;
    font-size: 40px;
  }
`;

const PreviewImg = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 16px;
`;

const TextArea = styled.textarea`
  width: 100%;
  height: 220px;
  padding: 16px;
  border: 1.6px solid #d0d7e2;
  border-radius: 12px;
  font-size: 16px;
  font-family: inherit;
  resize: vertical;
  border-color: ${(props) => (props.$hasError ? "#ef4444" : "#d0d7e2")};
  background: none;
  color: ${(props) => props.theme.text};
  &:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }
`;

const Buttons = styled.div`
  display: flex;
  gap: 15px;
  margin-top: 30px;
  flex-wrap: wrap;

  @media (max-width: 480px) {
    flex-direction: column;
  }
`;

const Btn = styled.button`
  background: ${(p) => p.theme.buttonBg};
  padding: 14px 28px;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 500;
  color: white;
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    background: ${(p) => p.theme.buttonHover};
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const ErrorMessage = styled.div`
  color: #ef4444;
  font-size: 14px;
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const StatusBadge = styled.span`
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  background: ${(p) => p.$color}22;
  color: ${(p) => p.$color};

  &.pending {
    background: #fef3c7;
    color: #d97706;
  }
  &.completed {
    background: #d1fae5;
    color: #065f46;
  }
  &.approved {
    background: #dbeafe;
    color: #1e40af;
  }
  &.rejected {
    background: #fee2e2;
    color: #991b1b;
  }
`;

const Center = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
`;

const InfoNote = styled.div`
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  background: ${(p) => p.$color}15;
  color: ${(p) => p.$color};
  border: 1px solid ${(p) => p.$color}40;
`;

const targetIcon = new L.Icon({
  iconUrl:
    "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export default function Create() {
  const { practiceDayId } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [practiceDay, setPracticeDay] = useState(null);
  const [practiceDayLoading, setPracticeDayLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [image, setImage] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState(null); // {lat, lng, accuracy}
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  const secure = typeof window === "undefined" || window.isSecureContext;

  const loadPracticeDay = useCallback(async () => {
    if (!practiceDayId) return;
    try {
      setPracticeDayLoading(true);
      setLoadError("");
      const fetched = await api.getPracticeDay(practiceDayId);
      setPracticeDay(fetched);
    } catch (err) {
      setLoadError(getErrorMessage(err, t));
    } finally {
      setPracticeDayLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practiceDayId]);

  useEffect(() => {
    loadPracticeDay();
  }, [loadPracticeDay]);

  // The preview URL is freed when the photo changes or the page closes.
  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image);
    };
  }, [image]);

  const targetCoords = useMemo(
    () => (practiceDay ? parsePoint(practiceDay.location) : null),
    [practiceDay],
  );
  const distance = coords && targetCoords ? distanceMeters(coords, targetCoords) : null;
  const isInsideRadius = !targetCoords || (distance !== null && distance <= REPORT_RADIUS_METERS);

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrors((prev) => ({ ...prev, image: null }));
    setImageBusy(true);
    try {
      const prepared = await compressPhoto(file);
      setImageFile(prepared);
      setImage(URL.createObjectURL(prepared));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        image:
          err.message === "too-large"
            ? t("reportForm.photoTooLarge", { n: MAX_PHOTO_MB })
            : t("reportForm.photoInvalid"),
      }));
    } finally {
      setImageBusy(false);
    }
  };

  const getLocation = () => {
    if (!secure) {
      setErrors((prev) => ({ ...prev, location: t("reportForm.httpsRequired") }));
      return;
    }
    if (!navigator.geolocation) {
      setErrors((prev) => ({ ...prev, location: t("report.locationUnsupported") }));
      return;
    }

    setLocationLoading(true);
    setErrors((prev) => ({ ...prev, location: null, radius: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        setLocationLoading(false);
      },
      (error) => {
        setLocationLoading(false);
        let msg;
        switch (error.code) {
          case error.PERMISSION_DENIED:
            msg = `${t("report.locationDenied")} ${t("reportForm.locationWhy")}`;
            break;
          case error.POSITION_UNAVAILABLE:
            msg = t("report.locationUnavailable");
            break;
          case error.TIMEOUT:
            msg = t("report.locationTimeout");
            break;
          default:
            msg = `${t("report.locationUnknown")} ${error.message || ""}`;
        }
        setErrors((prev) => ({ ...prev, location: msg }));
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  };

  const validateForm = () => {
    const newErrors = {};
    if (!imageFile) newErrors.image = t("report.uploadImage");
    if (!notes.trim()) newErrors.notes = t("reportForm.textRequired");
    if (!coords) newErrors.location = t("report.getLocationError");
    else if (!isInsideRadius) newErrors.radius = t("report.radiusError");
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const askConfirm = () => {
    if (loading) return;
    if (validateForm()) setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (loading || !practiceDay || !coords) return;
    setLoading(true);
    setProgress(0);
    try {
      const formData = new FormData();
      formData.append("practice_day", String(practiceDay.id));
      formData.append("text", notes.trim());
      formData.append("location", toEWKT(coords.lat, coords.lng));
      formData.append("image", imageFile, imageFile.name || "photo.jpg");

      await api.createReport(formData, { onProgress: setProgress });
      setConfirmOpen(false);
      navigate("/student/dashboard", { replace: true, state: { notice: t("today.reportSent") } });
    } catch (err) {
      setConfirmOpen(false);
      const fields = getFieldErrors(err, t);
      const next = {};
      if (fields.image) next.image = fields.image;
      if (fields.text) next.notes = fields.text;
      if (fields.location) next.location = fields.location;
      const other = { ...fields };
      delete other.image;
      delete other.text;
      delete other.location;
      const general =
        err instanceof ApiError
          ? [...err.generalMessages.map((m) => translateServerMessage(m, t)), ...Object.values(other)]
          : [];
      // Network, 401, 429, 5xx: one general message
      if (!(err instanceof ApiError) || err.status !== 400) next.submit = getErrorMessage(err, t);
      else if (general.length) next.submit = general.join(" ");
      else if (!Object.keys(next).length) next.submit = getErrorMessage(err, t);
      setErrors(next);
      // The status may have changed (time window closed or report already sent).
      if (fields.practice_day || err?.status === 400) loadPracticeDay();
    } finally {
      setLoading(false);
    }
  };

  if (practiceDayLoading && !practiceDay) {
    return (
      <Layout>
        <p>{t("report.loading")}</p>
      </Layout>
    );
  }

  if (!practiceDay) {
    return (
      <Layout>
        <ErrorMessage>{loadError || t("report.notFound")}</ErrorMessage>
        <Btn type="button" onClick={loadPracticeDay} style={{ marginTop: 16 }}>
          {t("common.retry")}
        </Btn>
      </Layout>
    );
  }

  const meta = dayStatusMeta(practiceDay.status);
  const isPending = practiceDay.status === "pending";
  const statusNote = {
    no_permission: t("reportForm.notStarted", {
      date: formatDate(practiceDay.date),
      start: formatTime(practiceDay.start_time),
      end: formatTime(practiceDay.end_time),
    }),
    success: t("reportForm.alreadySent"),
    rejected: t("reportForm.missed"),
  }[practiceDay.status];

  return (
    <Layout>
      {!showForm || !isPending ? (
        <FormContainer>
          <RowContainer>
            <Side>
              <PracticeDayInfo>
                <h3>
                  {t("report.practiceDay")} #{practiceDay.id}
                  <StatusBadge $color={meta.badge}>{t(meta.labelKey)}</StatusBadge>
                </h3>
                <div className="info-row">
                  <strong>{t("report.date")}</strong>
                  <span>{formatDate(practiceDay.date)}</span>
                </div>
                <div className="info-row">
                  <strong>{t("report.supervisor")}</strong>
                  <span>{practiceDay.duty_name}</span>
                </div>
                <div className="info-row">
                  <strong>{t("report.organization")}</strong>
                  <span>{practiceDay.org_name}</span>
                </div>
                <div className="info-row">
                  <strong>{t("report.address")}</strong>
                  <span>{practiceDay.address || t("dashboard.notSpecified")}</span>
                </div>
                {practiceDay.target && (
                  <div className="info-row">
                    <strong>{t("reportView.target")}</strong>
                    <span>{practiceDay.target}</span>
                  </div>
                )}
                <div className="info-row">
                  <strong>{t("report.time")}</strong>
                  <span>
                    {formatTime(practiceDay.start_time)} - {formatTime(practiceDay.end_time)} (
                    {t("common.tashkentTime")})
                  </span>
                </div>
              </PracticeDayInfo>
              {!isPending && statusNote && (
                <InfoNote $color={meta.badge} role="status">
                  <strong>{t("reportForm.notPendingTitle")}.</strong> {statusNote}
                </InfoNote>
              )}
              {isPending && !secure && (
                <InfoNote $color="#ef4444" role="alert">
                  {t("reportForm.httpsRequired")}
                </InfoNote>
              )}
            </Side>

            <Side>
              {targetCoords ? (
                <MapWrapper>
                  <MapContainer
                    center={[targetCoords.lat, targetCoords.lng]}
                    zoom={15}
                    style={{ height: "100%", width: "100%" }}
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    />
                    <Marker position={[targetCoords.lat, targetCoords.lng]} icon={targetIcon}>
                      <Popup>
                        <strong>{practiceDay.org_name}</strong>
                        <br />
                        {practiceDay.address || t("dashboard.notSpecified")}
                      </Popup>
                    </Marker>
                    <Circle
                      center={[targetCoords.lat, targetCoords.lng]}
                      radius={REPORT_RADIUS_METERS}
                      pathOptions={{ color: "#3b82f6", fillOpacity: 0.1 }}
                    />
                  </MapContainer>
                </MapWrapper>
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "#6b7280",
                  }}
                >
                  {t("report.noLocation")}
                </div>
              )}
              {isPending ? (
                <BigButton type="button" onClick={() => setShowForm(true)}>
                  {t("report.upload")}
                </BigButton>
              ) : practiceDay.status === "success" ? (
                <BigButton as={Link} to={`/student/practise/${practiceDay.id}`} style={{ textAlign: "center" }}>
                  {t("today.viewReport")}
                </BigButton>
              ) : (
                <BigButton as={Link} to="/student/dashboard" style={{ textAlign: "center" }}>
                  {t("common.back")}
                </BigButton>
              )}
            </Side>
          </RowContainer>
        </FormContainer>
      ) : (
        <FormContainer>
          <RowContainer>
            <Side>
              <h2>{t("report.uploadPhoto")}</h2>
              <ImageUploadBox htmlFor="image-upload" $hasError={!!errors.image}>
                {imageBusy ? (
                  <Center>
                    <Spin />
                    <div className="placeholder">{t("reportForm.preparingPhoto")}</div>
                  </Center>
                ) : !image ? (
                  <Center>
                    <div>+</div>
                    <div className="placeholder">{t("report.choosePhoto")}</div>
                  </Center>
                ) : (
                  <PreviewImg src={image} alt={t("dashboard.preview")} />
                )}
                <input
                  id="image-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  capture="environment"
                  disabled={loading || imageBusy}
                />
              </ImageUploadBox>
              {image && !imageBusy && (
                <SecondaryButton as="label" htmlFor="image-upload" style={{ alignSelf: "flex-start" }}>
                  {t("reportForm.changePhoto")}
                </SecondaryButton>
              )}
              {errors.image && <ErrorMessage>⚠ {errors.image}</ErrorMessage>}
            </Side>

            <Side>
              <h2>{t("report.work")}</h2>
              <TextArea
                placeholder={t("report.workPlaceholder")}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                $hasError={!!errors.notes}
                disabled={loading}
                aria-label={t("report.work")}
              />
              {errors.notes && <ErrorMessage>⚠ {errors.notes}</ErrorMessage>}

              <Buttons>
                <Btn type="button" onClick={() => setShowForm(false)} disabled={loading}>
                  {t("reportForm.backToForm")}
                </Btn>
                <Btn type="button" onClick={getLocation} disabled={locationLoading || loading}>
                  {locationLoading ? t("report.gettingLocation") : t("report.getLocation")}
                </Btn>
                <Btn type="button" onClick={askConfirm} disabled={loading || imageBusy || !coords || !isInsideRadius}>
                  {loading ? t("report.sending") : t("report.send")}
                </Btn>
              </Buttons>

              {loading && (
                <div style={{ marginTop: 12 }}>
                  <ProgressBar $value={progress} />
                  <small>{t("reportForm.uploading", { n: Math.round(progress * 100) })}</small>
                </div>
              )}
              {errors.location && <ErrorMessage>⚠ {errors.location}</ErrorMessage>}
              {(errors.radius || (coords && !isInsideRadius)) && (
                <ErrorMessage>⚠ {errors.radius || t("report.radiusError")}</ErrorMessage>
              )}
              {errors.submit && <ErrorMessage role="alert">⚠ {errors.submit}</ErrorMessage>}
              {coords && (
                <p style={{ color: isInsideRadius ? "#10b981" : "#ef4444", marginTop: "10px" }}>
                  {isInsideRadius && `✓ ${t("report.locationSuccess")}. `}
                  {distance !== null && t("reportForm.distance", { d: formatDistance(distance) })}
                  {coords.accuracy ? ` · ${t("reportForm.accuracy", { d: formatDistance(coords.accuracy) })}` : ""}
                </p>
              )}
            </Side>
          </RowContainer>
        </FormContainer>
      )}

      {confirmOpen && (
        <Modal title={t("reportForm.confirmTitle")} onClose={() => setConfirmOpen(false)} busy={loading}>
          <p style={{ lineHeight: 1.6 }}>{t("reportForm.confirmText")}</p>
          {image && (
            <img
              src={image}
              alt={t("dashboard.preview")}
              style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 10 }}
            />
          )}
          {loading && (
            <div style={{ marginTop: 12 }}>
              <ProgressBar $value={progress} />
              <small>{t("reportForm.uploading", { n: Math.round(progress * 100) })}</small>
            </div>
          )}
          <Buttons>
            <SecondaryButton type="button" onClick={() => setConfirmOpen(false)} disabled={loading}>
              {t("common.cancel")}
            </SecondaryButton>
            <Btn type="button" onClick={handleSubmit} disabled={loading}>
              {loading ? <Spin /> : null} {loading ? t("report.sending") : t("reportForm.confirmSend")}
            </Btn>
          </Buttons>
        </Modal>
      )}
    </Layout>
  );
}
