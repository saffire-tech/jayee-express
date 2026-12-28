import { createFileRoute } from "@tanstack/react-router";
import Messages from "@/pages/Messages";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/messages")({
  component: () => <MaintenanceGate><Messages /></MaintenanceGate>,
});
