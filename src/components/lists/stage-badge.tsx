import { Badge } from "@/components/ui/badge";
import { stageTone } from "@/lib/mock-data";
export const StageBadge = ({ stage }: { stage: string }) => <Badge tone={stageTone[stage] ?? "gray"}>{stage}</Badge>;
