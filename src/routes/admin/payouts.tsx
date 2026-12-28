import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import PayoutsManagement from "@/pages/admin/PayoutsManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/payouts")({
  component: () => <MaintenanceGate><AdminRoute><PayoutsManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
