import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Unsubscribe from "@/pages/Unsubscribe";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/unsubscribe")({
  component: () => <MaintenanceGate><Unsubscribe /><PageControls /></MaintenanceGate>,
});
