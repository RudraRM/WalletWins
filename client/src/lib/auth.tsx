import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";

export type AuthUser = { id: string; email: string; name?: string };

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  signIn: (email?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);
const sessionKey = "walletwins.mock-user.v1";

// TODO: Replace with Supabase auth. This client-only session is for UI testing.
function readSession(): AuthUser | null {
  try {
    const value = JSON.parse(localStorage.getItem(sessionKey) ?? "null");
    if (value?.id !== "test-user" || typeof value.email !== "string" || !value.email.trim()) return null;
    return { id: value.id, email: value.email };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(readSession);
  const [, navigate] = useLocation();
  const cache = useQueryClient();

  // TODO: Replace with Supabase auth session initialization and onAuthStateChange.
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== sessionKey && event.key !== null) return;
      const next = readSession();
      cache.clear();
      if (!next && user) navigate("/", { replace: true });
      setUser(next);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [cache, navigate, user]);

  async function signIn(email?: string) {
    const next = { id: "test-user", email: email?.trim() || "test@example.com" };
    localStorage.setItem(sessionKey, JSON.stringify(next));
    setUser(next);
  }

  async function signOut() {
    try {
      localStorage.removeItem(sessionKey);
    } finally {
      cache.clear();
      navigate("/", { replace: true });
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth requires AuthProvider");
  return auth;
}
