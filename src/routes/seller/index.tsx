import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import SellerDashboard from "@/pages/SellerDashboard";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/seller/")({
  component: () => <MaintenanceGate><SellerDashboard /><PageControls /></MaintenanceGate>,
});
