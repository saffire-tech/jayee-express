import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import HelpManagement from "@/pages/admin/HelpManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/help")({
  component: () => <MaintenanceGate><AdminRoute><HelpManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
