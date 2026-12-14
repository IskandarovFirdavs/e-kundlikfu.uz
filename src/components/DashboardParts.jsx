import { useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { useLanguage } from "../context/LanguageContext.jsx";
import { Card, SubTitle, Muted, Badge } from "./ui.jsx";
import {
  STATUS_COLORS, FINAL_COLORS, shortDate, donutSegments, barHeights, topAttention,
  sortBreakdown, breakdownColumnKey, formatRate, isLowRate, detailItems,
} from "../utils/dashboard.js";

const Grid = styled.div`
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-bottom: 24px;
  @media (max-width: 1280px) { grid-template-columns: repeat(2, minmax(0, 1fr)); > :last-child { grid-column: 1 / -1; } }
  @media (max-width: 720px) { grid-template-columns: minmax(0, 1fr); gap: 12px; }
`;
const Row = styled.div`display: flex; gap: 24px; flex-wrap: wrap; align-items: center;
  @media (max-width: 480px) { gap: 16px; justify-content: space-between; }`;
const Legend = styled.ul`
  list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 14px;
  li { display: flex; align-items: center; gap: 8px; }
  i { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
`;
const Big = styled.div`font-size: 26px; font-weight: 700; @media (max-width: 480px) { font-size: 22px; }`;
const TableWrap = styled.div`
  overflow-x: auto;
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { padding: 10px 12px; @media (max-width: 480px) { padding: 8px; font-size: 13px; } text-align: right; border-bottom: 1px solid ${(p) => p.theme.inputBorder}; white-space: nowrap; }
  th:first-child, td:first-child { text-align: left; }
  th button { all: unset; cursor: pointer; font-weight: 700; }
  th button:focus-visible { outline: 2px solid ${(p) => p.theme.primary}; }
  tr[data-low="true"] td { background: #ef444414; }
`;
const AttentionList = styled.ul`
  list-style: none; margin: 0; padding: 0; display: grid; gap: 8px;
  li { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; }
  a { color: inherit; font-weight: 600; text-decoration: none; }
  a:hover { text-decoration: underline; }
`;

export function TodayBlock({ today }) {
  const { t } = useLanguage();
  const items = [
    ["practiceDays", today.practice_days],
    ["inProgress", today.in_progress],
    ["withReport", today.with_report],
  ];
  return (
    <Card style={{ marginBottom: 24 }}>
      <SubTitle>{t("dashboard.today.title")}</SubTitle>
      <Row>
        {items.map(([key, value]) => (
          <div key={key}><Big>{value}</Big><Muted>{t(`dashboard.today.${key}`)}</Muted></div>
        ))}
      </Row>
    </Card>
  );
}

// 14 bars, oldest first. Plain SVG, no chart library.
export function ReportsPerDayChart({ days }) {
  const { t } = useLanguage();
  const counts = days.map((d) => d.count);
  const heights = barHeights(counts);
  const W = 420, H = 160, pad = 24, slot = (W - pad) / Math.max(days.length, 1);
  const total = counts.reduce((a, b) => a + (Number(b) || 0), 0);
  const label = `${t("dashboard.charts.reportsPerDay")}: ${total}`;
  return (
    <Card>
      <SubTitle>{t("dashboard.charts.reportsPerDay")}</SubTitle>
      {days.length === 0 || total === 0 ? <Muted>{t("dashboard.noData")}</Muted> : null}
      <svg viewBox={`0 0 ${W} ${H + 22}`} width="100%" role="img" aria-label={label}>
        <line x1={pad} y1={H} x2={W} y2={H} stroke="currentColor" opacity="0.25" />
        {days.map((d, i) => {
          const h = Math.round(heights[i] * (H - 20));
          const x = pad + i * slot + slot * 0.15;
          return (
            <g key={d.date}>
              <title>{`${shortDate(d.date)}: ${d.count}`}</title>
              <rect x={x} y={H - h} width={slot * 0.7} height={h} rx="3" fill="#3b82f6" />
              {d.count > 0 && <text x={x + slot * 0.35} y={H - h - 4} fontSize="9" textAnchor="middle" fill="currentColor">{d.count}</text>}
              {i % 2 === 0 && <text x={x + slot * 0.35} y={H + 14} fontSize="8" textAnchor="middle" fill="currentColor" opacity="0.7">{shortDate(d.date)}</text>}
            </g>
          );
        })}
      </svg>
    </Card>
  );
}

const R = 15.9155; // circumference = 100
export function StatusDonut({ title, byStatus, keys, colors, labelFor }) {
  const { t } = useLanguage();
  const parts = donutSegments(byStatus, keys);
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <Card>
      <SubTitle>{title}</SubTitle>
      <Row>
        <svg viewBox="0 0 42 42" width="140" height="140" role="img" aria-label={`${title}: ${total}`}>
          <circle cx="21" cy="21" r={R} fill="none" stroke="currentColor" opacity="0.12" strokeWidth="6" />
          {parts.map((p) => (
            <circle key={p.key} cx="21" cy="21" r={R} fill="none" stroke={colors[p.key]} strokeWidth="6"
              strokeDasharray={`${p.fraction * 100} ${100 - p.fraction * 100}`} strokeDashoffset={25 - p.offset * 100}>
              <title>{`${labelFor(p.key)}: ${p.value}`}</title>
            </circle>
          ))}
          <text x="21" y="23" textAnchor="middle" fontSize="7" fontWeight="700" fill="currentColor">{total}</text>
        </svg>
        <Legend>
          {keys.map((k) => (<li key={k}><i style={{ background: colors[k] }} />{labelFor(k)}: <b>{byStatus[k]}</b></li>))}
        </Legend>
      </Row>
      {total === 0 && <Muted>{t("dashboard.noData")}</Muted>}
    </Card>
  );
}

