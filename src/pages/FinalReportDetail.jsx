import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaExclamationCircle } from "react-icons/fa";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import usePolling from "../hooks/usePolling.js";
import { PDF_POLL_MS } from "../config.js";
import { getErrorMessage } from "../utils/errors.js";
import { isGenerating } from "../utils/finalReport.js";
import FinalReportView from "../components/FinalReportView.jsx";
import {
  ButtonRow,
  EmptyState,
  HeaderRow,
  Loading,
  Message,
  PageContainer,
  SecondaryButton,
  SectionTitle,
} from "../components/ui.jsx";

export default function FinalReportDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [report, setReport] = useState(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    const data = await api.getFinalReport(id);
    setReport(data);
    setLoadedAt(Date.now());
    return data;
  }, [id]);

  const firstLoad = useCallback(() => {
    setLoading(true);
    setError("");
    return load()
      .catch((err) => setError(getErrorMessage(err, t)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => {
    firstLoad();
  }, [firstLoad]);

  usePolling(() => load().catch(() => {}), PDF_POLL_MS, isGenerating(report));

  // When the PDF stops generating, a "PDF is being built" notice is out of date.
  const pdfStatus = report?.pdf_status;
  useEffect(() => {
    if (pdfStatus && pdfStatus !== "generating") {
      setNotice((prev) => (prev.type === "success" && prev.generating ? { type: "", text: "" } : prev));
    }
  }, [pdfStatus]);

  const handleChanged = (updated, message) => {
    setReport(updated);
    setLoadedAt(Date.now());
    setNotice({ type: "success", text: message, generating: isGenerating(updated) });
  };

  const handleConflict = async (message) => {
    setNotice({ type: "warning", text: message });
    await load().catch(() => {});
  };

  return (
    <PageContainer>
      <HeaderRow>
        <SectionTitle>{t("finalReport.title")}</SectionTitle>
        <ButtonRow>
          <SecondaryButton
            type="button"
            onClick={() =>
              navigate(user?.role === "student" ? "/student/final-report" : "/final-reports")
            }
          >
            <FaArrowLeft /> {t("common.back")}
          </SecondaryButton>
        </ButtonRow>
      </HeaderRow>

      {notice.text && <Message type={notice.type}>{notice.text}</Message>}

      {loading && !report ? (
        <Loading text={t("common.loading")} />
      ) : error ? (
        <EmptyState>
          <FaExclamationCircle />
          <p>{error}</p>
          <SecondaryButton type="button" onClick={firstLoad}>
            {t("common.retry")}
          </SecondaryButton>
        </EmptyState>
      ) : report ? (
        <FinalReportView
          report={report}
          loadedAt={loadedAt}
          reload={load}
          onChanged={handleChanged}
          onConflict={handleConflict}
        />
      ) : null}
    </PageContainer>
  );
}
