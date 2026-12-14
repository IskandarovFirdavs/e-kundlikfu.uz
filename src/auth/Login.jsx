import { useEffect, useState } from "react";
import styled from "styled-components";
import darklogo from "../../public/darklogo.png";
import lightlogo from "../../public/logog.png";
import { useLocation, useNavigate } from "react-router-dom";
import icon from "../../public/seticon.png";
import darkicon from "../../public/Group.png";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext.jsx";
import { getHomePath } from "../utils/roles.js";
import { getErrorMessage } from "../utils/errors.js";

// --- WRAPPER ---
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  transition: 0.3s ease;

  @media (max-width: 600px) {
    padding: 20px;
    height: auto;
  }
`;

// --- TITLE ---
const Title = styled.h1`
  font-size: 32px;
  color: ${(p) => p.theme.cardTitle};
  margin-bottom: 20px;
  transition: 0.3s ease;

  @media (max-width: 600px) {
    font-size: 26px;
  }
`;

// --- CARD ---
const Card = styled.div`
  background: ${(p) => p.theme.cardBg};
  width: 450px;
  padding: 30px;
  border-radius: 12px;
  box-shadow: 0px 2px 14px ${(p) => p.theme.cardShadow};
  display: flex;
  flex-direction: column;
  gap: 25px;
  transition: 0.3s ease;

  @media (max-width: 600px) {
    width: 90%;
    padding: 20px;
  }
`;

// --- CARD HEADER ---
const CardHeader = styled.div`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: right;
`;

// --- LOGO BLOCK ---
const LogoWrapper = styled.div`
  text-align: center;
  margin-top: -10px;
`;

const Logo = styled.img`
  width: 100px;
  height: 45px;

  @media (max-width: 600px) {
    width: 100px;
    height: 40px;
    object-fit: contain;
  }
`;

const LogoText = styled.div`
  margin-top: 10px;
  font-weight: bold;
  font-size: 18px;
  color: ${(p) => p.theme.text};

  @media (max-width: 600px) {
    font-size: 16px;
  }
`;

// --- FORM ---
const Inputs = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 15px;
`;

const Input = styled.input`
  width: 100%;
  padding: 12px 14px;
  border-radius: 6px;
  font-size: 16px;
  background: ${(p) => p.theme.inputBg};
  border: 1px solid ${(p) => p.theme.inputBorder};
  color: ${(p) => p.theme.inputText};
  transition: 0.3s ease;
  border-color: ${(p) => (p.$hasError ? "#ef4444" : p.theme.inputBorder)};

  &:focus {
    border-color: ${(p) => (p.$hasError ? "#ef4444" : "#007bff")};
    outline: none;
  }
`;

const Button = styled.button`
  width: 100%;
  padding: 12px;
  background: ${(p) => p.theme.buttonBg};
  color: white;
  font-size: 18px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: 0.3s ease;
  opacity: ${(p) => (p.disabled ? 0.7 : 1)};
  pointer-events: ${(p) => (p.disabled ? "none" : "all")};

  &:hover {
    background: ${(p) => p.theme.buttonHover};
  }
`;

// --- TOGGLE ICON ---
const Toggle = styled.img`
  width: 26px;
  height: 26px;
  cursor: pointer;
  transition: 0.3s;

  &:hover {
    opacity: 0.7;
  }
`;

const PasswordWrapper = styled.div`
  position: relative;
  width: 100%;
`;

const EyeIcon = styled.button`
  background: none;
  border: none;
  padding: 4px;
  display: flex;
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  cursor: pointer;
  color: ${(p) => p.theme.inputText};
  font-size: 20px;
`;

export default function Login({ dark, setDark }) {
  const { t } = useLanguage();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, user, logoutReason } = useAuth();

  // After login: back to the page the user wanted, else the home page of the role.
  useEffect(() => {
    if (!user) return;
    const from = location.state?.from?.pathname;
    navigate(from && from !== "/" ? from : getHomePath(user.role), { replace: true });
  }, [user, navigate, location.state]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    if (!username.trim() || !password) {
      setError(t("srv.required"));
      return;
    }
    setLoading(true);
    try {
      const result = await login(username.trim(), password);
      if (!result.success) {
        setError(getErrorMessage(result.error, t) || t("srv.badCredentials"));
        setPassword("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Wrapper>
      <Title>{t("login.title")}</Title>

      <Card>
        <CardHeader>
          <Toggle
            src={dark ? icon : darkicon}
            alt={t("theme")}
            role="button"
            tabIndex={0}
            onClick={() => setDark(!dark)}
            onKeyDown={(e) => e.key === "Enter" && setDark(!dark)}
          />
        </CardHeader>

        <LogoWrapper>
          <Logo src={dark ? lightlogo : darklogo} alt="Elektron Kundalik" />
          <LogoText>{t("login.subtitle")}</LogoText>
        </LogoWrapper>

        <form onSubmit={handleLogin} noValidate>
          {!error && logoutReason === "expired" && (
            <p style={{ color: "#d97706", textAlign: "center", marginBottom: "15px" }} role="status">
              {t("login.sessionExpired")}
            </p>
          )}
          {error && (
            <p
              role="alert"
              style={{
                color: "#ef4444",
                textAlign: "center",
                marginBottom: "15px",
              }}
            >
              {error}
            </p>
          )}
          <Inputs>
            <Input
              type="text"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t("login.username")}
              aria-label={t("login.username")}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              $hasError={!!error}
              required
              disabled={loading}
            />
            <PasswordWrapper>
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder={t("login.password")}
                aria-label={t("login.password")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                $hasError={!!error}
                required
                disabled={loading}
                style={{ paddingRight: "45px" }}
              />

              <EyeIcon
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </EyeIcon>
            </PasswordWrapper>

            <Button type="submit" disabled={loading}>
              {loading ? t("login.loading") : t("login.submit")}
            </Button>
          </Inputs>
        </form>
      </Card>
    </Wrapper>
  );
}
