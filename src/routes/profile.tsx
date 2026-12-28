import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Profile from "@/pages/Profile";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/profile")({
  component: () => <MaintenanceGate><Profile /><PageControls /></MaintenanceGate>,
});
