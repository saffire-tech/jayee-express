import { router, usePathname } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";

import { ApiError, getMyProfile, type GetMyProfileOutput } from "./api.gen";
import { signOut, useSession } from "./supabase-auth";

export type Profile = GetMyProfileOutput;

interface Account {
  /** True until the phone knows whether someone is signed in. */
  starting: boolean;
  signedIn: boolean;
  email: string;
  /** The signed-in person's details; undefined while they load or when nobody is signed in. */
  profile: Profile | undefined;
  /** Set when the details could not be loaded. */
  profileFailed: boolean;
  reloadProfile: () => void;
  /** Puts details a save just returned on every screen. */
  applyProfile: (profile: Profile) => void;
}

const AccountContext = createContext<Account>({
  starting: true,
  signedIn: false,
  email: "",
  profile: undefined,
  profileFailed: false,
  reloadProfile: () => {},
  applyProfile: () => {},
});

export const useAccount = () => useContext(AccountContext);

/** A server's own plain-language refusal, or the fallback when it gave none. */
export function refusal(error: unknown, fallback: string): string {
  if (error instanceof ApiError && (error.status === 400 || error.status === 409)) {
    const said = (error.body as { error?: unknown } | null)?.error;
    if (typeof said === "string" && said !== "Invalid input") return said;
  }
  return fallback;
}

export async function createAccount(email: string, password: string, fullName: string, siteUrl: string | undefined) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, ...(siteUrl ? { emailRedirectTo: siteUrl } : {}) },
  });
  if (error) throw error;
  /** False when the email must be confirmed before the first sign-in. */
  return { signedIn: data.session !== null };
}

export async function sendPasswordReset(email: string, redirectTo: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const toast = useToast();
  const pathname = usePathname();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | undefined>(undefined);
  const [profileFailed, setProfileFailed] = useState(false);
  const turn = useRef(0);

  const load = useCallback(() => {
    const mine = ++turn.current;
    setProfileFailed(false);
    if (!userId) {
      setProfile(undefined);
      return;
    }
    getMyProfile()
      .then((result) => {
        if (mine !== turn.current) return;
        if (result.suspended) {
          // A suspended account is signed out at once, as on the website.
          void signOut();
          toast.show({ message: "Your account has been suspended. Contact support." });
          return;
        }
        setProfile(result);
      })
      .catch(() => {
        if (mine === turn.current) setProfileFailed(true);
      });
  }, [userId, toast]);

  useEffect(() => {
    setProfile(undefined);
    load();
  }, [load]);

  // Shops and products are shown by city, so a signed-in person picks theirs before anything else.
  const needsCity = Boolean(userId) && profile !== undefined && !profile.city;
  useEffect(() => {
    if (needsCity && pathname !== "/select-city") router.push("/select-city");
  }, [needsCity, pathname]);

  const value = useMemo<Account>(
    () => ({
      starting: loading,
      signedIn: Boolean(userId),
      email: session?.user.email ?? "",
      profile: userId ? profile : undefined,
      profileFailed,
      reloadProfile: load,
      applyProfile: setProfile,
    }),
    [loading, userId, session?.user.email, profile, profileFailed, load],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
