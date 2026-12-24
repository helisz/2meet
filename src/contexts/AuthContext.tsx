import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { SESSION_STORAGE_KEY } from '../lib/constants';
import {
  rpcCreateGuest,
  rpcGetMe,
  rpcLogin,
  rpcLogout,
  rpcRegister,
  rpcUpdateProfile,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type { ApiResult, UserPublic } from '../types';

interface StoredSession {
  token: string;
  expires_at: string;
  user: UserPublic;
}

interface AuthContextValue {
  user: UserPublic | null;
  token: string | null;
  isGuest: boolean;
  initializing: boolean;
  login: (username: string, pin: string) => Promise<ApiResult<UserPublic>>;
  register: (payload: {
    username: string;
    display_name: string;
    department?: string;
    avatar_color: string;
    pin: string;
  }) => Promise<ApiResult<UserPublic>>;
  createGuest: (payload: {
    display_name: string;
    meeting_id: string;
    avatar_color?: string;
  }) => Promise<ApiResult<{ token: string; user: UserPublic }>>;
  updateProfile: (
    display_name: string,
    avatar_color: string,
    department?: string,
    working_days?: number[]
  ) => Promise<ApiResult<UserPublic>>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.token || !parsed?.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialSession] = useState<StoredSession | null>(() => readStoredSession());
  const [user, setUser] = useState<UserPublic | null>(() => initialSession?.user ?? null);
  const [token, setToken] = useState<string | null>(() => initialSession?.token ?? null);
  const [initializing, setInitializing] = useState<boolean>(
    () => Boolean(initialSession && isSupabaseConfigured)
  );

  useEffect(() => {
    let active = true;
    if (!initialSession) {
      setInitializing(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setInitializing(false);
      return;
    }

    rpcGetMe(initialSession.token).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setUser(res.data);
        writeStoredSession({ ...initialSession, user: res.data });
      } else if (res.error === 'UNAUTHORIZED') {
        setUser(null);
        setToken(null);
        writeStoredSession(null);
      }
      setInitializing(false);
    });

    return () => {
      active = false;
    };
  }, [initialSession]);

  const login = useCallback(async (username: string, pin: string): Promise<ApiResult<UserPublic>> => {
    const res = await rpcLogin({ username, pin });
    if (res.ok && res.data) {
      setToken(res.data.token);
      setUser(res.data.user);
      writeStoredSession(res.data);
      return { ok: true, data: res.data.user };
    }
    return {
      ok: false,
      error: res.error,
      remaining_attempts: res.remaining_attempts,
      retry_after_seconds: res.retry_after_seconds,
      locked_until: res.locked_until,
    };
  }, []);

  const register = useCallback(
    async (payload: {
      username: string;
      display_name: string;
      department?: string;
      avatar_color: string;
      pin: string;
    }): Promise<ApiResult<UserPublic>> => {
      const res = await rpcRegister(payload);
      if (res.ok && res.data) {
        setToken(res.data.token);
        setUser(res.data.user);
        writeStoredSession(res.data);
        return { ok: true, data: res.data.user };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const createGuest = useCallback(
    async (payload: {
      display_name: string;
      meeting_id: string;
      avatar_color?: string;
    }): Promise<ApiResult<{ token: string; user: UserPublic }>> => {
      const res = await rpcCreateGuest(payload);
      if (res.ok && res.data) {
        setToken(res.data.token);
        setUser(res.data.user);
        writeStoredSession(res.data);
        return { ok: true, data: { token: res.data.token, user: res.data.user } };
      }
      return { ok: false, error: res.error };
    },
    []
  );

  const updateProfile = useCallback(
    async (
      display_name: string,
      avatar_color: string,
      department?: string,
      working_days?: number[]
    ): Promise<ApiResult<UserPublic>> => {
      if (!token) return { ok: false, error: 'UNAUTHORIZED' };
      const res = await rpcUpdateProfile(
        token,
        display_name,
        avatar_color,
        department,
        working_days
      );
      if (res.ok && res.data) {
        setUser(res.data);
        const stored = readStoredSession();
        if (stored) {
          writeStoredSession({ ...stored, user: res.data });
        }
        return { ok: true, data: res.data };
      }
      return { ok: false, error: res.error };
    },
    [token]
  );

  const logout = useCallback(async () => {
    if (token) {
      await rpcLogout(token);
    }
    setUser(null);
    setToken(null);
    writeStoredSession(null);
  }, [token]);

  const isGuest = Boolean(user?.is_guest);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isGuest,
        initializing,
        login,
        register,
        createGuest,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
