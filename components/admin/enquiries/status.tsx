import type { EnquiryStatus } from "@/lib/admin/enquiries";
import { Badge } from "@/components/admin/ui/badge";

export const STATUS_LABEL: Record<EnquiryStatus, string> = { new: "New", read: "Read", replied: "Replied" };
const VARIANT = { new: "warning", read: "secondary", replied: "success" } as const;

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return (
    <Badge variant={VARIANT[status]} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
