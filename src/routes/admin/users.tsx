import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import UsersManagement from "@/pages/admin/UsersManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/users")({
  component: () => <MaintenanceGate><AdminRoute><UsersManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
