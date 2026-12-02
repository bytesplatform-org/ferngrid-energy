import { STATUS_LABEL, type EnquiryStatus } from "@/lib/enquiries/types";
import { Badge } from "@/components/admin/ui/badge";

export { STATUS_LABEL };
const VARIANT = { new: "warning", contacted: "secondary", closed: "success" } as const;

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return (
    <Badge variant={VARIANT[status]} dot>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
