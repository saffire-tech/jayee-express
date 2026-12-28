import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import OAuthConsent from "@/pages/OAuthConsent";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  component: () => <MaintenanceGate><OAuthConsent /><PageControls /></MaintenanceGate>,
});
