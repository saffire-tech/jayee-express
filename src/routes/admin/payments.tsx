import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import PaymentsReconciliation from "@/pages/admin/PaymentsReconciliation";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin/payments")({
  component: () => <MaintenanceGate><AdminRoute><PaymentsReconciliation /></AdminRoute><PageControls /></MaintenanceGate>,
});