export function FinalStatusBars({ byStatus }) {
  const { t } = useLanguage();
  const keys = ["pending", "signed", "approved", "rejected"];
  const heights = barHeights(keys.map((k) => byStatus[k]));
  const total = keys.reduce((s, k) => s + byStatus[k], 0);
  return (
    <Card>
      <SubTitle>{t("dashboard.charts.finalStatus")}</SubTitle>
      {keys.map((k, i) => (
        <div key={k} style={{ display: "grid", gridTemplateColumns: "120px 1fr 36px", gap: 8, alignItems: "center", margin: "8px 0", fontSize: 14 }}>
          <span>{t(`finalStatus.${k}`)}</span>
          <div style={{ background: "#94a3b822", borderRadius: 6, height: 14 }}>
            <div style={{ width: `${heights[i] * 100}%`, background: FINAL_COLORS[k], height: "100%", borderRadius: 6 }} />
          </div>
          <b>{byStatus[k]}</b>
        </div>
      ))}
      {total === 0 && <Muted>{t("dashboard.noData")}</Muted>}
    </Card>
  );
}

export function Charts({ data }) {
  const { t } = useLanguage();
  return (
    <Grid>
      <ReportsPerDayChart days={data.reports_per_day} />
      <StatusDonut
        title={t("dashboard.charts.practiceStatus")}
        byStatus={data.practice_days.by_status}
        keys={["success", "pending", "no_permission", "rejected"]}
        colors={STATUS_COLORS}
        labelFor={(k) => t(`dashboard.status.${k}`)}
      />
      <FinalStatusBars byStatus={data.final_reports.by_status} />
    </Grid>
  );
}

const COLUMNS = [
  ["name", null], ["students", "students"], ["practice_days", "practiceDays"], ["done", "done"],
  ["missed", "missed"], ["report_rate", "reportRate"], ["final_reports_approved", "approved"],
];

export function BreakdownTable({ breakdown }) {
  const { t } = useLanguage();
  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const rows = sortBreakdown(breakdown.items, sort.key, sort.dir);
  const toggle = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
  return (
    <Card style={{ marginBottom: 24 }}>
      <SubTitle>{t("dashboard.breakdownTitle")}</SubTitle>
      {rows.length === 0 ? <Muted>{t("dashboard.noData")}</Muted> : (
        <TableWrap>
          <table>
            <thead>
              <tr>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                    <button type="button" onClick={() => toggle(key)}>
                      {label ? t(`dashboard.columns.${label}`) : t(breakdownColumnKey(breakdown.by))}
                      {sort.key === key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-low={isLowRate(r.report_rate)}>
                  <td>{r.name}</td><td>{r.students}</td><td>{r.practice_days}</td><td>{r.done}</td><td>{r.missed}</td>
                  <td>{formatRate(r.report_rate)}</td><td>{r.final_reports_approved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </Card>
  );
}

export function AttentionBlock({ attention }) {
  const { t } = useLanguage();
  const rows = topAttention(attention, 10);
  return (
    <Card style={{ marginBottom: 24 }}>
      <SubTitle>{t("dashboard.attention.title")}</SubTitle>
      {rows.length === 0 ? <Muted>{t("dashboard.attention.empty")}</Muted> : (
        <AttentionList>
          {rows.map((s) => (
            <li key={s.student_id}>
              <span><Link to={`/student/${s.student_id}`}>{s.full_name}</Link> <Muted as="span">{s.group}</Muted></span>
              <Badge $color="#ef4444">{t("dashboard.attention.missedDays", { n: s.missed_days })}</Badge>
            </li>
          ))}
        </AttentionList>
      )}
    </Card>
  );
}

export function DetailsBlock({ data }) {
  const { t } = useLanguage();
  return (
    <Card style={{ marginBottom: 24 }}>
      <SubTitle>{t("dashboard.details.title")}</SubTitle>
      <Row>
        {detailItems(data).map(([key, value]) => (
          <div key={key}><Big>{value}</Big><Muted>{t(`dashboard.details.${key}`)}</Muted></div>
        ))}
      </Row>
    </Card>
  );
}
