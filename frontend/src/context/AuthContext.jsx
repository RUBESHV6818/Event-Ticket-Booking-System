import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext } from "./auth-context.js";
import api from "../lib/api.js";

function readStoredUser() {
  try {
    const saved = localStorage.getItem("gather-user");
    return saved ? JSON.parse(saved) : null;
  } catch {
    localStorage.removeItem("gather-user");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const signIn = useCallback(async (path, details) => {
    const { data } = await api.post(path, details);
    localStorage.setItem("gather-token", data.token);
    localStorage.setItem("gather-user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem("gather-token");
    localStorage.removeItem("gather-user");
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener("gather:unauthorized", signOut);
    return () => window.removeEventListener("gather:unauthorized", signOut);
  }, [signOut]);

  const value = useMemo(() => ({
    user,
    login: (details) => signIn("/auth/login", details),
    register: (details) => signIn("/auth/register", details),
    logout: signOut,
  }), [user, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
