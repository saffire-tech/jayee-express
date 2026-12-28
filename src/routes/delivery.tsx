import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import DeliveryDashboard from "@/pages/DeliveryDashboard";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/delivery")({
  component: () => <MaintenanceGate><DeliveryDashboard /><PageControls /></MaintenanceGate>,
});
