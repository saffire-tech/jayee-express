import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import MyBookings from "@/pages/MyBookings";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/bookings")({
  component: () => <MaintenanceGate><MyBookings /><PageControls /></MaintenanceGate>,
});
