import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  authApi,
  clearStoredAuth,
  getStoredTokens,
  getStoredUser,
  setStoredTokens,
  setStoredUser,
} from '../services/api.js';

const AuthContext = createContext(null);

function normalizeAuthResponse(data, fallbackEmail) {
  const tokens = {
    access: data.access,
    refresh: data.refresh,
  };

  const user = data.user || {
    id: data.id,
    email: data.email || fallbackEmail,
    name: data.name || fallbackEmail,
    role: data.role,
  };

  return { tokens, user };
}

export function AuthProvider({ children }) {
  const [tokens, setTokens] = useState(getStoredTokens());
  const [user, setUser] = useState(getStoredUser());

  const login = async (payload) => {
    const data = await authApi.login(payload);
    const auth = normalizeAuthResponse(data, payload.email);
    setStoredTokens(auth.tokens);
    setStoredUser(auth.user);
    setTokens(auth.tokens);
    setUser(auth.user);
    return auth.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    if (data.access && data.refresh) {
      const auth = normalizeAuthResponse(data, payload.email);
      setStoredTokens(auth.tokens);
      setStoredUser(auth.user);
      setTokens(auth.tokens);
      setUser(auth.user);
      return auth.user;
    }
    return login({ email: payload.email, password: payload.password });
  };

  const logout = () => {
    clearStoredAuth();
    setTokens(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      isAuthenticated: Boolean(tokens?.access),
      accessToken: tokens?.access,
      refreshToken: tokens?.refresh,
      user,
      login,
      register,
      logout,
    }),
    [tokens, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
