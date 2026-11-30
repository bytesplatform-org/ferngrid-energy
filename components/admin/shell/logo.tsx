import Image from "next/image";
import logoMark from "@/public/images/logo-mark.png";
import { cn } from "@/lib/admin/utils";
import { BRAND } from "./nav";

export function LogoBadge({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-brand", className)}>
      <Image src={logoMark} alt="" className="size-[72%]" priority />
    </span>
  );
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoBadge />
      <div className="leading-tight">
        <div className={cn("text-[19px] font-bold tracking-tight", dark && "text-white")}>{BRAND.name}</div>
        <div className={cn("text-[11px]", dark ? "text-sidebar-muted" : "text-muted-foreground")}>{BRAND.subtitle}</div>
      </div>
    </div>
  );
}
