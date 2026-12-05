import { CalendarDays } from "lucide-react";
import { formatMenuDate } from "@/lib/menuDays";

const MenuDateLabel = ({ date }: { date: string }) => (
  <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
    <CalendarDays className="h-3 w-3" /> For {formatMenuDate(date)}
  </p>
);
export default MenuDateLabel;
