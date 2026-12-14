import { useState, useEffect, useCallback, useMemo } from "react";
import styled from "styled-components";
import { PiStudentBold } from "react-icons/pi";
import { useNavigate, useParams } from "react-router-dom";
import { FaUserGraduate, FaUsers, FaCheckCircle } from "react-icons/fa";
import api from "../services/api.js";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import useRefreshOnFocus from "../hooks/useRefreshOnFocus.js";
import { getErrorMessage } from "../utils/errors.js";
import { practiceProgress } from "../utils/practice.js";
import { Button, Loading, Message, ProgressBar, SearchInput } from "../components/ui.jsx";

const DashboardContainer = styled.div`
  color: ${(p) => p.theme.text};
  padding: 30px 50px;
  transition: all 0.3s ease;
  z-index: 0;

  /* Clean blue gradient that moves across */
  background-size: 200% 100%;
  margin-top: -3px;
  /* Simple animated top border */
  position: relative;

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background-size: 200% 100%;
  }

  @media (max-width: 1024px) {
    padding: 25px 30px;
  }

  @media (max-width: 768px) {
    padding: 20px;
  }

  @media (max-width: 480px) {
    padding: 15px 10px;
  }
`;

const SectionTitle = styled.h2`
  margin: 0px;
  font-size: 26px;
  font-weight: 600;
  color: ${(props) => props.theme.text};

  @media (max-width: 768px) {
    font-size: 22px;
  }

  @media (max-width: 480px) {
    font-size: 20px;
  }
`;

const PracticeDaysSection = styled.div`
  background-color: ${(props) => props.theme.cardBg};
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 3px ${(props) => props.theme.cardShadow};

  @media (max-width: 768px) {
    padding: 15px;
  }

  @media (max-width: 480px) {
    padding: 12px 8px;
    border-radius: 6px;
  }
`;

const HeaderRow = styled.div`
  padding: 0px 30px 10px 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid ${(props) => props.theme.inputBorder};

  @media (max-width: 768px) {
    padding: 0px 20px 10px 20px;
  }

  @media (max-width: 480px) {
    padding: 0px 10px 8px 10px;
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
    display: flex;
  }
`;

const Counter = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: ${(props) => props.theme.text};

  @media (max-width: 480px) {
    font-size: 16px;
  }
`;

const TableRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 15px;
  padding: 20px;
  border-bottom: 1px solid ${(props) => props.theme.inputBorder};
  align-items: center;
  transition: all 0.2s ease;
  border-radius: 8px;
  margin: 4px 0;

  &:hover {
    background-color: #64646444;
    transform: translateY(-1px);
    box-shadow: 0 2px 8px ${(props) => props.theme.cardShadow};
    cursor: pointer;
  }

  &:last-child {
    border-bottom: none;
  }

  @media (max-width: 1024px) {
    gap: 12px;
  }

  @media (max-width: 860px) {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 8px;
    border: 1px solid ${(props) => props.theme.inputBorder};
    border-radius: 6px;

    &:hover {
      transform: none;
      box-shadow: 0 2px 4px ${(props) => props.theme.cardShadow};
    }
  }
`;

const TableCell = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 15px;
  color: ${(props) => props.theme.text};
  padding: 8px 0;

  @media (max-width: 860px) {
    gap: 10px;
    font-size: 14px;
  }

  @media (max-width: 480px) {
    gap: 8px;
    font-size: 13px;
    display: grid;
    grid-template-columns: 3fr 1fr;
  }
`;

const CellContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  @media (max-width: 480px) {
    gap: 2px;
    margin-left: 10px;
    width: 100%;
  }
`;

const CellIconWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${(props) => props.theme.text};
  font-size: 16px;

  @media (max-width: 768px) {
    font-size: 14px;
    gap: 6px;
  }

  @media (max-width: 480px) {
    font-size: 13px;
  }
`;

const CellLabel = styled.span`
  font-size: 13px;
  opacity: 0.7;
  display: block;
  font-weight: 500;

  @media (max-width: 768px) {
    font-size: 12px;
  }

  @media (max-width: 480px) {
    font-size: 11px;
  }
`;

const CellValue = styled.span`
  font-weight: 600;
  display: block;
  font-size: 15px;

  @media (max-width: 768px) {
    font-size: 14px;
  }

  @media (max-width: 480px) {
    font-size: 13px;
    word-break: break-word;
  }
`;

const TableCellInside = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  @media (max-width: 480px) {
    width: 100%;
    justify-content: space-between;
  }
`;

