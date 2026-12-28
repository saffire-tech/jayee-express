import { useEffect, useState } from "react";
import { useLocation } from "@/lib/router-compat";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { COUNTRIES, type Country } from "@/lib/money";
import { rememberCountry, savedCountry } from "@/lib/countryChoice";

const SKIP = ["/auth", "/reset-password", "/privacy-policy", "/terms", "/download", "/.lovable"];

/** Two large choices, Ghana or Kenya. Shared by sign-up and the one-time country screen. */
export function CountryChoice({ value, onChange, disabled }: { value: Country | null; onChange: (c: Country) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Country" className="grid grid-cols-2 gap-3">
      {COUNTRIES.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={value === c.id}
          disabled={disabled}
          onClick={() => onChange(c.id)}
          className={`rounded-xl border-2 p-3 text-left transition-colors ${value === c.id ? "border-primary bg-accent text-primary" : "border-border hover:border-primary/50"}`}
        >
          <span className="block font-semibold">{c.name}</span>
          <span className="block text-xs text-muted-foreground">{c.description}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Asks for the country once: signed-in people without one must choose (and it is then locked);
 * visitors choose which country to browse on this device.
 */
export default function CountryGate() {
  const { user, profile, loading, updateProfile } = useAuth();
  const { pathname } = useLocation();
  const [guestKnown, setGuestKnown] = useState(true);
  const [choice, setChoice] = useState<Country | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setGuestKnown(savedCountry() !== null);
  }, []);

  if (loading || SKIP.some((p) => pathname.startsWith(p))) return null;
  const mustLock = Boolean(user && profile && !profile.country);
  const guestAsk = !user && !guestKnown;
  if (!mustLock && !guestAsk) return null;

  const confirm = async () => {
    if (!choice) return;
    setSaving(true);
    setError("");
    try {
      if (mustLock) await updateProfile({ country: choice });
      rememberCountry(choice);
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your country. Please try again.");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent className="max-w-sm [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{mustLock ? "Choose your country" : "Where are you shopping?"}</DialogTitle>
          <DialogDescription>
            {mustLock
              ? "You'll only see shops, prices and payment options for this country. This cannot be changed later."
              : "You'll see shops and prices for this country. Your account's country is chosen when you sign up."}
          </DialogDescription>
        </DialogHeader>
        <CountryChoice value={choice} onChange={setChoice} disabled={saving} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        {/* Wrapped so the rule that hides the dialog's own close button leaves this one alone. */}
        <div>
          <Button variant="hero" className="w-full" disabled={!choice || saving} onClick={confirm}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mustLock ? "Confirm country" : "Continue"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
