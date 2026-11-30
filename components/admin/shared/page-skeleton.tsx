import { cn } from "@/lib/admin/utils";

function Block({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-zinc-100", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Block className="h-5 w-72 rounded-md" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Block key={i} className="h-[150px]" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[4fr_6fr]">
        <Block className="h-[360px]" />
        <Block className="h-[360px]" />
      </div>
    </div>
  );
}
