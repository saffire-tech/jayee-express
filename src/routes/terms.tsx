import { createFileRoute } from "@tanstack/react-router";
import Terms from "@/pages/Terms";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/terms")({
  component: () => <MaintenanceGate><Terms /></MaintenanceGate>,
});
