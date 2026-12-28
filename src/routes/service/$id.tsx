import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import ServiceRedirect from "@/pages/ServiceRedirect";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/service/$id")({
  component: () => <MaintenanceGate><ServiceRedirect /><PageControls /></MaintenanceGate>,
});
