import PageControls from "@/components/layout/PageControls";
import { createFileRoute } from "@tanstack/react-router";
import ProductDetail from "@/pages/ProductDetailWithReviews";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/products/$id")({
  component: () => <MaintenanceGate><ProductDetail /><PageControls /></MaintenanceGate>,
});
