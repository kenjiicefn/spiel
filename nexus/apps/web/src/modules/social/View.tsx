import { Construction } from "lucide-react";
import { EmptyState } from "../../components/ui";

// Platzhalter – wird vom Modul-Agenten ersetzt.
export default function View(_: { guild: any }) {
  return <div className="flex-1 flex items-center justify-center"><EmptyState icon={<Construction size={26} />} title="Wird gerade gebaut" text="Dieses Modul kommt in Kürze." /></div>;
}
