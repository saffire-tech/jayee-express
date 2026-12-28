import { useState, useEffect } from "react";
import { useNavigate, Link } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

import { toast } from "sonner";
import { User, Phone, ArrowLeft, Loader2, Store, ShoppingBag, Bell, BellOff, History, MapPin, Truck, CalendarClock, Lock } from "lucide-react";
import { countryName } from "@/lib/money";
import Navbar from "@/components/layout/Navbar";
import LocationSelector from "@/components/ui/LocationSelector";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { Badge } from "@/components/ui/badge";

const Profile = () => {
  const { user, profile, updateProfile, switchMode, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [campus, setCampus] = useState("");
  const [smshCode, setSmshCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [riderApp, setRiderApp] = useState<any>(null);
  const [riderLoading, setRiderLoading] = useState(true);


  const { 
    isSupported, 
    isSubscribed, 
    permission, 
    isLoading: notificationLoading,
    subscribe,
    unsubscribe 
  } = usePushNotifications();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setCampus(profile.campus || "");
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (campus === "SMSH" && !profile?.smsh_verified) {
        const { error } = await supabase.rpc("verify_smsh_area", { _code: smshCode });
        if (error) throw error;
      }
      await updateProfile({
        full_name: fullName,
        phone,
        campus,
      } as any);
    } catch (error: any) {
      toast.error(error.message || "Could not save your profile");
    } finally {
      setSaving(false);
    }
  };


  const loadRiderApp = async () => {
    if (!user) return;
    setRiderLoading(true);
    // Riders are signed on by shop owners; any invite or active link counts.
    const { data } = await (supabase as any)
      .from("store_riders")
      .select("id, status")
      .eq("rider_user_id", user.id)
      .in("status", ["invited", "active"]);
    const rows = (data || []) as { status: string }[];
    setRiderApp(rows.length ? { status: rows.some((r) => r.status === "active") ? "active" : "invited" } : null);
    setRiderLoading(false);
  };

  useEffect(() => {
    loadRiderApp();
  }, [user]);

  const handleModeSwitch = async (mode: "buyer" | "seller" | "delivery") => {
    if (mode === "delivery") {
      if (!riderApp) {
        toast.info("Ask a shop owner to invite you as their delivery rider.");
        return;
      }
      navigate("/delivery");
      return;
    }
    await switchMode(mode as any);
  };

  const handleNotificationToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe();
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container max-w-2xl mx-auto px-4 pt-28 pb-16">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-8 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </button>

        <h1 className="text-3xl font-bold mb-2">Profile Settings</h1>
        <p className="text-muted-foreground mb-8">Manage your account and preferences</p>

        {/* Quick Links */}
        <div className="bg-card rounded-2xl border border-border p-6 mb-8">
          <h2 className="font-semibold mb-4">Quick Links</h2>
          <Link to="/purchases">
            <Button variant="outline" className="w-full justify-start gap-3">
              <History className="h-5 w-5" />
              View Purchase History
            </Button>
          </Link>
          <Link to="/bookings" className="block mt-2">
            <Button variant="outline" className="w-full justify-start gap-3">
              <CalendarClock className="h-5 w-5" />
              My Bookings
            </Button>
          </Link>
        </div>

        {/* Mode Switcher */}
        <div className="bg-card rounded-2xl border border-border p-6 mb-8">
          <h2 className="font-semibold mb-4">Current Mode</h2>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleModeSwitch("buyer")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all ${
                profile?.current_mode === "buyer"
                  ? "border-primary bg-accent"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <ShoppingBag className={`h-5 w-5 ${profile?.current_mode === "buyer" ? "text-primary" : ""}`} />
              <span className="font-medium text-sm">Buyer</span>
            </button>
            <button
              onClick={() => handleModeSwitch("seller")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all ${
                profile?.current_mode === "seller"
                  ? "border-primary bg-accent"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <Store className={`h-5 w-5 ${profile?.current_mode === "seller" ? "text-primary" : ""}`} />
              <span className="font-medium text-sm">Seller</span>
            </button>
            <button
              onClick={() => handleModeSwitch("delivery")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all ${
                profile?.current_mode === "delivery"
                  ? "border-primary bg-accent"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <Truck className={`h-5 w-5 ${profile?.current_mode === "delivery" ? "text-primary" : ""}`} />
              <span className="font-medium text-sm">Delivery</span>
            </button>
          </div>

          {/* Rider application status */}
          {!riderLoading && (
            <div className="mt-4">
              {riderApp?.status === "invited" && (
                <div className="rounded-lg bg-yellow-500/10 border border-yellow-500/30 p-3 text-sm">
                  <Badge variant="outline" className="mb-2 border-yellow-600 text-yellow-700">Rider invite waiting</Badge>
                  <p className="text-muted-foreground">A shop invited you to deliver for them. Tap Delivery to respond.</p>
                </div>
              )}
              {riderApp?.status === "active" && (
                <div className="rounded-lg bg-green-500/10 border border-green-500/30 p-3 text-sm">
                  <Badge variant="outline" className="mb-2 border-green-600 text-green-700">Delivery rider</Badge>
                  <p className="text-muted-foreground">Open the Delivery Dashboard to see your assigned deliveries.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Country: chosen once, then locked */}
        <div className="bg-card rounded-2xl border border-border p-6 mb-8">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <Lock className="h-4 w-4" /> Your Country
          </h2>
          <p className="text-lg font-medium">{countryName(profile?.country)}</p>
          <p className="text-sm text-muted-foreground">
            You only see shops, prices and payment options for this country. It was chosen when you joined and cannot be changed.
          </p>
        </div>

        {/* City Selector (Ghana only; Kenya is open to every town) */}
        {profile?.country === "GH" && <div className="bg-card rounded-2xl border border-border p-6 mb-8">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Your City
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            You'll only see stores, products, and deliveries from this city.
          </p>
          <div className="grid grid-cols-1 gap-3">
            {(["Accra"] as const).map((c) => (
              <button
                key={c}
                onClick={async () => {
                  if (profile?.city === c) return;
                  await updateProfile({ city: c } as any);
                }}
                className={`flex-1 p-4 rounded-xl border-2 transition-all font-medium ${
                  profile?.city === c
                    ? "border-primary bg-accent text-primary"
                    : "border-border hover:border-primary/50"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>}


        {/* Notification Settings */}
        {isSupported && (
          <div className="bg-card rounded-2xl border border-border p-6 mb-8">
            <h2 className="font-semibold mb-4">Notifications</h2>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isSubscribed ? (
                  <Bell className="h-5 w-5 text-primary" />
                ) : (
                  <BellOff className="h-5 w-5 text-muted-foreground" />
                )}
                <div>
                  <p className="font-medium">Push Notifications</p>
                  <p className="text-sm text-muted-foreground">
                    {isSubscribed 
                      ? "You'll receive notifications for new messages and orders"
                      : "Enable to get notified about new messages and orders"}
                  </p>
                </div>
              </div>
              <Switch
                checked={isSubscribed}
                onCheckedChange={handleNotificationToggle}
                disabled={notificationLoading || permission === 'denied'}
              />
            </div>
            {permission === 'denied' && (
              <p className="text-sm text-destructive mt-3">
                Notifications are blocked. Please enable them in your browser settings.
              </p>
            )}
          </div>
        )}

        {/* Profile Form */}
        <form onSubmit={handleSave} className="bg-card rounded-2xl border border-border p-6">
          <h2 className="font-semibold mb-6">Personal Information</h2>
          
          <div className="space-y-5">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={user?.email || ""}
                disabled
                className="mt-1 bg-muted"
              />
            </div>

            <div>
              <Label htmlFor="fullName">Full Name</Label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <div className="relative mt-1">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Your phone number"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="campus">Area</Label>
              <LocationSelector
                value={campus}
                onChange={(area) => { setCampus(area); setSmshCode(""); }}
                placeholder="Select your area"
                className="mt-1"
                city={profile?.city}
              />
            </div>


            {campus === "SMSH" && !profile?.smsh_verified && <div><Label htmlFor="smsh-code">SMSH access code</Label><Input id="smsh-code" type="password" value={smshCode} onChange={(e) => setSmshCode(e.target.value)} className="mt-1 h-11" autoComplete="off" /><p className="text-xs text-muted-foreground mt-1">Enter your SMSH code to confirm your area.</p></div>}

            <Button type="submit" variant="hero" className="w-full" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Profile;
