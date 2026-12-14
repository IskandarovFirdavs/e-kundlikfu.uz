import { useState } from "react";
import styled from "styled-components";
import { FaFilePdf, FaDownload, FaQrcode, FaCheckCircle, FaTimesCircle, FaClock } from "react-icons/fa";
import { useLanguage } from "../context/LanguageContext.jsx";
import { FINAL_STATUS, PDF_STATUS, headSignature, teacherSignature } from "../utils/finalReport.js";
import { formatDateTime } from "../utils/time.js";
import { downloadFile, finalReportFileName, isStale, openInNewTab } from "../utils/files.js";
import { getErrorMessage } from "../utils/errors.js";
import FinalReportActions from "./FinalReportActions.jsx";
import {
  Badge,
  Button,
  ButtonRow,
  Card,
  Info,
  InfoGrid,
  Message,
  SecondaryButton,
  Spin,
  SubTitle,
  TextBlock,
} from "./ui.jsx";

const Timeline = styled.ol`
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const Step = styled.li`
  border: 1px solid ${(p) => (p.$state === "todo" ? p.theme.inputBorder : `${p.$color}66`)};
  background: ${(p) => (p.$state === "todo" ? "transparent" : `${p.$color}12`)};
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  opacity: ${(p) => (p.$state === "todo" ? 0.65 : 1)};

  svg {
    color: ${(p) => (p.$state === "todo" ? "inherit" : p.$color)};
    margin-top: 3px;
    flex-shrink: 0;
  }
  strong {
    display: block;
    font-size: 14px;
  }
  small {
    display: block;
    opacity: 0.75;
    font-size: 12px;
    margin-top: 2px;
  }
`;

const QrBox = styled.div`
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;

  img {
    width: 120px;
    height: 120px;
    border-radius: 8px;
    background: #fff;
    padding: 6px;
    border: 1px solid ${(p) => p.theme.inputBorder};
  }
  a {
    color: ${(p) => p.theme.primary};
    word-break: break-all;
  }
`;

const Section = styled.div`
  margin-top: 20px;
