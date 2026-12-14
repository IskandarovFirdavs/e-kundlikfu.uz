import styled from "styled-components";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useNavigate } from "react-router-dom";
import { FaHome, FaArrowLeft } from "react-icons/fa";
import { getHomePath } from "../utils/roles.js";
import { Button, ButtonRow, SecondaryButton } from "../components/ui.jsx";

const MinimalContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 85vh;
  padding: 40px 20px;
  text-align: center;
  z-index: 0;
  @media (max-width: 768px) {
    padding: 30px 15px;
  }
`;

const ErrorCode = styled.div`
  font-size: 72px;
  font-weight: 800;
  margin-bottom: 10px;
  opacity: 0.9;

  @media (max-width: 480px) {
    font-size: 60px;
  }
`;

const ErrorTitle = styled.h1`
  font-size: 32px;
  font-weight: 700;
  margin: 0 0 15px 0;

  @media (max-width: 480px) {
    font-size: 24px;
  }
`;

const ErrorMessage = styled.p`
  font-size: 16px;
  max-width: 500px;
  margin: 0 auto 30px;
  line-height: 1.5;
`;



export default function NotFoundPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const home = user ? getHomePath(user.role) : "/";

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate(home);
  };

  return (
    <MinimalContainer>
      <ErrorCode>404</ErrorCode>

      <ErrorTitle>{t("catalog.notFoundTitle")}</ErrorTitle>

      <ErrorMessage>{t("catalog.notFoundMessage")}</ErrorMessage>

      <ButtonRow $justify="center">
        <SecondaryButton type="button" onClick={goBack}>
          <FaArrowLeft /> {t("common.back")}
        </SecondaryButton>
        <Button type="button" onClick={() => navigate(home)}>
          <FaHome /> {t("nav.home")}
        </Button>
      </ButtonRow>
    </MinimalContainer>
  );
}
