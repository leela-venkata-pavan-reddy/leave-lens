/**
 * Sign-in for the app. The server keeps the session (an httpOnly cookie); this
 * file only asks the server who is signed in and shows the result on every screen.
 *
 *   // src/App.tsx: the sign-in page is open to everyone, the rest needs a user
 *   <Route path="/login" element={<SignIn />} />
 *   <Route path="/*" element={<RequireSignIn>...</RequireSignIn>} />
 *
 *   const user = useUser();          // the signed-in person, or null
 *   const signOut = useSignOut();    // await signOut() ends the session
 *
 * The server checks every private request too; this only decides what is shown.
 */
import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";

import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";

export interface User {
  id: number;
  name: string;
  email: string;
  role: "member" | "manager";
  teamId: number;
  teamName: string;
}

const SESSION_KEY = ["session"];

async function fetchSession(): Promise<User | null> {
  const res = await fetch("/api/auth/me");
  if (res.status === 401) return null;
  if (!res.ok) throw new Error("We could not check your sign-in.");
  return res.json();
}

/** Who is signed in, or null. */
export function useUser(): User | null {
  const { data } = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: Infinity, retry: false });
  return data ?? null;
}

/** Signs in with email and password. Throws with the server's message when refused. */
export function useSignIn() {
  const queryClient = useQueryClient();
  return async (email: string, password: string): Promise<void> => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Sign-in failed. Try again.");
    queryClient.setQueryData(SESSION_KEY, data as User);
  };
}

/** Ends the session on the server and forgets the signed-in person here. */
export function useSignOut() {
  const queryClient = useQueryClient();
  return async (): Promise<void> => {
    await fetch("/api/auth/logout", { method: "POST" });
    queryClient.setQueryData(SESSION_KEY, null);
  };
}

/** Shows its content only to someone signed in; sends anyone else to /login. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: fetchSession,
    staleTime: Infinity,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <LoadingState variant="list" count={3} />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12">
        <ErrorState
          message="We could not check your sign-in. Check your connection and try again."
          onRetry={() => queryClient.invalidateQueries({ queryKey: SESSION_KEY })}
        />
      </div>
    );
  }
  if (!data) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
