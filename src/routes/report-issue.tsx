import { createFileRoute } from "@tanstack/react-router";
import ReportIssue from "@/pages/ReportIssue";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const Route = createFileRoute("/report-issue")({
  component: () => <MaintenanceGate><ReportIssue /></MaintenanceGate>,
});
