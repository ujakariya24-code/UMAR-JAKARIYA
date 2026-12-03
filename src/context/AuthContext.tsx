import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  fetchAdminAuthStatus,
  loginAdminWithPassword,
  logoutAdminSession,
  setupInitialAdmin,
} from '../lib/api.ts';
import type { AdminProfileDTO } from '../shared/types.ts';

interface AuthContextValue {
  adminProfile: AdminProfileDTO | null;
  loading: boolean;
  needsSetup: boolean;
  envOverrideActive: boolean;
  authError: string | null;
  login: (username: string, password: string) => Promise<void>;
  setupAdmin: (username: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  getToken: () => Promise<string>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep session token strictly in JS/React memory (never localStorage/sessionStorage)
  const tokenRef = useRef<string | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envOverrideActive, setEnvOverrideActive] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const status = await fetchAdminAuthStatus();
        if (!active) return;
        setNeedsSetup(status.needsSetup);
        setEnvOverrideActive(status.envOverrideActive);
      } catch (err) {
        console.error('Failed to check auth bootstrap status:', err);
        if (!active) return;
        if (err instanceof ApiError) {
          setAuthError(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setAuthError(null);
    setLoading(true);
    try {
      const session = await loginAdminWithPassword(username, password);
      tokenRef.current = session.token;
      setAdminProfile(session.user);
      setNeedsSetup(false);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Gagal masuk ke panel admin. Periksa koneksi Anda.';
      setAuthError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const setupAdmin = useCallback(
    async (username: string, password: string, name?: string) => {
      setAuthError(null);
      setLoading(true);
      try {
        const session = await setupInitialAdmin(username, password, name);
        tokenRef.current = session.token;
        setAdminProfile(session.user);
        setNeedsSetup(false);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : 'Gagal membuat akun administrator awal.';
        setAuthError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const currentToken = tokenRef.current;
    tokenRef.current = null;
    setAdminProfile(null);
    setAuthError(null);
    if (currentToken) {
      await logoutAdminSession(currentToken).catch(() => {});
    }
  }, []);

  const getToken = useCallback(async () => {
    if (!tokenRef.current) {
      setAdminProfile(null);
      throw new Error('Sesi admin telah berakhir. Silakan masuk kembali.');
    }
    return tokenRef.current;
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        adminProfile,
        loading,
        needsSetup,
        envOverrideActive,
        authError,
        login,
        setupAdmin,
        logout,
        getToken,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
