import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/")({
  component: () => <MaintenanceGate><AdminRoute><AdminDashboard /></AdminRoute><PageControls /></MaintenanceGate>,
});
