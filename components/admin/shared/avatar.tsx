import { cn, initials } from "@/lib/admin/utils";

const SIZES = { xs: "size-5 text-[9px]", sm: "size-6 text-[10px]", md: "size-8 text-xs", lg: "size-10 text-sm" } as const;

/** Muted, earthy tones that sit with the FernGrid palette. */
const TONES = ["bg-[#4a6438]", "bg-[#6b7f3a]", "bg-[#3f6f6a]", "bg-[#8a6d3b]", "bg-[#5b5f97]", "bg-[#9a4f3f]", "bg-[#2f5d7c]", "bg-[#7a5a8c]"];

/** Stable colour for a name, so the same person keeps the same avatar. */
export function toneFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return TONES[Math.abs(h) % TONES.length];
}

export function Avatar({ name, color, size = "sm", className }: { name: string; color?: string; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white", color ?? toneFor(name), SIZES[size], className)} title={name}>
      {initials(name)}
    </span>
  );
}
