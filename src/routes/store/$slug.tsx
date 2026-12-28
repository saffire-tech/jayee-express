import { createFileRoute } from "@tanstack/react-router";
import StorePage from "@/pages/StorePage";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/store/$slug")({
  component: () => <MaintenanceGate><StorePage /></MaintenanceGate>,
});
