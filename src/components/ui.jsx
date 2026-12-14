// Shared building blocks for the new pages. The styles copy the existing pages
// (cards from Faculties/Students, buttons and modals from AdminDashboard), so the design stays the same.
import { useEffect } from "react";
import styled, { keyframes } from "styled-components";
import { FaSpinner, FaTimes, FaExclamationCircle, FaCheckCircle, FaInfoCircle } from "react-icons/fa";

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;
const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;
const slideIn = keyframes`
  from { transform: translateY(-10px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
`;

export const PageContainer = styled.div`
  color: ${(p) => p.theme.text};
  padding: 30px 50px;
  position: relative;
  z-index: 0;
  width: 100%;
  max-width: 1600px; /* keng monitorda kontent cho'zilib ketmasin */
  margin: 0 auto;
  padding-left: max(50px, env(safe-area-inset-left));
  padding-right: max(50px, env(safe-area-inset-right));
  padding-bottom: max(30px, env(safe-area-inset-bottom));

  @media (max-width: 1024px) {
    padding: 25px max(30px, env(safe-area-inset-right)) max(25px, env(safe-area-inset-bottom)) max(30px, env(safe-area-inset-left));
  }
  @media (max-width: 768px) {
    padding: 20px max(20px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
  }
  @media (max-width: 480px) {
    padding: 15px max(10px, env(safe-area-inset-right)) max(15px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
  }
`;

export const Card = styled.div`
  background-color: ${(p) => p.theme.cardBg};
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 3px ${(p) => p.theme.cardShadow};
  margin-bottom: 24px;

  @media (max-width: 768px) {
    padding: 15px;
  }
  @media (max-width: 480px) {
    padding: 12px 8px;
    border-radius: 6px;
  }
`;

export const HeaderRow = styled.div`
  padding: 0 30px 10px 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  border-bottom: 1px solid ${(p) => p.theme.inputBorder};
  margin-bottom: 12px;

  @media (max-width: 768px) {
    padding: 0 20px 10px 20px;
  }
  @media (max-width: 480px) {
    padding: 0 10px 8px 10px;
    flex-direction: column;
    align-items: flex-start;
  }
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: 26px;
  font-weight: 600;
  color: ${(p) => p.theme.text};

  @media (max-width: 768px) {
    font-size: 22px;
  }
  @media (max-width: 480px) {
    font-size: 20px;
  }
`;

export const SubTitle = styled.h3`
  margin: 0 0 12px;
  font-size: 18px;
  font-weight: 600;
  color: ${(p) => p.theme.text};
`;

export const Muted = styled.p`
  margin: 4px 0;
  font-size: 14px;
  opacity: 0.7;
  line-height: 1.5;
`;

export const Counter = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: ${(p) => p.theme.text};
`;

export const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(${(p) => p.$columns || 4}, 1fr);
  gap: 24px;
  margin-bottom: 24px;

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  @media (max-width: 480px) {
    gap: 10px;
  }
  @media (max-width: 360px) {
    grid-template-columns: 1fr;
  }
`;

export const StatCard = styled.button`
  all: unset;
  box-sizing: border-box;
  background-color: ${(p) => p.theme.statCard};
  border-radius: 15px;
  padding: 18px 20px;
  box-shadow: 0 1px 3px ${(p) => p.theme.cardShadow};
  display: flex;
  align-items: center;
  gap: 15px;
  cursor: ${(p) => (p.onClick ? "pointer" : "default")};
  transition: all 0.3s ease;
  outline: ${(p) => (p.$active ? `2px solid ${p.theme.primary}` : "none")};

  &:hover {
    transform: ${(p) => (p.onClick ? "translateY(-2px)" : "none")};
    box-shadow: 0 4px 12px ${(p) => p.theme.cardShadow};
  }
  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.primary};
  }

  @media (max-width: 480px) {
    padding: 12px;
    gap: 10px;
  }
`;

export const StatIcon = styled.div`
  width: 46px;
  height: 46px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
  color: ${(p) => p.$color || p.theme.primary};
  background: ${(p) => p.$color || p.theme.primary}1f;

  @media (max-width: 480px) {
    width: 36px;
    height: 36px;
    font-size: 16px;
  }
`;

export const StatLabel = styled.p`
  margin: 0;
  font-size: 14px;
  opacity: 0.7;
  font-weight: 600;
`;

