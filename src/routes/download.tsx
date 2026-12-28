import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Download from "@/pages/Download";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/download")({
  component: () => <MaintenanceGate><Download /><PageControls /></MaintenanceGate>,
});
