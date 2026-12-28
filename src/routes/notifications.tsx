import { createFileRoute } from "@tanstack/react-router";
import NotificationCenter from "@/pages/NotificationCenter";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/notifications")({
  component: () => <MaintenanceGate><NotificationCenter /></MaintenanceGate>,
});
