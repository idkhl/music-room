import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as authApi from "../api/auth";
import { setSessionInvalidHandler } from "../api/client";
import * as userApi from "../api/user";
import type { UserMe } from "../types";
import { clearToken, getToken, setToken } from "./session";

interface AuthContextValue {
  user: UserMe | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<UserMe>;
  register: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<UserMe>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserMe | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserMe | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<UserMe | null> => {
    const token = await getToken();
    if (!token) {
      setUser(null);
      return null;
    }

    try {
      const me = await userApi.getMe();
      // Stale tokens from older register responses must not create a session.
      if (!me.email_verified) {
        await clearToken();
        setUser(null);
        return null;
      }
      setUser(me);
      return me;
    } catch {
      await clearToken();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    setSessionInvalidHandler(() => {
      void clearToken().then(() => setUser(null));
    });
    return () => setSessionInvalidHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const failSafe = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, 8000);

    refreshUser()
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(failSafe);
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(failSafe);
    };
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const { access_token } = await authApi.login(email, password);
    await setToken(access_token);
    try {
      const me = await userApi.getMe();
      setUser(me);
      return me;
    } catch (error) {
      await clearToken();
      setUser(null);
      throw error;
    }
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    // Register creates the account and sends a verification email only.
    // A session is created later via login, after the email is verified.
    await authApi.register(email, password);
    await clearToken();
    setUser(null);
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const { access_token } = await authApi.googleAuth(idToken);
    await setToken(access_token);
    try {
      const me = await userApi.getMe();
      setUser(me);
      return me;
    } catch (error) {
      await clearToken();
      setUser(null);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    await clearToken();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, loginWithGoogle, logout, refreshUser],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
