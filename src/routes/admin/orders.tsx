import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import OrdersManagement from "@/pages/admin/OrdersManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/orders")({
  component: () => <MaintenanceGate><AdminRoute><OrdersManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
