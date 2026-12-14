import { useState, useEffect, useCallback, useMemo } from "react";
import styled from "styled-components";
import { FaUserGraduate, FaFileAlt } from "react-icons/fa";
import { PiStudentBold } from "react-icons/pi";
import { FaLocationDot } from "react-icons/fa6";
import { MdAccessTime } from "react-icons/md";
import { FaEyeSlash } from "react-icons/fa6";
import { useParams, Link } from "react-router-dom";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import useRefreshOnFocus from "../hooks/useRefreshOnFocus.js";
import { getErrorMessage } from "../utils/errors.js";
import { formatDate, formatTime } from "../utils/time.js";
import { dayStatusMeta, practiceProgress, sortPracticeDays } from "../utils/practice.js";
import { Button, Loading, Message } from "../components/ui.jsx";

const DashboardContainer = styled.div`
  color: ${(p) => p.theme.text};
  padding: 30px 50px;
  transition: all 0.3s ease;
  background-size: 200% 100%;
  margin-top: -3px;
  position: relative;
  z-index: 0;

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background-size: 200% 100%;
  }

  @media (max-width: 1024px) {
    padding: 25px 30px;
  }

  @media (max-width: 768px) {
    padding: 20px;
  }

  @media (max-width: 480px) {
    padding: 15px 10px;
  }
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 70px;
  margin-bottom: 30px;

  @media (max-width: 1200px) {
    gap: 40px;
  }

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, 1fr);
    gap: 30px;
  }
`;

const SectionTitle = styled.h2`
  margin: 0px;
  font-size: 26px;
  font-weight: 600;
  color: ${(props) => props.theme.text};

  @media (max-width: 768px) {
    font-size: 22px;
  }

  @media (max-width: 480px) {
    font-size: 20px;
  }
`;

const PracticeDaysSection = styled.div`
  background-color: ${(props) => props.theme.cardBg};
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 3px ${(props) => props.theme.cardShadow};

  @media (max-width: 768px) {
    padding: 15px;
  }

  @media (max-width: 480px) {
    padding: 12px 8px;
    border-radius: 6px;
  }
`;

const HeaderRow = styled.div`
  padding: 0px 30px 10px 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid ${(props) => props.theme.inputBorder};

  h2 {
    margin: 0;
  }
  @media (max-width: 768px) {
    padding: 0px 20px 10px 20px;
  }

  @media (max-width: 480px) {
    padding: 0px 10px 8px 10px;
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
`;

const Counter = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: ${(props) => props.theme.text};

  @media (max-width: 480px) {
    font-size: 16px;
  }
`;

const TableRow = styled(Link)`
  display: grid;
  grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
  flex-direction: column-reverse;
  gap: 15px;
  padding: 20px;
  border-bottom: 1px solid ${(props) => props.theme.inputBorder};
  align-items: center;
  transition: all 0.2s ease;
  border-radius: 8px;
  margin: 4px 0;
  text-decoration: none;
  color: inherit;

  &:hover {
    background-color: #64646444;
    transform: translateY(-1px);
    box-shadow: 0 2px 8px ${(props) => props.theme.cardShadow};
    cursor: pointer;
    text-decoration: none;
    color: inherit;
  }

  &:last-child {
    border-bottom: none;
  }

  @media (max-width: 1024px) {
    grid-template-columns: 1fr 1fr 1fr 1fr;
    gap: 12px;
  }

  @media (max-width: 860px) {
    padding: 12px 8px;
    border: 1px solid ${(props) => props.theme.inputBorder};
    border-radius: 6px;
    display: flex;
    align-items: center;
    &:hover {
      transform: none;
      box-shadow: 0 2px 4px ${(props) => props.theme.cardShadow};
    }
  }
`;

const TableCell = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 15px;
  color: ${(props) => props.theme.text};
  padding: 8px 0;

  @media (max-width: 860px) {
    gap: 10px;
    font-size: 14px;
    display: none;
  }

  @media (max-width: 480px) {
    gap: 8px;
    font-size: 13px;
  }
`;

const MobileTable = styled.div`
  display: none;
  @media (max-width: 860px) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
  }
`;

const CellIcon = styled.div`
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  background-color: ${(props) => props.$badgeColor};
  color: ${(props) => props.$textColor};
  flex-shrink: 0;
  font-weight: bold;

  @media (max-width: 768px) {
    width: 28px;
    height: 28px;
    font-size: 14px;
  }

  @media (max-width: 480px) {
    width: 24px;
    height: 24px;
    font-size: 12px;
  }
`;

const CellContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  @media (max-width: 480px) {
    font-size: 10px;
  }
`;

const CellIconWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${(props) => props.theme.text};
  font-size: 16px;

  @media (max-width: 768px) {
    font-size: 14px;
    gap: 6px;
  }

  @media (max-width: 480px) {
    font-size: 13px;
  }
`;

const CellLabel = styled.span`
  font-size: 13px;
  opacity: 0.7;
  display: block;
  font-weight: 500;

  @media (max-width: 768px) {
    font-size: 12px;
  }

  @media (max-width: 480px) {
    font-size: 11px;
  }
`;

const CellValue = styled.span`
  font-weight: 600;
  display: block;
  font-size: 15px;

  @media (max-width: 768px) {
    font-size: 14px;
  }

  @media (max-width: 480px) {
    font-size: 13px;
    word-break: break-word;
  }
`;

