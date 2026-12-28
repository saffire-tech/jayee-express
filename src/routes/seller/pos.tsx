import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import SellerPOS from "@/pages/SellerPOS";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/seller/pos")({
  component: () => <MaintenanceGate><SellerPOS /><PageControls /></MaintenanceGate>,
});