export const StatNumber = styled.p`
  margin: 4px 0 0 0;
  font-size: 26px;
  font-weight: bold;

  @media (max-width: 480px) {
    font-size: 20px;
  }
`;

export const Button = styled.button`
  background: linear-gradient(135deg, ${(p) => p.$color || p.theme.primary}, ${(p) => p.$color || p.theme.buttonHover});
  color: white;
  border: none;
  padding: 10px 18px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px ${(p) => p.$color || p.theme.primary}40;
  white-space: nowrap;
  text-decoration: none;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px ${(p) => p.$color || p.theme.primary}60;
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

export const BigButton = styled(Button)`
  padding: 14px 24px;
  font-size: 17px;
  border-radius: 12px;
`;

export const SecondaryButton = styled.button`
  background: ${(p) => p.theme.cardBg};
  color: ${(p) => p.theme.text};
  border: 1px solid ${(p) => p.theme.border}80;
  padding: 10px 18px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s ease;
  text-decoration: none;

  &:hover:not(:disabled) {
    background: ${(p) => p.theme.background};
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

export const ButtonRow = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  justify-content: ${(p) => p.$justify || "flex-start"};
  margin-top: ${(p) => p.$mt || "0"};

  @media (max-width: 480px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

export const Badge = styled.span`
  padding: 5px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  background: ${(p) => p.$color}20;
  color: ${(p) => p.$color};
  border: 1px solid ${(p) => p.$color}40;
`;

const MessageBox = styled.div`
  padding: 14px 20px;
  border-radius: 12px;
  margin-bottom: 20px;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-weight: 500;
  line-height: 1.5;
  animation: ${slideIn} 0.3s ease-out;
  background: ${(p) => p.$color}15;
  color: ${(p) => p.$color};
  border: 1px solid ${(p) => p.$color}40;

  svg {
    flex-shrink: 0;
    margin-top: 3px;
  }
`;

const MESSAGE_COLORS = { error: "#ef4444", success: "#10b981", info: "#3b82f6", warning: "#d97706" };
const MESSAGE_ICONS = {
  error: FaExclamationCircle,
  success: FaCheckCircle,
  info: FaInfoCircle,
  warning: FaExclamationCircle,
};

export function Message({ type = "info", children, role }) {
  if (!children) return null;
  const Icon = MESSAGE_ICONS[type] || FaInfoCircle;
  return (
    <MessageBox $color={MESSAGE_COLORS[type]} role={role || (type === "error" ? "alert" : "status")}>
      <Icon />
      <div>{children}</div>
    </MessageBox>
  );
}

const SpinnerBox = styled.div`
  text-align: center;
  padding: ${(p) => (p.$small ? "12px" : "60px 20px")};
  color: ${(p) => p.theme.primary};

  svg {
    animation: ${spin} 1s linear infinite;
  }
  p {
    color: ${(p) => p.theme.text};
    opacity: 0.8;
  }
`;

export function Loading({ text, small }) {
  return (
    <SpinnerBox $small={small} role="status">
      <FaSpinner size={small ? 18 : 32} />
      {text && <p>{text}</p>}
    </SpinnerBox>
  );
}

export const Spin = styled(FaSpinner)`
  animation: ${spin} 1s linear infinite;
`;

export const EmptyState = styled.div`
  text-align: center;
  padding: 50px 20px;
  opacity: 0.75;

  svg {
    font-size: 48px;
    margin-bottom: 16px;
    opacity: 0.6;
  }
  p {
    margin: 8px 0;
  }
`;

export const InfoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(${(p) => p.$min || "220px"}, 1fr));
  gap: 16px 24px;
`;

export const InfoItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  span:first-child {
    font-size: 13px;
    opacity: 0.7;
    font-weight: 500;
  }
  span:last-child {
    font-size: 15px;
    font-weight: 600;
    word-break: break-word;
  }
`;

export function Info({ label, children }) {
  return (
    <InfoItem>
      <span>{label}</span>
      <span>{children ?? "—"}</span>
    </InfoItem>
  );
}

export const TextBlock = styled.div`
  border-radius: 8px;
  padding: 14px 16px;
  border: 1px solid ${(p) => p.theme.inputBorder};
  white-space: pre-wrap;
  line-height: 1.6;
  font-size: 15px;
  word-break: break-word;
`;

export const FormGroup = styled.div`
  margin-bottom: 18px;
`;

export const Label = styled.label`
  display: block;
  margin-bottom: 6px;
  font-weight: 600;
  color: ${(p) => p.theme.text}e6;
  font-size: 14px;
`;

export const Hint = styled.div`
  font-size: 12px;
  opacity: 0.7;
  margin-top: 6px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
`;

export const FieldError = styled.div`
  color: #ef4444;
  font-size: 13px;
  margin-top: 6px;
`;

export const Input = styled.input`
  background: none;
  width: 100%;
  padding: 12px;
  border: 1px solid ${(p) => (p.$error ? "#ef4444" : `${p.theme.border}`)};
  border-radius: 8px;
  color: ${(p) => p.theme.text};
  color-scheme: ${(p) => p.theme.mode || "light"};
  font-size: 15px;

  &:focus {
    outline: none;
    border-color: ${(p) => p.theme.primary};
    box-shadow: 0 0 0 3px ${(p) => p.theme.primary}20;
  }
`;

export const TextArea = styled.textarea`
  background: none;
  width: 100%;
  padding: 12px;
  border: 1px solid ${(p) => (p.$error ? "#ef4444" : `${p.theme.border}`)};
  border-radius: 8px;
  color: ${(p) => p.theme.text};
  font-size: 15px;
  min-height: ${(p) => p.$minHeight || "110px"};
  resize: vertical;
  line-height: 1.5;

  &:focus {
    outline: none;
    border-color: ${(p) => p.theme.primary};
    box-shadow: 0 0 0 3px ${(p) => p.theme.primary}20;
  }
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 2000;
  padding: 20px;
  animation: ${fadeIn} 0.2s ease-out;

  @media (max-width: 640px) {
    padding: 10px;
  }
`;

const ModalBox = styled.div`
  background: ${(p) => p.theme.cardBg};
  color: ${(p) => p.theme.text};
  border-radius: 16px;
  padding: 24px;
  width: 100%;
  max-width: ${(p) => p.$width || "520px"};
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
  animation: ${slideIn} 0.3s ease-out;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);

  @media (max-width: 640px) {
    padding: 16px;
    border-radius: 12px;
  }
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;

  h2 {
    margin: 0;
    font-size: 1.25rem;
  }
`;

const CloseButton = styled.button`
  background: ${(p) => p.theme.background};
  border: none;
  color: ${(p) => p.theme.text}b3;
  cursor: pointer;
  padding: 8px;
  border-radius: 8px;
  display: flex;
  align-items: center;

  &:hover {
    color: ${(p) => p.theme.text};
  }
`;

export function Modal({ title, onClose, children, width, busy = false }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <Overlay onClick={() => !busy && onClose?.()}>
      <ModalBox
        $width={width}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <ModalHeader>
          <h2>{title}</h2>
          <CloseButton type="button" onClick={() => !busy && onClose?.()} disabled={busy} aria-label="Close">
            <FaTimes />
          </CloseButton>
        </ModalHeader>
        {children}
      </ModalBox>
    </Overlay>
  );
}

export const Tabs = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
`;

export const Tab = styled.button`
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid ${(p) => (p.$active ? p.theme.primary : `${p.theme.border}`)};
  background: ${(p) => (p.$active ? `${p.theme.primary}15` : p.theme.cardBg)};
  color: ${(p) => (p.$active ? p.theme.primary : p.theme.text)};
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    border-color: ${(p) => p.theme.primary};
  }
`;

export const SearchInput = styled.input`
  background: ${(p) => p.theme.cardBg};
  border: 2px solid ${(p) => p.theme.border}99;
  border-radius: 12px;
  padding: 10px 16px;
  color: ${(p) => p.theme.text};
  font-size: 14px;
  width: 100%;
  max-width: 400px;
  outline: none;

  &:focus {
    border-color: ${(p) => p.theme.primary};
  }
`;

export const ProgressBar = styled.div`
  height: 8px;
  border-radius: 4px;
  background: ${(p) => p.theme.inputBorder};
  overflow: hidden;

  &::after {
    content: "";
    display: block;
    height: 100%;
    width: ${(p) => Math.round((p.$value || 0) * 100)}%;
    background: ${(p) => p.$color || p.theme.primary};
    transition: width 0.3s ease;
  }
`;