const ScoreBadge = styled.div`
  background-color: ${(props) => props.$badgeColor};
  color: ${(props) => props.$textColor};
  padding: 8px 12px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 14px;
  text-align: center;
  min-width: 60px;
  border: 1px solid ${(props) => props.$textColor}20;

  @media (max-width: 768px) {
    padding: 6px 10px;
    font-size: 13px;
    min-width: 50px;
  }

  @media (max-width: 480px) {
    width: 40%;
    font-size: 12px;
  }
`;

const Count = styled.div``;

const DaysMap = styled.div`
  text-align: center;
  padding: 40px 20px;
  color: ${(props) => props.theme.text};
  opacity: 0.7;
  svg {
    font-size: 48px;
    margin-bottom: 16px;
  }
`;

const DesktopDate = styled(ScoreBadge)`
  @media (max-width: 860px) {
    display: none;
  }
`;

export default function StudentDetail() {
  const { t } = useLanguage();
  const { id } = useParams();
  const studentId = id;

  const [day, setDay] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!studentId) return;
    try {
      setError(null);
      const data = await api.getUserById(studentId);
      setDay(data);
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useRefreshOnFocus(load);

  const days = useMemo(() => sortPracticeDays(day?.practice_days), [day]);
  const progress = useMemo(() => practiceProgress(days), [days]);

  const getStatusColors = (status) => {
    const meta = dayStatusMeta(status);
    const icons = { success: "✓", no_permission: <FaEyeSlash />, pending: "!", rejected: "X" };
    return { badge: meta.badge, text: meta.text, icon: icons[status] || <FaEyeSlash />, label: t(meta.labelKey) };
  };

  if (!studentId) return <DashboardContainer>{t("studentDetail.noId")}</DashboardContainer>;
  if (loading && !day) return <DashboardContainer><Loading text={t("studentDetail.loading")} /></DashboardContainer>;
  if (error && !day)
    return (
      <DashboardContainer>
        <Message type="error">{error}</Message>
        <Button type="button" onClick={load}>{t("common.retry")}</Button>
      </DashboardContainer>
    );
  if (!day) return <DashboardContainer>{t("studentDetail.noData")} {studentId}</DashboardContainer>;

  return (
    <DashboardContainer>
      {error && <Message type="error">{error}</Message>}
      <PracticeDaysSection>
        <HeaderRow>
          <SectionTitle>
            {day.first_name} {day.last_name}
            <br />
            <p style={{ fontSize: "16px", opacity: 0.7, margin: "0px" }}>
              {day.attached_teacher
                ? `${day.attached_teacher.first_name} ${day.attached_teacher.last_name}`
                : t("dashboard.notSpecified")}{" "}
              || {day.group?.group_number || "—"} - {t("studentDetail.group")}
            </p>
            <p style={{ fontSize: "14px", opacity: 0.7, margin: "4px 0 0" }}>
              {t("progress.done")}: {progress.done} · {t("progress.missed")}: {progress.missed} ·{" "}
              {t("progress.upcoming")}: {progress.upcoming + progress.open} · {t("progress.total")}: {progress.total}
            </p>
          </SectionTitle>
          <Count style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <Counter>{days.length} {t("studentDetail.practiceCount")}</Counter>
            {day.role === "student" && (
              <Button as={Link} to={`/final-reports?student=${day.id}&filter=all`}>
                <FaFileAlt /> {t("students.finalReports")}
              </Button>
            )}
          </Count>
        </HeaderRow>

        {days.length === 0 ? (
          <DaysMap>
            <FaUserGraduate />
            <p>{t("studentDetail.noPractices")}</p>
          </DaysMap>
        ) : (
          days.map((prc) => {
            const colors = getStatusColors(prc.status);
            return (
              <TableRow key={prc.id} to={`/student/practise/${prc.id}`} title={colors.label}>
                <TableCell>
                  <CellIcon $badgeColor={colors.badge} $textColor={colors.text} aria-label={colors.label}>
                    {colors.icon}
                  </CellIcon>
                  <CellContent>
                    <CellIconWrapper>
                      <PiStudentBold />
                      <CellLabel>{t("studentDetail.supervisor")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{prc.duty_name}</CellValue>
                    <CellLabel>{colors.label}</CellLabel>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <FaLocationDot />
                      <CellLabel>{t("studentDetail.organization")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{prc.org_name}</CellValue>
                    <CellLabel>{prc.address}</CellLabel>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <MdAccessTime />
                      <CellLabel>{t("studentDetail.startTime")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{formatTime(prc.start_time)}</CellValue>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <MdAccessTime />
                      <CellLabel>{t("studentDetail.endTime")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{formatTime(prc.end_time)}</CellValue>
                  </CellContent>
                </TableCell>
                <MobileTable>
                  <CellIcon $badgeColor={colors.badge} $textColor={colors.text}>
                    {colors.icon}
                  </CellIcon>
                  <CellContent>
                    <CellIconWrapper>
                      <FaLocationDot />
                      <CellLabel>{t("studentDetail.organization")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{prc.org_name || t("dashboard.notSpecified")}</CellValue>
                    <CellLabel>{colors.label}</CellLabel>
                  </CellContent>
                  <ScoreBadge
                    style={{ display: "flex", justifyContent: "center" }}
                    $badgeColor={colors.badge}
                    $textColor={colors.text}
                  >
                    {formatDate(prc.date)}
                  </ScoreBadge>
                </MobileTable>
                <DesktopDate $badgeColor={colors.badge} $textColor={colors.text}>
                  {formatDate(prc.date)}
                </DesktopDate>
              </TableRow>
            );
          })
        )}
      </PracticeDaysSection>
    </DashboardContainer>
  );
}
