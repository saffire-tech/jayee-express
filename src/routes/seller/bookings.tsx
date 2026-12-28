import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import SellerBookings from "@/pages/SellerBookings";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/seller/bookings")({
  component: () => <MaintenanceGate><SellerBookings /><PageControls /></MaintenanceGate>,
});
