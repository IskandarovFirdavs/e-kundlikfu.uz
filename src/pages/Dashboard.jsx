import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { MdGroups, MdEventNote, MdTrendingUp, MdDescription, MdVerified, MdPendingActions, MdWarning } from "react-icons/md";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { TodayBlock, Charts, BreakdownTable, AttentionBlock, DetailsBlock } from "../components/DashboardParts.jsx";
import useDashboard from "../hooks/useDashboard.js";
import {
  PageContainer, HeaderRow, SectionTitle, Muted, StatsGrid, StatCard, StatIcon, StatLabel, StatNumber,
  Button, SecondaryButton, Message, Input, Badge,
} from "../components/ui.jsx";
import {
  dashboardSearch, formatRate, hasWaitingCard, isLowRate, levelTitleKey, readDateRange, translateKey,
  validateRange, waitingLink,
} from "../utils/dashboard.js";

const Filters = styled.div`
  display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; padding: 0 30px 12px;
  label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 600; }
  @media (max-width: 768px) { padding: 0 20px 12px; }
  @media (max-width: 480px) {
    padding: 0 10px 12px; flex-direction: column; align-items: stretch;
    label, input, button { width: 100%; }
  }
`;
const Skeleton = styled.div`
  height: 84px; border-radius: 15px; opacity: 0.35; background: ${(p) => p.theme.statCard};
  animation: pulse 1.2s ease-in-out infinite;
  @keyframes pulse { 50% { opacity: 0.15; } }
`;
const Padded = styled.div`padding: 0 30px; @media (max-width: 768px) { padding: 0 20px; } @media (max-width: 480px) { padding: 0 10px; }`;

export default function Dashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const range = useMemo(() => readDateRange(searchParams), [searchParams]);
  const rangeProblem = validateRange(range);

  // An invalid range is never sent to the server.
  const { data, loading, error, refresh } = useDashboard(rangeProblem ? { dateFrom: "", dateTo: "" } : range);

  const changeRange = (patch) => {
    const next = { ...range, ...patch };
    const search = new URLSearchParams(dashboardSearch(next));
    setSearchParams(search, { replace: true });
  };

  const level = data?.scope?.level;
  const role = data?.scope?.role || user?.role;
  const waitingPath = waitingLink(role);

  return (
    <PageContainer>
      <HeaderRow>
        <SectionTitle>{level ? t(levelTitleKey(level)) : t("dashboard.pageTitle")}</SectionTitle>
        <SecondaryButton type="button" onClick={refresh} disabled={loading}>{t("dashboard.refresh")}</SecondaryButton>
      </HeaderRow>

      <Filters>
        <label>{t("dashboard.dateFrom")}
          <Input type="date" value={range.dateFrom} max={range.dateTo || undefined} onChange={(e) => changeRange({ dateFrom: e.target.value })} />
        </label>
        <label>{t("dashboard.dateTo")}
          <Input type="date" value={range.dateTo} min={range.dateFrom || undefined} onChange={(e) => changeRange({ dateTo: e.target.value })} />
        </label>
        <Button type="button" onClick={() => setSearchParams({}, { replace: true })} disabled={!range.dateFrom && !range.dateTo}>
          {t("dashboard.clear")}
        </Button>
      </Filters>
      <Padded><Muted>{t("dashboard.filterNote")}</Muted></Padded>

      <Padded>
        {rangeProblem && <Message type="error">{t("dashboard.errors.dateOrder")}</Message>}
        {error?.kind === "forbidden" && <Message type="error">{t("dashboard.errors.forbidden")}</Message>}
        {error?.kind === "badRequest" && (
          <Message type="error">
            {Object.values(error.fieldErrors).flat().map((m) => translateKey(m, t)).join(" ") || t("dashboard.errors.loadFailed")}
          </Message>
        )}
        {error && !["forbidden", "badRequest"].includes(error.kind) && (
          <Message type="error">
            {t("dashboard.errors.loadFailed")}{" "}
            <Button type="button" onClick={refresh}>{t("common.retry")}</Button>
          </Message>
        )}
      </Padded>

      {loading && !data ? (
        <Padded><StatsGrid>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} />)}</StatsGrid></Padded>
      ) : data ? (
        <Padded aria-busy={loading} style={{ opacity: loading ? 0.55 : 1, transition: "opacity .2s" }}>
          {loading && <Muted role="status">{t("dashboard.updating")}</Muted>}
          <StatsGrid $columns={4}>
            <StatCard as="div"><StatIcon $color="#3b82f6"><MdGroups /></StatIcon>
              <div><StatLabel>{t("dashboard.cards.students")}</StatLabel><StatNumber>{data.students.total}</StatNumber></div></StatCard>
            <StatCard as="div"><StatIcon $color="#8b5cf6"><MdEventNote /></StatIcon>
              <div><StatLabel>{t("dashboard.cards.practiceDays")}</StatLabel><StatNumber>{data.practice_days.total}</StatNumber></div></StatCard>
            <StatCard as="div"><StatIcon $color={isLowRate(data.practice_days.report_rate) ? "#ef4444" : "#10b981"}><MdTrendingUp /></StatIcon>
              <div><StatLabel>{t("dashboard.cards.reportRate")}</StatLabel><StatNumber>{formatRate(data.practice_days.report_rate)}</StatNumber></div></StatCard>
            <StatCard as="div"><StatIcon $color="#0ea5e9"><MdDescription /></StatIcon>
              <div><StatLabel>{t("dashboard.cards.reports7")}</StatLabel><StatNumber>{data.reports.last_7_days}</StatNumber></div></StatCard>
            <StatCard as="div"><StatIcon $color="#10b981"><MdVerified /></StatIcon>
              <div><StatLabel>{t("dashboard.cards.finalApproved")}</StatLabel>
                <StatNumber>{data.final_reports.by_status.approved} / {data.final_reports.total}</StatNumber></div></StatCard>
            {hasWaitingCard(data.final_reports) && (
              <StatCard onClick={waitingPath ? () => navigate(waitingPath) : undefined}>
                <StatIcon $color="#f59e0b"><MdPendingActions /></StatIcon>
                <div><StatLabel>{t("dashboard.cards.waitingForMe")}</StatLabel><StatNumber>{data.final_reports.waiting_for_me}</StatNumber></div>
              </StatCard>
            )}
            {data.final_reports.pdf_failed > 0 && (
              <StatCard as="div"><StatIcon $color="#ef4444"><MdWarning /></StatIcon>
                <div><StatLabel>{t("dashboard.cards.pdfErrors")}</StatLabel>
                  <StatNumber>{data.final_reports.pdf_failed}</StatNumber>
                  <Badge $color="#ef4444">{t("dashboard.cards.pdfFailedHint", { n: data.final_reports.pdf_failed })}</Badge></div></StatCard>
            )}
          </StatsGrid>

          <TodayBlock today={data.today} />
          <Charts data={data} />
          <BreakdownTable breakdown={data.breakdown} />
          <AttentionBlock attention={data.attention} />
          <DetailsBlock data={data} />

          {data.students.without_teacher > 0 && <Muted>{t("dashboard.noTeacher", { n: data.students.without_teacher })}</Muted>}
        </Padded>
      ) : null}
    </PageContainer>
  );
}
