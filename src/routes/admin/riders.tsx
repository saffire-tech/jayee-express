import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import RiderApplications from "@/pages/admin/RiderApplications";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/riders")({
  component: () => <MaintenanceGate><AdminRoute><RiderApplications /></AdminRoute><PageControls /></MaintenanceGate>,
});
