import { notifyNewDevice } from "@/lib/newDevice.functions";
import type React from "react";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isCountry, setViewerCountry, type Country } from "@/lib/money";
import { rememberCountry, savedCountry } from "@/lib/countryChoice";

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  campus: string | null;
  smsh_verified?: boolean;
  current_mode: "buyer" | "seller" | "delivery" | null;
  is_suspended: boolean | null;
  city: string | null;
  /** Ghana or Kenya; chosen once and then locked. */
  country: Country | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** The locked country of the signed-in person, or the one a visitor picked on this device. */
  country: Country | null;
  signUp: (email: string, password: string, fullName: string, country: Country) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
  switchMode: (mode: "buyer" | "seller" | "delivery") => Promise<void>;
}

// Keep one context instance across hot reloads so providers and consumers always match.
const g = globalThis as unknown as { __authContext?: React.Context<AuthContextType | undefined> };
const AuthContext = g.__authContext ?? (g.__authContext = createContext<AuthContextType | undefined>(undefined));

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestCountry, setGuestCountry] = useState<Country | null>(null);
  const { toast } = useToast();

  const fetchProfile = async (userId: string, shouldCheckSuspension = true) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, user_id, full_name, avatar_url, phone, campus, smsh_verified, current_mode, created_at, updated_at, is_suspended, is_online, city, country")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }

    // Check if user is suspended and log them out
    if (shouldCheckSuspension && data?.is_suspended) {
      await supabase.auth.signOut();
      toast({
        title: "Account Suspended",
        description: "Your account has been suspended. Please contact support.",
        variant: "destructive",
      });
      return null;
    }

    return data ? ({ ...data, country: isCountry(data.country) ? data.country : null } as Profile) : null;
  };

  const checkNewDevice = async () => {
    try {
      const { getDeviceHash, getDeviceLabel } = await import("@/lib/deviceFingerprint");
      const device_hash = await getDeviceHash();
      await notifyNewDevice({ data: { device_hash, user_agent: getDeviceLabel() } });
    } catch (e) {
      console.warn("notify-new-device call failed", e);
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST to prevent missing events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // Only synchronous state updates here to avoid deadlocks
        setSession(session);
        setUser(session?.user ?? null);
        
        // Defer Supabase calls with setTimeout to prevent deadlocks
        if (session?.user) {
          setTimeout(() => {
            fetchProfile(session.user.id).then(setProfile);
          }, 0);
          if (event === "SIGNED_IN") {
            setTimeout(() => { checkNewDevice(); }, 100);
          }
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id).then(setProfile);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName: string, country: Country) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, country }
      }
    });

    if (error) throw error;
    rememberCountry(country);

    toast({
      title: "Account created!",
      description: "Welcome to Jayee Express. You can now start exploring.",
    });
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    toast({
      title: "Welcome back!",
      description: "You've successfully signed in.",
    });
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    
    setProfile(null);
    toast({
      title: "Signed out",
      description: "See you next time!",
    });
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) throw new Error("No user logged in");

    const { error } = await supabase
      .from("profiles")
      .update(updates as any)
      .eq("user_id", user.id);

    if (error) throw error;

    const updatedProfile = await fetchProfile(user.id);
    setProfile(updatedProfile);

    toast({
      title: "Profile updated",
      description: "Your changes have been saved.",
    });
  };

  const switchMode = async (mode: "buyer" | "seller" | "delivery") => {
    await updateProfile({ current_mode: mode });
  };

  const country = profile?.country ?? guestCountry;
  // Set prices before the country-scoped children render, never in the server worker.
  if (typeof window !== "undefined") setViewerCountry(country ?? "GH");

  useEffect(() => {
    setGuestCountry(savedCountry());
  }, []);

  // Prices follow the viewer's country; the page shell re-renders its content when this changes.
  useEffect(() => {
    if (!country) return;
    setViewerCountry(country);
    rememberCountry(country);
  }, [country]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        country,
        signUp,
        signIn,
        signOut,
        updateProfile,
        switchMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
