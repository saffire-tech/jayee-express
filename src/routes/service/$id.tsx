import { createFileRoute } from "@tanstack/react-router";
import ServiceRedirect from "@/pages/ServiceRedirect";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/service/$id")({
  component: () => <MaintenanceGate><ServiceRedirect /></MaintenanceGate>,
});
