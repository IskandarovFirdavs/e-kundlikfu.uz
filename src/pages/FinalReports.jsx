import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import {
  FaFileAlt,
  FaHourglassHalf,
  FaSignature,
  FaCheckCircle,
  FaTimesCircle,
  FaSync,
  FaExclamationCircle,
} from "react-icons/fa";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import usePolling from "../hooks/usePolling.js";
import useRefreshOnFocus from "../hooks/useRefreshOnFocus.js";
import { PDF_POLL_MS } from "../config.js";
import { getErrorMessage } from "../utils/errors.js";
import { FINAL_STATUS, PDF_STATUS, canApprove, canSign, countByStatus } from "../utils/finalReport.js";
import { formatDateTime } from "../utils/time.js";
import FinalReportActions from "../components/FinalReportActions.jsx";
import {
  Badge,
  Card,
  Counter,
  EmptyState,
  HeaderRow,
  Loading,
  Message,
  PageContainer,
  SearchInput,
  SecondaryButton,
  SectionTitle,
  Spin,
  StatCard,
  StatIcon,
  StatLabel,
  StatNumber,
  StatsGrid,
  Tab,
  Tabs,
} from "../components/ui.jsx";

// Same row look as the Students / Faculties lists.
const Row = styled.div`
  display: grid;
  grid-template-columns: 1.4fr 1.2fr 0.9fr 1fr auto;
  gap: 15px;
  padding: 16px 20px;
  border-bottom: 1px solid ${(p) => p.theme.inputBorder};
  align-items: center;
  border-radius: 8px;
  margin: 4px 0;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background-color: #64646444;
    transform: translateY(-1px);
    box-shadow: 0 2px 8px ${(p) => p.theme.cardShadow};
  }
  &:last-child {
    border-bottom: none;
  }

  @media (max-width: 960px) {
    grid-template-columns: 1fr 1fr;
    border: 1px solid ${(p) => p.theme.inputBorder};
    padding: 12px;
    &:hover {
      transform: none;
    }
  }
`;

const Cell = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;

  small {
    font-size: 12px;
    opacity: 0.7;
  }
  strong {
    font-size: 15px;
    word-break: break-word;
  }
