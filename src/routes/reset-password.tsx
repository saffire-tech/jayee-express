import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import ResetPassword from "@/pages/ResetPassword";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/reset-password")({
  component: () => <MaintenanceGate><ResetPassword /><PageControls /></MaintenanceGate>,
});
