import { useState, useEffect, useCallback } from "react";
import styled from "styled-components";
import { MapContainer, TileLayer, Marker, Circle } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useParams, useNavigate } from "react-router-dom";
import {
  FaFileAlt,
  FaMapMarkerAlt,
  FaArrowLeft,
  FaSpinner,
  FaExclamationCircle,
} from "react-icons/fa";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import api from "../services/api";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { distanceMeters, formatDistance, parsePoint, toLatLng } from "../utils/location.js";
import { formatDate, formatDateTime, formatTime } from "../utils/time.js";
import { dayStatusMeta } from "../utils/practice.js";
import { Badge, Info, InfoGrid as DayInfoGrid } from "../components/ui.jsx";

// Leaflet icon fix
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Styled components
const Container = styled.div`
  padding: 20px;
  z-index: 0;
  min-height: 100vh;
  min-height: 100dvh;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 30px;
  flex-wrap: wrap;
  gap: 15px;
  z-index: 1;
`;

const BackButton = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: ${(p) => p.theme.cardBg};
  color: ${(p) => p.theme.text};
  border: 1px solid ${(p) => p.theme.border};
  border-radius: 8px;
  text-decoration: none;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  z-index: 1;

  &:hover {
    border-color: ${(p) => p.theme.primary};
  }
`;

const Title = styled.h1`
  font-size: 28px;
  font-weight: 700;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 12px;
`;

const ReportCard = styled.div`
  z-index: 1;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  padding: 30px;
  margin-bottom: 30px;
  max-width: 1200px;
  margin-left: auto;
  margin-right: auto;
`;

const Section = styled.div`
  margin-bottom: 30px;
  padding-bottom: 25px;
  border-bottom: 1px solid #e5e7eb;
  z-index: 1;

  &:last-child {
    border-bottom: none;
    margin-bottom: 0;
  }
`;

const SectionTitle = styled.h2`
  font-size: 20px;
  font-weight: 600;
  color: #3b82f6;
  margin: 0 0 20px 0;
  display: flex;
  align-items: center;
  z-index: 1;
  gap: 10px;
  justify-content: space-between;
`;

const InfoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px;
  z-index: 1;
  margin-bottom: 25px;
`;

const InfoItem = styled.div`
  display: flex;
  flex-direction: column;
  z-index: 1;
  gap: 6px;
`;

const InfoLabel = styled.span`
  font-size: 14px;
  font-weight: 500;
  z-index: 1;
`;

const InfoValue = styled.span`
  font-size: 16px;
  font-weight: 600;
`;

const ReportContent = styled.div`
  z-index: 1;
  border-radius: 8px;
  padding: 20px;
  border: 1px solid #e5e7eb;
  white-space: pre-wrap;
  line-height: 1.6;
  font-size: 16px;
  margin-top: 10px;
`;

const MediaGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 30px;
  margin-top: 20px;
  z-index: 1;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const MediaBox = styled.div`
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  z-index: 1;
  height: 400px;
`;

const MediaHeader = styled.div`
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 1;
`;

const MediaContent = styled.div`
  padding: 20px;
  height: calc(400px - 60px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  overflow: hidden;
`;

const ReportImage = styled.img`
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  z-index: 1;
  border-radius: 4px;
`;

const MapWrapper = styled.div`
  width: 100%;
  height: 100%;
  border-radius: 4px;
  z-index: 1;
  overflow: hidden;

  .leaflet-container {
    width: 100%;
    z-index: 1;
    height: 100%;
  }
`;

const LoadingContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 20px;
  font-size: 16px;
`;

const ErrorContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 20px;
  text-align: center;
  padding: 40px;
  z-index: 1;
  border-radius: 12px;
  border: 1px solid #fecaca;
  max-width: 600px;
  margin: 0 auto;
`;

const ErrorTitle = styled.h3`
  color: #dc2626;
  margin: 0;
  font-size: 20px;
`;

const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 16px;
  gap: 10px;
