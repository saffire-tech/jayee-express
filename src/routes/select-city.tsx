import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import SelectCity from "@/pages/SelectCity";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/select-city")({
  component: () => <MaintenanceGate><SelectCity /><PageControls /></MaintenanceGate>,
});
