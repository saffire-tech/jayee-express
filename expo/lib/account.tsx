import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, usePathname } from "expo-router";
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";

import { ApiError, getMyProfile, type GetMyProfileOutput } from "./api.gen";
import { isCountry, setAppCountry, type Country } from "./format";
import { signOut, useSession } from "./supabase-auth";

const COUNTRY_KEY = "shodel_country";
/** Screens a person can use before a country is known. */
const NO_COUNTRY_NEEDED = ["/select-country", "/sign-in", "/forgot-password", "/legal"];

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
  /** The signed-in person's locked country, or the one a visitor picked on this phone; null until one is known. */
  country: Country | null;
  /** Remembers which country a signed-out visitor browses. */
  chooseCountry: (country: Country) => void;
}

const AccountContext = createContext<Account>({
  starting: true,
  signedIn: false,
  email: "",
  profile: undefined,
  profileFailed: false,
  reloadProfile: () => {},
  applyProfile: () => {},
  country: null,
  chooseCountry: () => {},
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

export async function createAccount(email: string, password: string, fullName: string, country: Country, siteUrl: string | undefined) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, country }, ...(siteUrl ? { emailRedirectTo: siteUrl } : {}) },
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

  // The country picked on this phone, used until someone signs in. `undefined` while storage answers.
  const [picked, setPicked] = useState<Country | null | undefined>(undefined);
  useEffect(() => {
    AsyncStorage.getItem(COUNTRY_KEY)
      .then((value) => setPicked(isCountry(value) ? value : null))
      .catch(() => setPicked(null));
  }, []);
  const chooseCountry = useCallback((next: Country) => {
    setPicked(next);
    void AsyncStorage.setItem(COUNTRY_KEY, next).catch(() => {});
  }, []);

  const locked = userId && isCountry(profile?.country) ? profile.country : null;
  const country = locked ?? picked ?? null;
  // Amounts are formatted for this country; screens under CountryScope remount when it changes.
  setAppCountry(country ?? "GH");
  useEffect(() => {
    if (locked && locked !== picked) chooseCountry(locked);
  }, [locked, picked, chooseCountry]);

  // Ghana and Kenya never mix, so the country is settled before anything else:
  // a signed-in person locks theirs once, a visitor picks which one to browse.
  const needsCountry =
    !loading && picked !== undefined && (userId ? profile !== undefined && !profile.country : picked === null);
  useEffect(() => {
    if (needsCountry && !NO_COUNTRY_NEEDED.some((p) => pathname.startsWith(p))) router.push("/select-country");
  }, [needsCountry, pathname]);

  // Ghana's shops are shown by city, so a signed-in Ghanaian picks theirs next. Kenya has no city split.
  const needsCity = Boolean(userId) && profile !== undefined && profile.country === "GH" && !profile.city;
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
      country,
      chooseCountry,
    }),
    [loading, userId, session?.user.email, profile, profileFailed, load, country, chooseCountry],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

/** Remounts the screens when the country changes, so every list and amount belongs to the new one. */
export function CountryScope({ children }: { children: ReactNode }) {
  const { country } = useAccount();
  return <Fragment key={country === "KE" ? "KE" : "GH"}>{children}</Fragment>;
}
