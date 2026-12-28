import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Index from "@/pages/Index";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/")({
  component: () => <MaintenanceGate><Index /><PageControls /></MaintenanceGate>,
});
