import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Help from "@/pages/Help";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/help")({
  component: () => <MaintenanceGate><Help /><PageControls /></MaintenanceGate>,
});