`;

export default function StudentReportDetail() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [practiceDay, setPracticeDay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // "ok" -> "retrying" (expired link, reload once) -> "failed"
  const [imageState, setImageState] = useState("ok");

  const fetchPracticeDay = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getPracticeDay(id);
      setPracticeDay(data);
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    setImageState("ok");
    fetchPracticeDay();
  }, [fetchPracticeDay]);

  const handleImageError = async () => {
    if (imageState !== "ok") {
      setImageState("failed");
      return;
    }
    // Signed links expire after 1 hour: load the day again once for a fresh link.
    setImageState("retrying");
    try {
      const data = await api.getPracticeDay(id);
      setPracticeDay(data);
    } catch {
      setImageState("failed");
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate(user?.role === "student" ? "/student/dashboard" : "/students");
  };

  if (loading && !practiceDay) {
    return (
      <Container>
        <LoadingContainer>
          <FaSpinner
            size={40}
            style={{ animation: "spin 1s linear infinite" }}
          />
          <div>{t("reportDetail.loading")}</div>
        </LoadingContainer>
        <style>{"@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }"}</style>
      </Container>
    );
  }

  if (error || !practiceDay) {
    return (
      <Container>
        <Header>
          <BackButton type="button" onClick={handleBack}>
            <FaArrowLeft /> {t("common.back")}
          </BackButton>
        </Header>
        <ErrorContainer>
          <FaExclamationCircle size={48} color="#dc2626" />
          <ErrorTitle>{t("reportDetail.error")}</ErrorTitle>
          <p>{error || t("reportDetail.notFound")}</p>
          <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
            <button
              type="button"
              onClick={fetchPracticeDay}
              style={{
                padding: "10px 20px",
                background: "#3b82f6",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontWeight: "500",
              }}
            >
              {t("reportDetail.retry")}
            </button>
          </div>
        </ErrorContainer>
      </Container>
    );
  }

  // practiceDay.reports is ONE report object or null (the name is plural).
  const report = practiceDay.reports || null;
  const position = toLatLng(practiceDay.location);
  const reportPosition = report ? toLatLng(report.location) : null;
  const distance = report ? distanceMeters(parsePoint(practiceDay.location), parsePoint(report.location)) : null;
  const meta = dayStatusMeta(practiceDay.status);
  const student = practiceDay.student_data;

  return (
    <Container>
      <Header>
        <BackButton type="button" onClick={handleBack}>
          <FaArrowLeft /> {t("common.back")}
        </BackButton>
        <Badge $color={meta.badge}>{t(meta.labelKey)}</Badge>
      </Header>
      <ReportCard>
        <Section>
          <SectionTitle>{t("reportView.dayInfo")}</SectionTitle>
          <DayInfoGrid>
            {student && (
              <Info label={t("reportView.student")}>
                {student.first_name} {student.last_name} · {student.group} ({student.direction})
              </Info>
            )}
            {practiceDay.teacher && (
              <Info label={t("reportView.teacher")}>
                {practiceDay.teacher.first_name} {practiceDay.teacher.last_name}
              </Info>
            )}
            <Info label={t("practice.date")}>{formatDate(practiceDay.date)}</Info>
            <Info label={t("today.timeWindow")}>
              {formatTime(practiceDay.start_time)}–{formatTime(practiceDay.end_time)} ({t("common.tashkentTime")})
            </Info>
            <Info label={t("dashboard.organization")}>{practiceDay.org_name}</Info>
            <Info label={t("reportView.duty")}>{practiceDay.duty_name}</Info>
            <Info label={t("practice.address")}>{practiceDay.address}</Info>
            {practiceDay.target && <Info label={t("reportView.target")}>{practiceDay.target}</Info>}
          </DayInfoGrid>
        </Section>

        {report && (
          <Section>
            <InfoGrid>
              <InfoItem>
                <InfoLabel>{t("reportDetail.createdDate")}</InfoLabel>
                <InfoValue>{formatDateTime(report.created_at)}</InfoValue>
              </InfoItem>
              {distance !== null && (
                <InfoItem>
                  <InfoLabel>{t("reportView.distance")}</InfoLabel>
                  <InfoValue>{formatDistance(distance)}</InfoValue>
                </InfoItem>
              )}
            </InfoGrid>
            {report.text && (
              <div style={{ marginTop: "25px" }}>
                <InfoLabel
                  style={{
                    display: "block",
                    marginBottom: "10px",
                    fontSize: "16px",
                    fontWeight: "600",
                  }}
                >
                  {t("reportDetail.reportText")}
                </InfoLabel>
                <ReportContent>{report.text}</ReportContent>
              </div>
            )}

            <MediaGrid>
              <MediaBox>
                <MediaHeader>
                  <FaFileAlt />
                  {t("reportDetail.reportImage")}
                </MediaHeader>
                <MediaContent>
                  {report.image && imageState !== "failed" ? (
                    <a href={report.image} target="_blank" rel="noreferrer" style={{ display: "contents" }}>
                      <ReportImage
                        src={api.getImageUrl(report.image)}
                        alt={t("reportDetail.reportImage")}
                        onError={handleImageError}
                        onLoad={() => imageState === "retrying" && setImageState("ok")}
                      />
                    </a>
                  ) : (
                    <EmptyState>
                      <FaFileAlt size={48} color="#9ca3af" />
                      <div>{t("reportDetail.imageMissing")}</div>
                    </EmptyState>
                  )}
                </MediaContent>
              </MediaBox>

              <MediaBox>
                <MediaHeader>
                  <FaMapMarkerAlt />
                  {t("reportDetail.location")}
                </MediaHeader>
                <MediaContent>
                  {position || reportPosition ? (
                    <MapWrapper>
                      <MapContainer
                        center={reportPosition || position}
                        zoom={15}
                        style={{ width: "100%", height: "100%" }}
                      >
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />
                        {/* practice place: 500 m circle */}
                        {position && (
                          <Circle
                            center={position}
                            radius={500}
                            pathOptions={{
                              fillColor: "red",
                              color: "red",
                              weight: 2,
                              opacity: 0.5,
                              fillOpacity: 0.2,
                            }}
                          />
                        )}
                        {/* where the student sent the report from */}
                        {reportPosition && <Marker position={reportPosition} />}
                      </MapContainer>
                    </MapWrapper>
                  ) : (
                    <EmptyState>
                      <FaMapMarkerAlt size={48} color="#9ca3af" />
                      <div>{t("reportDetail.locationMissing")}</div>
                    </EmptyState>
                  )}
                </MediaContent>
              </MediaBox>
            </MediaGrid>
          </Section>
        )}

        {!report && (
          <Section>
            <SectionTitle>
              <FaFileAlt />
              {t("reportDetail.report")}
            </SectionTitle>
            <div style={{ textAlign: "center", padding: "40px" }}>
              <FaExclamationCircle size={48} color="#9ca3af" />
              <h3 style={{ color: "#6b7280", margin: "20px 0 10px 0" }}>
                {t("reportDetail.reportMissing")}
              </h3>
              <p style={{ color: "#9ca3af" }}>
                {practiceDay.status === "rejected" ? t("reportForm.missed") : t("reportDetail.studentNotUploaded")}
              </p>
            </div>
          </Section>
        )}
      </ReportCard>
    </Container>
  );
}
