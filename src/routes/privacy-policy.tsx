import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/privacy-policy")({
  component: () => <MaintenanceGate><PrivacyPolicy /><PageControls /></MaintenanceGate>,
});
