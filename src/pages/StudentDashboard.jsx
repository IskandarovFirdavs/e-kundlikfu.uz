import { useState, useEffect, useCallback, useMemo } from "react";
import styled from "styled-components";
import { FaUserGraduate, FaFileAlt, FaCheckCircle, FaTimesCircle, FaHourglassHalf, FaCalendarAlt } from "react-icons/fa";
import { PiStudentBold } from "react-icons/pi";
import { FaLocationDot } from "react-icons/fa6";
import { MdAccessTime } from "react-icons/md";
import { FaEyeSlash } from "react-icons/fa6";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import useRefreshOnFocus from "../hooks/useRefreshOnFocus.js";
import { getErrorMessage } from "../utils/errors.js";
import { formatDate, formatDuration, formatTime, practiceDateTime } from "../utils/time.js";
import {
  dayStatusMeta,
  msUntilNextStatusChange,
  pickFocusDay,
  practiceProgress,
  sortPracticeDays,
} from "../utils/practice.js";
import {
  BigButton,
  Button,
  ButtonRow,
  Message,
  StatCard,
  StatIcon,
  StatLabel,
  StatNumber,
} from "../components/ui.jsx";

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
  gap: 24px;
  margin-bottom: 24px;

  @media (max-width: 1200px) {
    gap: 20px;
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
  &[aria-disabled="true"] {
    cursor: default;
  }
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
    grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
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

const MobileTableCell = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 15px;
  color: ${(props) => props.theme.text};
  padding: 8px 0;
  @media (max-width: 768px) {
    gap: 10px;
    font-size: 14px;
  }

  @media (max-width: 480px) {
    gap: 8px;
    font-size: 14px;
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
    gap: 2px;
    width: 100%;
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

  @media (max-width: 860px) {
    display: none;
  }
  @media (max-width: 768px) {
    padding: 6px 10px;
    font-size: 13px;
    min-width: 50px;
  }

  @media (max-width: 480px) {
    padding: 8px 12px;
    font-size: 14px;
    min-width: 60px;
    justify-self: start;
    margin-top: 4px;
  }
`;

const ScoreBadge2 = styled.div`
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

const RoleBadge = styled.span`
  background-color: ${(props) => props.$badgeColor};
  color: ${(props) => props.$textColor};
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  margin-left: 10px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const UserInfoRow = styled.div`
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 10px;
  flex-wrap: wrap;
`;

const UserInfoText = styled.span`
  font-size: 16px;
  color: ${(props) => props.theme.text}80;

  @media (max-width: 768px) {
    font-size: 14px;
  }
`;

const EmptyState = styled.div`
  text-align: center;
  padding: 60px 20px;
  color: ${(props) => props.theme.text}60;

  svg {
    font-size: 64px;
    margin-bottom: 20px;
    opacity: 0.5;
  }

  p {
    margin: 10px 0;
    font-size: 16px;
  }
`;

const LoadingSpinner = styled.div`
  text-align: center;
  padding: 60px;
  color: ${(props) => props.theme.primary};

  svg {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }
`;

const TodayCard = styled.div`
  background-color: ${(props) => props.theme.cardBg};
  border-radius: 8px;
  padding: 20px 30px;
  box-shadow: 0 1px 3px ${(props) => props.theme.cardShadow};
  margin-bottom: 24px;
  border-left: 5px solid ${(p) => p.$color};
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;

  h3 {
    margin: 0 0 6px;
    font-size: 20px;
  }
  p {
    margin: 4px 0;
    opacity: 0.85;
  }
  .countdown {
    font-size: 26px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: ${(p) => p.$color};
  }

  @media (max-width: 480px) {
    padding: 15px;
    .countdown {
      font-size: 22px;
    }
  }
`;

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function TodayBlock({ day, allFinished }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const now = useNow();

  if (!day) {
    return (
      <TodayCard $color={allFinished ? "#10b981" : "#6b7280"}>
        <div>
          <h3>{t("today.title")}</h3>
          <p>{allFinished ? t("today.allDone") : t("today.none")}</p>
        </div>
        {allFinished && (
          <Button as={Link} to="/student/final-report">
            <FaFileAlt /> {t("today.openFinal")}
          </Button>
        )}
      </TodayCard>
    );
  }

  const meta = dayStatusMeta(day.status);
  const start = practiceDateTime(day.date, day.start_time);
  const end = practiceDateTime(day.date, day.end_time);
  const isOpen = day.status === "pending";
  const target = isOpen ? end : start;
  const remaining = target ? target.getTime() - now.getTime() : 0;

  return (
    <TodayCard $color={meta.badge}>
      <div>
        <h3>{isOpen || day.status === "success" ? t("today.current") : t("today.next")}</h3>
        <p>
          <strong>{day.org_name}</strong> · {formatDate(day.date)} · {formatTime(day.start_time)}–
          {formatTime(day.end_time)} ({t("common.tashkentTime")})
        </p>
        <p>{day.address}</p>
        {day.status === "success" && <p>✓ {t("today.sent")}</p>}
        {day.status !== "success" && remaining > 0 && (
          <p>
            {isOpen ? t("today.endsIn") : t("today.startsIn")}{" "}
            <span className="countdown">{formatDuration(remaining)}</span>
          </p>
        )}
      </div>
      <ButtonRow>
        {isOpen && (
          <BigButton type="button" $color="#f59e0b" onClick={() => navigate(`/student/practise/create/${day.id}`)}>
            {t("today.sendReport")}
          </BigButton>
        )}
        {day.status === "success" && (
          <Button as={Link} to={`/student/practise/${day.id}`}>
            {t("today.viewReport")}
          </Button>
        )}
      </ButtonRow>
    </TodayCard>
  );
}

export default function StudentDashboard() {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const { user: userData, refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice] = useState(location.state?.notice || "");

  const load = useCallback(async () => {
    try {
      setError(null);
      await refreshUser();
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshUser]);

  // Always load fresh data (statuses depend on the current time, file links expire).
  useEffect(() => {
    load();
  }, [load]);

  // The success notice from the report form is shown once.
  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  useRefreshOnFocus(load);

  const practiceDays = useMemo(() => sortPracticeDays(userData?.practice_days), [userData]);
  const progress = useMemo(() => practiceProgress(practiceDays), [practiceDays]);
  const focusDay = useMemo(() => pickFocusDay(practiceDays), [practiceDays]);
  const allFinished = progress.total > 0 && progress.open === 0 && progress.upcoming === 0;

  // Reload when the start or end time of a shown day passes (the status changes then).
  useEffect(() => {
    const wait = msUntilNextStatusChange(practiceDays);
    if (wait === null || wait > 24 * 60 * 60 * 1000) return undefined;
    const id = setTimeout(load, wait + 2000);
    return () => clearTimeout(id);
  }, [practiceDays, load]);

  const getStatusColors = (status) => {
    const meta = dayStatusMeta(status);
    const icons = { success: "✓", no_permission: <FaEyeSlash />, pending: "!", rejected: "X" };
    return {
      badge: meta.badge,
      text: meta.text,
      icon: icons[status] || <FaEyeSlash />,
      label: t(meta.labelKey),
      // pending: send a report, success: view the report
      link:
        status === "pending"
          ? `/student/practise/create/`
          : status === "success"
            ? `/student/practise/`
            : null,
    };
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case "admin":
        return { badge: "#3b82f6", text: "#ffffff" };
      case "teacher":
        return { badge: "#10b981", text: "#ffffff" };
      case "student":
        return { badge: "#f59e0b", text: "#ffffff" };
      case "rector":
        return { badge: "#8b5cf6", text: "#ffffff" };
      case "dean":
        return { badge: "#ec4899", text: "#ffffff" };
      default:
        return { badge: "#6b7280", text: "#ffffff" };
    }
  };

  const getRoleDisplay = (role) => t(`role.${role}`) || role;

  if (loading && !userData?.practice_days) {
    return (
      <DashboardContainer>
        <LoadingSpinner>
          <FaUserGraduate />
          <p>{t("dashboard.loading")}</p>
        </LoadingSpinner>
      </DashboardContainer>
    );
  }

  if (error && !userData) {
    return (
      <DashboardContainer>
        <EmptyState>
          <FaEyeSlash />
          <p>{t("dashboard.loadError")}</p>
          <p style={{ fontSize: "14px", opacity: 0.7 }}>{error}</p>
          <Button type="button" onClick={load}>
            {t("common.retry")}
          </Button>
        </EmptyState>
      </DashboardContainer>
    );
  }

  if (!userData) {
    return (
      <DashboardContainer>
        <EmptyState>
          <FaUserGraduate />
          <p>{t("dashboard.noUser")}</p>
          <p style={{ fontSize: "14px", opacity: 0.7 }}>
            {t("dashboard.loginPrompt")}
          </p>
        </EmptyState>
      </DashboardContainer>
    );
  }

  const stats = [
    { key: "total", value: progress.total, color: "#3b82f6", Icon: FaCalendarAlt },
    { key: "done", value: progress.done, color: "#10b981", Icon: FaCheckCircle },
    { key: "missed", value: progress.missed, color: "#ef4444", Icon: FaTimesCircle },
    { key: "upcoming", value: progress.upcoming + progress.open, color: "#f59e0b", Icon: FaHourglassHalf },
  ];

  return (
    <DashboardContainer>
      {notice && <Message type="success">{notice}</Message>}
      {error && <Message type="error">{error}</Message>}

      <TodayBlock day={focusDay} allFinished={allFinished} />

      {progress.total > 0 && (
        <StatsGrid>
          {stats.map((stat) => {
            const Icon = stat.Icon;
            return (
              <StatCard as="div" key={stat.key}>
                <StatIcon $color={stat.color}>
                  <Icon />
                </StatIcon>
                <div>
                  <StatLabel>{t(`progress.${stat.key}`)}</StatLabel>
                  <StatNumber>{stat.value}</StatNumber>
                </div>
              </StatCard>
            );
          })}
        </StatsGrid>
      )}

      <PracticeDaysSection>
        <HeaderRow>
          <div>
            <SectionTitle>
              {userData.first_name} {userData.last_name}
              <RoleBadge
                $badgeColor={getRoleBadgeColor(userData.role).badge}
                $textColor={getRoleBadgeColor(userData.role).text}
              >
                {getRoleDisplay(userData.role)}
              </RoleBadge>
            </SectionTitle>

            <UserInfoRow>
              {userData.group && (
                <UserInfoText>
                  {t("dashboard.group")} {userData.group.group_number}
                </UserInfoText>
              )}

              {userData.attached_teacher && (
                <UserInfoText>
                  {t("dashboard.teacher")} {userData.attached_teacher.first_name}{" "}
                  {userData.attached_teacher.last_name}
                </UserInfoText>
              )}
            </UserInfoRow>
          </div>
          <Count style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <Counter>{practiceDays.length} {t("dashboard.practiceDaysCount")}</Counter>
            <Button as={Link} to="/student/final-report">
              <FaFileAlt /> {t("nav.myFinalReport")}
            </Button>
          </Count>
        </HeaderRow>

        {practiceDays.length === 0 ? (
          <EmptyState>
            <FaUserGraduate />
            <p>{t("dashboard.noAssignedTitle")}</p>
            <p style={{ fontSize: "14px", opacity: 0.7 }}>
              {t("dashboard.teacherWillAssign")}
            </p>
          </EmptyState>
        ) : (
          practiceDays.map((prc) => {
            const colors = getStatusColors(prc.status);
            const to = colors.link ? `${colors.link}${prc.id}` : "#";
            return (
              <TableRow
                key={prc.id}
                to={to}
                title={colors.label}
                aria-disabled={!colors.link}
                tabIndex={colors.link ? 0 : -1}
                onClick={(e) => {
                  if (!colors.link) e.preventDefault();
                }}
              >
                <TableCell>
                  <CellIcon $badgeColor={colors.badge} $textColor={colors.text} aria-label={colors.label}>
                    {colors.icon}
                  </CellIcon>
                  <CellContent>
                    <CellIconWrapper>
                      <PiStudentBold />
                      <CellLabel>{t("dashboard.supervisor")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{prc.duty_name}</CellValue>
                    <CellLabel>{colors.label}</CellLabel>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <FaLocationDot />
                      <CellLabel>{t("dashboard.organization")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{prc.org_name || t("dashboard.notSpecified")}</CellValue>
                    <CellLabel>{prc.address}</CellLabel>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <MdAccessTime />
                      <CellLabel>{t("dashboard.startTime")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{formatTime(prc.start_time)}</CellValue>
                  </CellContent>
                </TableCell>
                <TableCell>
                  <CellContent>
                    <CellIconWrapper>
                      <MdAccessTime />
                      <CellLabel>{t("dashboard.endTime")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>{formatTime(prc.end_time)}</CellValue>
                  </CellContent>
                </TableCell>
                <MobileTable>
                  <CellIcon $badgeColor={colors.badge} $textColor={colors.text}>
                    {colors.icon}
                  </CellIcon>
                  <MobileTableCell>
                    <CellContent>
                      <CellIconWrapper>
                        <FaLocationDot />
                        <CellLabel>{t("dashboard.organization")}</CellLabel>
                      </CellIconWrapper>
                      <CellValue>{prc.org_name || t("dashboard.notSpecified")}</CellValue>
                      <CellLabel>
                        {formatTime(prc.start_time)}–{formatTime(prc.end_time)} · {colors.label}
                      </CellLabel>
                    </CellContent>
                  </MobileTableCell>
                  <ScoreBadge2 $badgeColor={colors.badge} $textColor={colors.text}>
                    {formatDate(prc.date)}
                  </ScoreBadge2>
                </MobileTable>
                <ScoreBadge $badgeColor={colors.badge} $textColor={colors.text}>
                  {formatDate(prc.date)}
                </ScoreBadge>
              </TableRow>
            );
          })
        )}
      </PracticeDaysSection>
    </DashboardContainer>
  );
}
