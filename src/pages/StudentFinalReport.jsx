import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaExclamationCircle, FaFileAlt } from "react-icons/fa";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import usePolling from "../hooks/usePolling.js";
import { PDF_POLL_MS } from "../config.js";
import { getErrorMessage, getFieldErrors } from "../utils/errors.js";
import {
  FINAL_STATUS,
  canRegenerate,
  finalReportBlockers,
  isGenerating,
} from "../utils/finalReport.js";
import { formatDateTime } from "../utils/time.js";
import FinalReportView from "../components/FinalReportView.jsx";
import {
  Badge,
  BigButton,
  ButtonRow,
  Card,
  EmptyState,
  FieldError,
  FormGroup,
  HeaderRow,
  Hint,
  Label,
  Loading,
  Message,
  Muted,
  PageContainer,
  SecondaryButton,
  SectionTitle,
  Spin,
  SubTitle,
  TextArea,
} from "../components/ui.jsx";

const MIN_CONCLUSION = 20;
const MAX_CONCLUSION = 20000;

function FinalReportForm({ initial, mode, onSubmit, busy, fieldErrors }) {
  const { t } = useLanguage();
  const [values, setValues] = useState({
    conclusion: initial?.conclusion || "",
    safety_rules_extra: initial?.safety_rules_extra || "",
    references: initial?.references || "",
  });
  const [localError, setLocalError] = useState("");

  const set = (name) => (event) => setValues((prev) => ({ ...prev, [name]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    if (busy) return;
    const length = values.conclusion.trim().length;
    if (length < MIN_CONCLUSION) {
      setLocalError(t("srv.minLength", { n: MIN_CONCLUSION }));
      return;
    }
    setLocalError("");
    onSubmit({
      conclusion: values.conclusion.trim(),
      safety_rules_extra: values.safety_rules_extra.trim(),
      references: values.references.trim(),
    });
  };

  const conclusionError = localError || fieldErrors.conclusion;

  return (
    <form onSubmit={submit} noValidate>
      <FormGroup>
        <Label htmlFor="fr-conclusion">{t("finalReport.conclusion")} *</Label>
        <TextArea
          id="fr-conclusion"
          value={values.conclusion}
          onChange={set("conclusion")}
          maxLength={MAX_CONCLUSION}
          $minHeight="180px"
          $error={!!conclusionError}
          disabled={busy}
          required
        />
        <Hint>
          <span>{t("finalReport.conclusionHint")}</span>
          <span>{t("finalReport.chars", { n: values.conclusion.trim().length })}</span>
        </Hint>
        {conclusionError && <FieldError>{conclusionError}</FieldError>}
      </FormGroup>

      <FormGroup>
        <Label htmlFor="fr-safety">{t("finalReport.safety")}</Label>
        <TextArea
          id="fr-safety"
          value={values.safety_rules_extra}
          onChange={set("safety_rules_extra")}
          maxLength={5000}
          $error={!!fieldErrors.safety_rules_extra}
          disabled={busy}
        />
        <Hint>
          <span>{t("finalReport.safetyHint")}</span>
        </Hint>
        {fieldErrors.safety_rules_extra && <FieldError>{fieldErrors.safety_rules_extra}</FieldError>}
      </FormGroup>

      <FormGroup>
        <Label htmlFor="fr-references">{t("finalReport.references")}</Label>
        <TextArea
          id="fr-references"
          value={values.references}
          onChange={set("references")}
          maxLength={5000}
          $error={!!fieldErrors.references}
          disabled={busy}
        />
        <Hint>
          <span>{t("finalReport.referencesHint")}</span>
        </Hint>
        {fieldErrors.references && <FieldError>{fieldErrors.references}</FieldError>}
      </FormGroup>

      <ButtonRow $justify="flex-end">
        <BigButton type="submit" disabled={busy}>
          {busy && <Spin />}
          {mode === "create"
            ? busy
              ? t("finalReport.creating")
              : t("finalReport.create")
            : busy
              ? t("finalReport.regenerating")
              : t("finalReport.regenerate")}
        </BigButton>
      </ButtonRow>
    </form>
  );
}

export default function StudentFinalReport() {
  const { t } = useLanguage();
  const { user, refreshUser } = useAuth();
  const [reports, setReports] = useState([]);
  const [loadedAt, setLoadedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [fieldErrors, setFieldErrors] = useState({});

  const load = useCallback(async () => {
    const data = await api.getFinalReports();
    const list = Array.isArray(data) ? data : [];
    setReports(list);
    setLoadedAt(Date.now());
    return list;
  }, []);

  const firstLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([load(), refreshUser().catch(() => null)]);
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, refreshUser]);

  useEffect(() => {
    firstLoad();
  }, [firstLoad]);

  // Newest first (server order). The newest one is the current report.
  const current = reports[0] || null;
  const history = reports.slice(1);
  usePolling(() => load().catch(() => {}), PDF_POLL_MS, isGenerating(current));

  const blockers = useMemo(() => finalReportBlockers(user), [user]);

  // "PDF is being prepared" notice is no longer true once the PDF is ready or failed.
  const currentPdfStatus = current?.pdf_status;
  useEffect(() => {
    if (currentPdfStatus && currentPdfStatus !== "generating") {
      setNotice((prev) => (prev.type === "success" ? { type: "", text: "" } : prev));
    }
  }, [currentPdfStatus]);

  const reloadCurrent = useCallback(async () => {
    const list = await load();
    return list[0] || null;
  }, [load]);

  const handleError = (err) => {
    const fields = getFieldErrors(err, t);
    setFieldErrors(fields);
    const message = getErrorMessage(err, t);
    setNotice({ type: err?.status === 409 ? "warning" : "error", text: message });
    if (err?.status === 409) load().catch(() => {});
  };

  const create = async (values) => {
    setBusy(true);
    setNotice({ type: "", text: "" });
    setFieldErrors({});
    try {
      const created = await api.createFinalReport(values);
      setReports((list) => [created, ...list.filter((r) => r.id !== created.id)]);
      setLoadedAt(Date.now());
      setNotice({ type: "success", text: t("finalReport.created") });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const regenerate = async (values) => {
    if (!current) return;
    setBusy(true);
    setNotice({ type: "", text: "" });
    setFieldErrors({});
    try {
      const updated = await api.regenerateFinalReport(current.id, values);
      setReports((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      setLoadedAt(Date.now());
      setNotice({ type: "success", text: t("finalReport.regenerated") });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const canCreate = !current;
  const showRegenerate = current && canRegenerate(current, user);

  return (
    <PageContainer>
      <HeaderRow>
        <SectionTitle>{t("finalReport.title")}</SectionTitle>
        <ButtonRow>
          <SecondaryButton as={Link} to="/student/dashboard">
            {t("common.back")}
          </SecondaryButton>
        </ButtonRow>
      </HeaderRow>

      {notice.text && <Message type={notice.type}>{notice.text}</Message>}

      {loading ? (
        <Loading text={t("common.loading")} />
      ) : error ? (
        <EmptyState>
          <FaExclamationCircle />
          <p>{error}</p>
          <SecondaryButton type="button" onClick={firstLoad}>
            {t("common.retry")}
          </SecondaryButton>
        </EmptyState>
      ) : (
        <>
          {current && (
            <FinalReportView
              report={current}
              loadedAt={loadedAt}
              reload={reloadCurrent}
              showStudent={false}
            />
          )}

          {showRegenerate && (
            <Card>
              <SubTitle>{t("finalReport.fixAndRegenerate")}</SubTitle>
              {current.status === "rejected" && current.comment && (
                <Message type="warning">
                  <strong>{t("finalReport.headComment")}:</strong> {current.comment}
                </Message>
              )}
              <FinalReportForm
                key={`regen-${current.id}-${current.status}`}
                initial={current}
                mode="regenerate"
                onSubmit={regenerate}
                busy={busy}
                fieldErrors={fieldErrors}
              />
            </Card>
          )}

          {canCreate && (
            <Card>
              <SubTitle>
                <FaFileAlt /> {t("finalReport.title")}
              </SubTitle>
              <Muted>{t("finalReport.intro")}</Muted>
              {blockers.length > 0 ? (
                <Message type="warning">
                  {t("finalReport.cannotCreate")}
                  <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                    {blockers.map((b) => (
                      <li key={b.key}>{t(`finalReport.blockers.${b.key}`, { n: b.count })}</li>
                    ))}
                  </ul>
                </Message>
              ) : (
                <div style={{ marginTop: 16 }}>
                  <FinalReportForm mode="create" onSubmit={create} busy={busy} fieldErrors={fieldErrors} />
                </div>
              )}
            </Card>
          )}

          {history.length > 0 && (
            <Card>
              <SubTitle>{t("finalReport.history")}</SubTitle>
              {history.map((r) => (
                <ButtonRow key={r.id} $mt="8px">
                  <Link to={`/final-reports/${r.id}`}>#{r.id}</Link>
                  <Badge $color={(FINAL_STATUS[r.status] || FINAL_STATUS.pending).color}>
                    {t(`finalStatus.${r.status}`)}
                  </Badge>
                  <Muted>{formatDateTime(r.created_at)}</Muted>
                </ButtonRow>
              ))}
            </Card>
          )}
        </>
      )}
    </PageContainer>
  );
}
