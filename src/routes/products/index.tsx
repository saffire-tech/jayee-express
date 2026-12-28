import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import Products from "@/pages/Products";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/products/")({
  component: () => <MaintenanceGate><Products /><PageControls /></MaintenanceGate>,
});
