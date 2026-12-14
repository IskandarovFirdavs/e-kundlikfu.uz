import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { FaCheckCircle, FaTimesCircle } from "react-icons/fa";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { getErrorMessage } from "../utils/errors.js";
import { formatDateTime } from "../utils/time.js";
import { Card, Info, InfoGrid, Loading, Message, PageContainer, SectionTitle } from "../components/ui.jsx";

const Result = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 16px 0 24px;
  font-size: 20px;
  font-weight: 700;
  color: ${(p) => (p.$valid ? "#10b981" : "#ef4444")};

  svg {
    font-size: 40px;
    flex-shrink: 0;
  }
`;

const Narrow = styled.div`
  max-width: 760px;
  margin: 0 auto;
`;

const Mono = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px !important;
  word-break: break-all;
`;

// Public page: /verify?token=...  (works when the QR code points to the frontend)
export default function VerifyReport() {
  const { t } = useLanguage();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState({ loading: !!token, data: null, error: "" });

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    setState({ loading: true, data: null, error: "" });
    api
      .verifySignature(token, { signal: controller.signal })
      .then((data) => setState({ loading: false, data, error: "" }))
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setState({ loading: false, data: null, error: getErrorMessage(err, t) });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const { loading, data, error } = state;
  const hasDetails = data && data.student;

  return (
    <PageContainer>
      <Narrow>
        <Card>
          <SectionTitle>{t("verify.title")}</SectionTitle>
          {!token && <Message type="warning">{t("verify.noToken")}</Message>}
          {loading && <Loading text={t("verify.checking")} />}
          {error && <Message type="error">{error}</Message>}
          {data && (
            <>
              <Result $valid={!!data.valid}>
                {data.valid ? <FaCheckCircle /> : <FaTimesCircle />}
                <span>{data.valid ? t("verify.valid") : t("verify.invalid")}</span>
              </Result>
              {hasDetails && !data.valid && <Message type="warning">{t("verify.notApprovedAnymore")}</Message>}
              {hasDetails && (
                <InfoGrid $min="240px">
                  <Info label={t("verify.student")}>{data.student}</Info>
                  <Info label={t("verify.group")}>{data.group}</Info>
                  <Info label={t("verify.direction")}>{data.direction}</Info>
                  <Info label={t("verify.signedBy")}>{data.signed_by}</Info>
                  <Info label={t("verify.signerRole")}>{t("role.head_of_department")}</Info>
                  <Info label={t("verify.signedAt")}>{formatDateTime(data.signed_at)}</Info>
                  <Info label={t("verify.status")}>{t(`finalStatus.${data.status}`)}</Info>
                  <Info label={t("verify.document")}>
                    <Mono>{data.document_uuid}</Mono>
                  </Info>
                  {data.pdf_sha256 && (
                    <Info label={t("verify.hash")}>
                      <Mono>{data.pdf_sha256}</Mono>
                    </Info>
                  )}
                </InfoGrid>
              )}
            </>
          )}
          <p style={{ marginTop: 24, fontSize: 13, opacity: 0.75 }}>{t("finalReport.qrNote")}</p>
        </Card>
      </Narrow>
    </PageContainer>
  );
}
