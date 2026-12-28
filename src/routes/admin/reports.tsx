import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import ReportsManagement from "@/pages/admin/ReportsManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/reports")({
  component: () => <MaintenanceGate><AdminRoute><ReportsManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