`;

const Toolbar = styled.div`
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 12px;
`;

const STAT_ICONS = {
  pending: FaHourglassHalf,
  signed: FaSignature,
  approved: FaCheckCircle,
  rejected: FaTimesCircle,
};

export default function FinalReports() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const studentFilter = searchParams.get("student") || "";

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [query, setQuery] = useState("");

  const myQueueFilter =
    user?.role === "teacher" ? "waitingMe" : user?.role === "head_of_department" ? "waitingDecision" : "all";
  const [filter, setFilter] = useState(searchParams.get("filter") || myQueueFilter);

  const load = useCallback(async () => {
    const data = await api.getFinalReports(studentFilter ? { student: studentFilter } : undefined);
    setReports(Array.isArray(data) ? data : []);
    return data;
  }, [studentFilter]);

  const reload = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      await load();
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  useRefreshOnFocus(reload);
  const anyGenerating = reports.some((r) => r.pdf_status === "generating");
  usePolling(() => load().catch(() => {}), PDF_POLL_MS, anyGenerating);

  const counts = useMemo(() => countByStatus(reports), [reports]);
  const waitingMe = useMemo(() => reports.filter((r) => canSign(r, user)).length, [reports, user]);
  const waitingDecision = useMemo(() => reports.filter((r) => canApprove(r, user)).length, [reports, user]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (filter === "waitingMe" && !canSign(r, user)) return false;
      if (filter === "waitingDecision" && r.status !== "signed") return false;
      if (["pending", "signed", "approved", "rejected"].includes(filter) && r.status !== filter) return false;
      if (!text) return true;
      const haystack = [r.student?.first_name, r.student?.last_name, r.student?.group, r.student?.direction]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(text);
    });
  }, [reports, filter, query, user]);

  const changeFilter = (value) => {
    setFilter(value);
    const next = new URLSearchParams(searchParams);
    next.set("filter", value);
    setSearchParams(next, { replace: true });
  };

  const handleChanged = (updated, message) => {
    setReports((list) => list.map((r) => (r.id === updated.id ? updated : r)));
    setNotice({ type: "success", text: message });
  };

  const handleConflict = (message) => {
    setNotice({ type: "warning", text: message });
    reload();
  };

  const tabs = [
    ...(user?.role === "teacher" ? [["waitingMe", `${t("finalReport.filterWaitingMe")} (${waitingMe})`]] : []),
    ...(user?.role === "head_of_department"
      ? [["waitingDecision", `${t("finalReport.filterWaitingDecision")} (${counts.signed})`]]
      : []),
    ["all", `${t("common.all")} (${counts.all})`],
    ["pending", `${t("finalStatus.pending")} (${counts.pending})`],
    ["signed", `${t("finalStatus.signed")} (${counts.signed})`],
    ["approved", `${t("finalStatus.approved")} (${counts.approved})`],
    ["rejected", `${t("finalStatus.rejected")} (${counts.rejected})`],
  ];

  return (
    <PageContainer>
      <StatsGrid>
        {["pending", "signed", "approved", "rejected"].map((status) => {
          const Icon = STAT_ICONS[status];
          return (
            <StatCard
              key={status}
              type="button"
              $active={filter === status}
              onClick={() => changeFilter(status)}
            >
              <StatIcon $color={FINAL_STATUS[status].color}>
                <Icon />
              </StatIcon>
              <div>
                <StatLabel>{t(`finalStatus.${status}`)}</StatLabel>
                <StatNumber>{counts[status]}</StatNumber>
              </div>
            </StatCard>
          );
        })}
      </StatsGrid>

      <Card>
        <HeaderRow>
          <SectionTitle>{t("finalReport.listTitle")}</SectionTitle>
          <Counter>
            {t("finalReport.total")}: {counts.all}
            {user?.role === "head_of_department" && waitingDecision > 0 && ` · ${t("finalReport.filterWaitingDecision")}: ${waitingDecision}`}
          </Counter>
        </HeaderRow>

        {notice.text && <Message type={notice.type}>{notice.text}</Message>}
        {error && <Message type="error">{error}</Message>}
        {studentFilter && (
          <Message type="info">
            {t("finalReport.student")} #{studentFilter}{" "}
            <SecondaryButton
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete("student");
                setSearchParams(next, { replace: true });
              }}
            >
              {t("common.all")}
            </SecondaryButton>
          </Message>
        )}

        <Tabs role="tablist">
          {tabs.map(([value, label]) => (
            <Tab key={value} type="button" role="tab" aria-selected={filter === value} $active={filter === value} onClick={() => changeFilter(value)}>
              {label}
            </Tab>
          ))}
        </Tabs>

        <Toolbar>
          <SearchInput
            type="search"
            placeholder={t("students.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("students.search")}
          />
          <SecondaryButton type="button" onClick={reload} disabled={refreshing}>
            {refreshing ? <Spin /> : <FaSync />} {t("common.refresh")}
          </SecondaryButton>
        </Toolbar>

        {loading ? (
          <Loading text={t("common.loading")} />
        ) : visible.length === 0 ? (
          <EmptyState>
            {error ? <FaExclamationCircle /> : <FaFileAlt />}
            <p>{t("finalReport.empty")}</p>
          </EmptyState>
        ) : (
          visible.map((r) => {
            const status = FINAL_STATUS[r.status] || FINAL_STATUS.pending;
            const pdf = PDF_STATUS[r.pdf_status] || PDF_STATUS.generating;
            return (
              <Row
                key={r.id}
                role="link"
                tabIndex={0}
                onClick={() => navigate(`/final-reports/${r.id}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/final-reports/${r.id}`)}
              >
                <Cell>
                  <small>{t("finalReport.student")}</small>
                  <strong>
                    {r.student?.last_name} {r.student?.first_name}
                  </strong>
                  <small>
                    {r.student?.group} · {r.student?.direction}
                  </small>
                </Cell>
                <Cell>
                  <small>{t("finalReport.status")}</small>
                  <span>
                    <Badge $color={status.color}>{t(status.labelKey)}</Badge>
                  </span>
                </Cell>
                <Cell>
                  <small>{t("finalReport.pdf")}</small>
                  <span>
                    <Badge $color={pdf.color}>
                      {r.pdf_status === "generating" && <Spin />}
                      {t(pdf.labelKey)}
                    </Badge>
                  </span>
                </Cell>
                <Cell>
                  <small>{t("finalReport.createdAt")}</small>
                  <strong>{formatDateTime(r.created_at)}</strong>
                  <small>
                    {t("finalReport.reportsCount")}: {r.reports_count}
                  </small>
                </Cell>
                <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <FinalReportActions report={r} onChanged={handleChanged} onConflict={handleConflict} compact />
                </div>
              </Row>
            );
          })
        )}
      </Card>
    </PageContainer>
  );
}
