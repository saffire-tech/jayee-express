import { createFileRoute } from "@tanstack/react-router";
import ProductDetail from "@/pages/ProductDetailWithReviews";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/product/$id")({
  component: () => <MaintenanceGate><ProductDetail /></MaintenanceGate>,
});
