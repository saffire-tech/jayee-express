import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Auth from "@/pages/Auth";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/auth")({
  component: () => <MaintenanceGate><Auth /><PageControls /></MaintenanceGate>,
});
