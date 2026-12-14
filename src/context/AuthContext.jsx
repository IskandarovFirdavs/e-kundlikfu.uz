// context/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext({});

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  // "expired" when the session ended by itself (shown on the login page)
  const [logoutReason, setLogoutReason] = useState(null);

  // App start: a saved refresh token gives a new access token, then the profile is loaded.
  useEffect(() => {
    let cancelled = false;

    async function initializeAuth() {
      if (!api.hasSession()) {
        setUser(null);
        setAuthChecked(true);
        setLoading(false);
        return;
      }
      try {
        const profile = await api.getCurrentUser();
        if (!cancelled) setUser(profile);
      } catch (error) {
        if (!cancelled) {
          // Without network the tokens are kept: the user can reload later.
          if (error?.status === 401) api.clearTokens({ broadcast: false });
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
          setLoading(false);
        }
      }
    }

    initializeAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  // The API client tells us when the session ends (refresh failed or logout in another tab).
  useEffect(
    () =>
      api.subscribe((event) => {
        if (event.type === "logout") {
          setUser(null);
          setLogoutReason(event.reason === "expired" ? "expired" : null);
        }
      }),
    [],
  );

  const login = useCallback(async (username, password) => {
    try {
      await api.login(username, password);
      const profile = await api.getCurrentUser();
      setUser(profile);
      setLogoutReason(null);
      return { success: true, user: profile };
    } catch (error) {
      api.clearTokens({ broadcast: false });
      setUser(null);
      return { success: false, error };
    }
  }, []);

  const logout = useCallback(async () => {
    // "manual": the next user must not be sent to the page of the previous one
    setLogoutReason("manual");
    await api.logout();
    setUser(null);
  }, []);

  // Reload the profile (for example after a daily report was sent).
  const refreshUser = useCallback(async () => {
    const profile = await api.getCurrentUser();
    setUser(profile);
    return profile;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      refreshUser,
      updateUser: setUser,
      isAuthenticated: !!user,
      hasRole: (role) => user?.role === role,
      authChecked,
      logoutReason,
    }),
    [user, loading, login, logout, refreshUser, authChecked, logoutReason],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