const TableCellAvatar = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: #3b82f6;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: bold;
`;

export default function Students() {
  const { id } = useParams();
  const groupId = id;

  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [usersById, setUsersById] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      if (groupId) {
        // The group gives the names. The users list gives the practice days (progress).
        const [groupData, users] = await Promise.all([
          api.getGroup(groupId),
          api.getUsers().catch(() => []),
        ]);
        setGroup(groupData);
        setUsersById(Object.fromEntries((users || []).map((u) => [u.id, u])));
      } else {
        // Teachers: their attached students. Heads/deans/rectors: students they can see.
        const users = await api.getUsers();
        const students = (users || []).filter((u) => u.role === "student");
        setGroup({ group_number: null, students });
        setUsersById(Object.fromEntries(students.map((u) => [u.id, u])));
      }
    } catch (err) {
      setError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useRefreshOnFocus(load);

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (group?.students || [])
      .map((student) => {
        const full = usersById[student.id] || student;
        return {
          ...student,
          groupNumber: full.group?.group_number || group?.group_number || "",
          progress: full.practice_days ? practiceProgress(full.practice_days) : null,
        };
      })
      .filter((s) =>
        !text
          ? true
          : `${s.first_name} ${s.last_name} ${s.last_name} ${s.first_name} ${s.groupNumber}`
              .toLowerCase()
              .includes(text),
      )
      .sort((a, b) =>
        `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`),
      );
  }, [group, usersById, query]);

  if (loading && !group) return <DashboardContainer><Loading text={t("catalog.loading")} /></DashboardContainer>;
  if (error && !group)
    return (
      <DashboardContainer>
        <Message type="error">{error}</Message>
        <Button type="button" onClick={load}>{t("common.retry")}</Button>
      </DashboardContainer>
    );
  if (!group) return <DashboardContainer>{t("catalog.noData")}</DashboardContainer>;

  const title = groupId
    ? `${group.group_number} ${t("catalog.groupStudents")}`
    : user?.role === "teacher"
      ? t("students.myStudents")
      : t("students.title");

  return (
    <DashboardContainer>
      {error && <Message type="error">{error}</Message>}
      <PracticeDaysSection>
        <HeaderRow>
          <SectionTitle>{title}</SectionTitle>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              height: "100%",
              flexWrap: "wrap",
            }}
          >
            <Counter>{group.students?.length || 0} {t("catalog.studentsCount")}</Counter>
          </div>
        </HeaderRow>

        {(group.students?.length || 0) > 0 && (
          <div style={{ padding: "12px 20px 4px" }}>
            <SearchInput
              type="search"
              placeholder={t("students.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t("students.search")}
            />
          </div>
        )}

        {(group.students?.length || 0) === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
              opacity: 0.7,
            }}
          >
            <FaUserGraduate
              style={{ fontSize: "48px", marginBottom: "16px" }}
            />
            <p>{t("catalog.noStudents")}</p>
          </div>
        ) : rows.length === 0 ? (
          <p style={{ padding: "20px", opacity: 0.7 }}>{t("students.noMatch")}</p>
        ) : (
          rows.map((student) => (
            <TableRow
              key={student.id}
              role="link"
              tabIndex={0}
              onClick={() => navigate(`/student/${student.id}`)}
              onKeyDown={(e) => e.key === "Enter" && navigate(`/student/${student.id}`)}
            >
              <TableCell>
                <TableCellInside>
                  <CellContent>
                    <CellIconWrapper>
                      <PiStudentBold />
                      <CellLabel>{t("catalog.student")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>
                      {student.first_name} {student.last_name}
                    </CellValue>
                  </CellContent>
                </TableCellInside>
              </TableCell>
              <TableCell>
                <CellContent>
                  <CellIconWrapper>
                    <FaUsers />
                    <CellLabel>{t("catalog.group")}</CellLabel>
                  </CellIconWrapper>
                  <CellValue>{student.groupNumber || "—"}</CellValue>
                </CellContent>
              </TableCell>
              <TableCell>
                {student.progress && (
                  <CellContent>
                    <CellIconWrapper>
                      <FaCheckCircle />
                      <CellLabel>{t("students.progress")}</CellLabel>
                    </CellIconWrapper>
                    <CellValue>
                      {student.progress.done} / {student.progress.total}
                      {student.progress.missed > 0 && (
                        <span style={{ color: "#ef4444", marginLeft: 8, fontSize: 13 }}>
                          {t("students.missed")}: {student.progress.missed}
                        </span>
                      )}
                    </CellValue>
                    <ProgressBar
                      $value={student.progress.total ? student.progress.done / student.progress.total : 0}
                      $color="#10b981"
                    />
                  </CellContent>
                )}
              </TableCell>
            </TableRow>
          ))
        )}
      </PracticeDaysSection>
    </DashboardContainer>
  );
}
