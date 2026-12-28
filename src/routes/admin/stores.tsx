import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import StoresManagement from "@/pages/admin/StoresManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/stores")({
  component: () => <MaintenanceGate><AdminRoute><StoresManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
