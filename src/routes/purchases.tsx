import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import PurchaseHistory from "@/pages/PurchaseHistory";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/purchases")({
  component: () => <MaintenanceGate><PurchaseHistory /><PageControls /></MaintenanceGate>,
});
