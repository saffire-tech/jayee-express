import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Cart from "@/pages/Cart";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/cart")({
  component: () => <MaintenanceGate><Cart /><PageControls /></MaintenanceGate>,
});
