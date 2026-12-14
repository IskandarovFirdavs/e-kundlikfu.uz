import { useState } from "react";
import { FaSignature, FaCheck, FaTimes } from "react-icons/fa";
import api, { ApiError } from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { canApprove, canReject, canSign } from "../utils/finalReport.js";
import { getErrorMessage, getFieldErrors } from "../utils/errors.js";
import {
  Button,
  ButtonRow,
  FieldError,
  FormGroup,
  Input,
  Label,
  Message,
  Modal,
  Muted,
  SecondaryButton,
  Spin,
  TextArea,
} from "./ui.jsx";

// Sign (teacher), approve / reject (head of department). Password is typed again for sign/approve.
function ActionModal({ mode, report, onClose, onDone, onConflict }) {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const titles = {
    sign: t("finalReport.signTitle"),
    approve: t("finalReport.approveTitle"),
    reject: t("finalReport.rejectTitle"),
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    setFieldErrors({});
    if (mode === "reject" && comment.trim().length < 3) {
      setFieldErrors({ comment: t("finalReport.commentTooShort") });
      return;
    }
    if (mode !== "reject" && !password) {
      setFieldErrors({ password: t("srv.required") });
      return;
    }
    setBusy(true);
    try {
      let updated;
      if (mode === "sign") updated = await api.signFinalReport(report.id, password);
      else if (mode === "approve") updated = await api.approveFinalReport(report.id, password, comment.trim());
      else updated = await api.rejectFinalReport(report.id, comment.trim());
      setPassword("");
      onDone(updated, mode);
    } catch (err) {
      setPassword("");
      if (err instanceof ApiError && err.status === 409) {
        onConflict?.(getErrorMessage(err, t));
        return;
      }
      const fields = getFieldErrors(err, t);
      setFieldErrors(fields);
      if (!Object.keys(fields).length || err.status === 429) setError(getErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={titles[mode]} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <Muted>
          {report.student?.last_name} {report.student?.first_name} · {report.student?.group}
        </Muted>
        {mode !== "reject" && <Message type="info">{t("finalReport.openPdfFirst")}</Message>}
        <Message type="error">{error}</Message>

        {mode !== "reject" && (
          <FormGroup>
            <Label htmlFor="confirm-password">{t("finalReport.password")}</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              $error={!!fieldErrors.password}
              autoFocus
              disabled={busy}
            />
            <Muted>{t("finalReport.passwordPrompt")}</Muted>
            {fieldErrors.password && <FieldError>{fieldErrors.password}</FieldError>}
          </FormGroup>
        )}

        {mode !== "sign" && (
          <FormGroup>
            <Label htmlFor="confirm-comment">
              {mode === "reject" ? t("finalReport.commentRequired") : t("finalReport.commentOptional")}
            </Label>
            <TextArea
              id="confirm-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={2000}
              $error={!!fieldErrors.comment}
              autoFocus={mode === "reject"}
              disabled={busy}
            />
            {fieldErrors.comment && <FieldError>{fieldErrors.comment}</FieldError>}
          </FormGroup>
        )}

        <ButtonRow $justify="flex-end" $mt="8px">
          <SecondaryButton type="button" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </SecondaryButton>
          <Button type="submit" disabled={busy} $color={mode === "reject" ? "#ef4444" : undefined}>
            {busy && <Spin />}
            {mode === "sign" && t("finalReport.sign")}
            {mode === "approve" && t("finalReport.approve")}
            {mode === "reject" && t("finalReport.reject")}
          </Button>
        </ButtonRow>
      </form>
    </Modal>
  );
}

// Buttons are shown only when the action is allowed now. The server still checks (409).
export default function FinalReportActions({ report, onChanged, onConflict, compact = false }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [mode, setMode] = useState(null);

  const showSign = canSign(report, user);
  const showApprove = canApprove(report, user);
  const showReject = canReject(report, user);
  if (!showSign && !showApprove && !showReject) return null;

  const messages = {
    sign: t("finalReport.signed"),
    approve: t("finalReport.approved"),
    reject: t("finalReport.rejected"),
  };

  return (
    <>
      <ButtonRow>
        {showSign && (
          <Button type="button" onClick={() => setMode("sign")}>
            <FaSignature /> {!compact && t("finalReport.sign")}
          </Button>
        )}
        {showApprove && (
          <Button type="button" $color="#10b981" onClick={() => setMode("approve")}>
            <FaCheck /> {!compact && t("finalReport.approve")}
          </Button>
        )}
        {showReject && (
          <Button type="button" $color="#ef4444" onClick={() => setMode("reject")}>
            <FaTimes /> {!compact && t("finalReport.reject")}
          </Button>
        )}
      </ButtonRow>
      {mode && (
        <ActionModal
          mode={mode}
          report={report}
          onClose={() => setMode(null)}
          onDone={(updated, doneMode) => {
            setMode(null);
            onChanged?.(updated, messages[doneMode]);
          }}
          onConflict={(message) => {
            setMode(null);
            onConflict?.(message);
          }}
        />
      )}
    </>
  );
}
