import { createFileRoute } from "@tanstack/react-router";
import Profile from "@/pages/Profile";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/profile")({
  component: () => <MaintenanceGate><Profile /></MaintenanceGate>,
});
