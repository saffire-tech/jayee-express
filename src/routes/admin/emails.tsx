import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import EmailLogs from "@/pages/admin/EmailLogs";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/emails")({
  component: () => <MaintenanceGate><AdminRoute><EmailLogs /></AdminRoute><PageControls /></MaintenanceGate>,
});
