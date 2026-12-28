import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import ProductsManagement from "@/pages/admin/ProductsManagement";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/products")({
  component: () => <MaintenanceGate><AdminRoute><ProductsManagement /></AdminRoute><PageControls /></MaintenanceGate>,
});