`;

function StatusTimeline({ report }) {
  const { t } = useLanguage();
  const teacher = teacherSignature(report);
  const head = headSignature(report);
  const rejected = report.status === "rejected";
  const approved = report.status === "approved";
  // The signature counts only for the current PDF: after "regenerate" the old one stays in the list.
  const signedCurrentPdf =
    !!teacher &&
    (teacher.pdf_sha256 && report.pdf_sha256
      ? teacher.pdf_sha256 === report.pdf_sha256
      : !report.generated_at || String(teacher.signed_at) >= String(report.generated_at));
  const teacherDone =
    !!teacher && (["signed", "approved"].includes(report.status) || (rejected && signedCurrentPdf));

  return (
    <Timeline>
      <Step $state="done" $color="#10b981">
        <FaCheckCircle />
        <div>
          <strong>{t("finalReport.stepCreated")}</strong>
          <small>{formatDateTime(report.created_at)}</small>
        </div>
      </Step>
      <Step $state={teacherDone ? "done" : "todo"} $color="#3b82f6">
        {teacherDone ? <FaCheckCircle /> : <FaClock />}
        <div>
          <strong>{t("finalReport.stepTeacher")}</strong>
          {teacherDone ? (
            <small>
              {teacher.signer_full_name} · {formatDateTime(teacher.signed_at)}
            </small>
          ) : (
            <small>{t("finalStatus.pending")}</small>
          )}
        </div>
      </Step>
      <Step
        $state={approved || rejected ? "done" : "todo"}
        $color={rejected ? "#ef4444" : "#10b981"}
      >
        {approved ? <FaCheckCircle /> : rejected ? <FaTimesCircle /> : <FaClock />}
        <div>
          <strong>
            {approved
              ? t("finalReport.stepApproved")
              : rejected
                ? t("finalReport.stepRejected")
                : t("finalReport.stepHead")}
          </strong>
          {(approved || rejected) && (
            <small>
              {report.decided_by?.full_name || head?.signer_full_name || ""} ·{" "}
              {formatDateTime(report.decided_at || head?.signed_at)}
            </small>
          )}
        </div>
      </Step>
    </Timeline>
  );
}

// Full view of one final report. `reload` loads the object again (fresh file links).
export default function FinalReportView({ report, loadedAt, reload, onChanged, onConflict, showStudent = true }) {
  const { t } = useLanguage();
  const [fileError, setFileError] = useState("");
  const [busyFile, setBusyFile] = useState(false);
  // "ok" -> "retrying" (link expired, reload once) -> "failed"
  const [qrState, setQrState] = useState("ok");

  const status = FINAL_STATUS[report.status] || FINAL_STATUS.pending;
  const pdf = PDF_STATUS[report.pdf_status] || PDF_STATUS.generating;
  const head = headSignature(report);

  const freshReport = async () => {
    if (!isStale(loadedAt) || !reload) return report;
    return (await reload()) || report;
  };

  const openPdf = async () => {
    setFileError("");
    try {
      await openInNewTab(async () => (await freshReport()).file);
    } catch (err) {
      setFileError(getErrorMessage(err, t));
    }
  };

  const download = async () => {
    setFileError("");
    setBusyFile(true);
    try {
      const fresh = await freshReport();
      if (fresh.file) await downloadFile(fresh.file, finalReportFileName(fresh));
    } catch (err) {
      setFileError(getErrorMessage(err, t));
    } finally {
      setBusyFile(false);
    }
  };

  return (
    <Card>
      <ButtonRow>
        <Badge $color={status.color}>{t(status.labelKey)}</Badge>
        <Badge $color={pdf.color}>
          {report.pdf_status === "generating" && <Spin />}
          {t(pdf.labelKey)}
        </Badge>
      </ButtonRow>

      <Section>
        <StatusTimeline report={report} />
      </Section>

      {report.pdf_status === "generating" && (
        <Section>
          <Message type="info">{t("finalReport.generating")}</Message>
        </Section>
      )}
      {report.pdf_status === "failed" && (
        <Section>
          <Message type="error">
            {t("finalReport.pdfFailed")} {report.pdf_error || "—"}
          </Message>
        </Section>
      )}
      {report.status === "rejected" && report.comment && (
        <Section>
          <Message type="warning">
            <strong>{t("finalReport.headComment")}:</strong> {report.comment}
          </Message>
        </Section>
      )}
      {report.status === "approved" && report.comment && (
        <Section>
          <Message type="info">
            <strong>{t("finalReport.headComment")}:</strong> {report.comment}
          </Message>
        </Section>
      )}

      <Section>
        <InfoGrid>
          {showStudent && (
            <Info label={t("finalReport.student")}>
              {report.student?.last_name} {report.student?.first_name}
            </Info>
          )}
          {showStudent && <Info label={t("finalReport.group")}>{report.student?.group}</Info>}
          {showStudent && <Info label={t("finalReport.direction")}>{report.student?.direction}</Info>}
          <Info label={t("finalReport.reportsCount")}>{report.reports_count}</Info>
          <Info label={t("finalReport.createdAt")}>{formatDateTime(report.created_at)}</Info>
          <Info label={t("finalReport.generatedAt")}>{formatDateTime(report.generated_at)}</Info>
        </InfoGrid>
      </Section>

      <Section>
        <ButtonRow>
          <Button type="button" onClick={openPdf} disabled={report.pdf_status !== "ready" || !report.file}>
            <FaFilePdf /> {t("common.openPdf")}
          </Button>
          <SecondaryButton
            type="button"
            onClick={download}
            disabled={busyFile || report.pdf_status !== "ready" || !report.file}
          >
            {busyFile ? <Spin /> : <FaDownload />} {t("common.download")}
          </SecondaryButton>
          <FinalReportActions report={report} onChanged={onChanged} onConflict={onConflict} />
        </ButtonRow>
        {fileError && <Message type="error">{fileError}</Message>}
      </Section>

      {report.conclusion && (
        <Section>
          <SubTitle>{t("finalReport.conclusion")}</SubTitle>
          <TextBlock>{report.conclusion}</TextBlock>
        </Section>
      )}
      {report.safety_rules_extra && (
        <Section>
          <SubTitle>{t("fields.safety_rules_extra")}</SubTitle>
          <TextBlock>{report.safety_rules_extra}</TextBlock>
        </Section>
      )}
      {report.references && (
        <Section>
          <SubTitle>{t("fields.references")}</SubTitle>
          <TextBlock>{report.references}</TextBlock>
        </Section>
      )}

      {head && report.status === "approved" && (
        <Section>
          <SubTitle>
            <FaQrcode /> {t("finalReport.qrCode")}
          </SubTitle>
          <QrBox>
            {head.qr_image && qrState !== "failed" && (
              <img
                src={head.qr_image}
                alt={t("finalReport.qrCode")}
                onError={async () => {
                  // expired link: load the report once more, then give up
                  if (qrState !== "ok" || !reload) {
                    setQrState("failed");
                    return;
                  }
                  setQrState("retrying");
                  try {
                    await reload();
                  } catch {
                    setQrState("failed");
                  }
                }}
              />
            )}
            <div>
              {head.verify_url && (
                <p>
                  {t("finalReport.verifyLink")}:{" "}
                  <a href={head.verify_url} target="_blank" rel="noreferrer">
                    {head.verify_url}
                  </a>
                </p>
              )}
              <p style={{ opacity: 0.75, fontSize: 13 }}>{t("finalReport.qrNote")}</p>
            </div>
          </QrBox>
        </Section>
      )}
    </Card>
  );
}
