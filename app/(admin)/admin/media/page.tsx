import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { MediaLibraryView } from "@/components/admin/media/media-library";
import { listMedia } from "@/lib/admin/media-actions";
import { requireAdmin } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "Media Library" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Library />
    </Suspense>
  );
}

async function Library() {
  await requireAdmin();
  const res = await listMedia();
  if (!res.ok) throw new Error(res.error);
  return <MediaLibraryView initial={res.data ?? []} />;
}
