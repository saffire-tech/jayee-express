import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type LocationModule = typeof import("expo-location");

// A build made before this feature has no location module; loading it there would close the app at launch.
const present = Platform.OS === "web" || requireOptionalNativeModule("ExpoLocation") != null;
const Location: LocationModule | null = present ? (require("expo-location") as LocationModule) : null;

/** False on an installed version that needs an update before it can read the phone's location. */
export const locationAvailable = Location !== null;

export type LocationAnswer = { latitude: number; longitude: number } | "denied" | "unavailable";

/** True when the system has not asked the person about location yet. */
export async function locationNotAskedYet(): Promise<boolean> {
  if (!Location) return false;
  try {
    const current = await Location.getForegroundPermissionsAsync();
    return !current.granted && current.canAskAgain && current.status !== "denied";
  } catch {
    return false;
  }
}

/** Asks for location while the app is open (the system prompt on first use) and reads where the phone is now. */
export async function findMe(): Promise<LocationAnswer> {
  if (!Location) return "unavailable";
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return "denied";
    const spot = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: spot.coords.latitude, longitude: spot.coords.longitude };
  } catch {
    return "unavailable";
  }
}
