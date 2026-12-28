import { createFileRoute } from "@tanstack/react-router";
import Stores from "@/pages/Stores";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/stores")({
  component: () => <MaintenanceGate><Stores /></MaintenanceGate>,
});
