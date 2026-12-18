import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, type Account, type User } from "../api/auth";
import { trackEvent } from "../analytics/pendo";
import { clearSession, readSession, saveSession } from "./session";

interface AuthState {
  user: User | null;
  account: Account | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Replaces the signed-in user's details, after they edit their profile. */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Holds the signed-in user and their account (company), and signs in and out against the Tripwise API. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession);
  const user = session?.user ?? null;
  const account = session?.account ?? null;

  // Identify the signed-in user and their account to Novus by Pendo after sign-in, on a
  // reload that restores the session, and after they edit their profile.
  useEffect(() => {
    if (!user || !account) return;
    pendo.identify({
      visitor: {
        id: user.id,
        email: user.email,
        full_name: user.name,
        role: user.role,
        accountId: user.accountId,
      },
      account: {
        id: account.id,
        name: account.name,
        plan: account.plan,
      },
    });
  }, [user, account]);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await authApi.signIn(email, password);
    saveSession(signedIn);
    setSession(signedIn);
    // The API accepted the credentials and the session was saved.
    trackEvent("User signed in", {
      user_role: signedIn.user.role,
      account_plan: signedIn.account.plan,
    });
  }, []);

  const signOut = useCallback(async () => {
    const ending = readSession();
    let apiSignedOut = false;
    try {
      await authApi.signOut();
      apiSignedOut = true;
    } finally {
      clearSession();
      setSession(null);
      // The session was cleared from the browser. Sent before the Pendo session is
      // cleared, so the event is attributed to the visitor who signed out.
      trackEvent("User signed out", {
        user_role: ending?.user.role ?? "unknown",
        account_plan: ending?.account.plan ?? "unknown",
        api_signed_out: apiSignedOut,
      });
      // Start a fresh anonymous visitor so the next user isn't tracked as this one.
      pendo.clearSession();
    }
  }, []);

  const updateUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current) return current;
      const updated = { ...current, user };
      saveSession(updated);
      return updated;
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      account,
      signIn,
      signOut,
      updateUser,
    }),
    [user, account, signIn, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return auth;
}
