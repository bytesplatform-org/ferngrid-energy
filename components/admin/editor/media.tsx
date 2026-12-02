"use client";
import { useState } from "react";
import { ImageIcon, Lock, RotateCcw, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import type { MediaItem, MediaKey } from "@/lib/admin/site-content";
import { withSize } from "@/lib/articles/images";
import { MediaPicker } from "@/components/admin/media/media-picker";
import { cn } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { LockChip } from "@/components/admin/shell/plan";
import { useEditor } from "./editor";
import { TextField } from "./fields";

export function MediaCard({ mediaKey }: { mediaKey: MediaKey }) {
  const { get, update, isEdited, isLocked, imagesLeft } = useEditor();
  const item = get(["media", mediaKey]) as MediaItem;
  const locked = isLocked(["media", mediaKey]);
  // Out of image changes for the week (this card's own pending change doesn't block it).
  const noneLeft = imagesLeft <= 0 && !item.replacement;
  const [picking, setPicking] = useState(false);
  const src = item.replacement ?? item.src;
  const Icon = item.kind === "video" ? Video : ImageIcon;
  const fileName = item.replacement ? decodeURIComponent(item.replacement.split("#")[0].split("/").pop() ?? "") : "";

  function revert() {
    update(["media", mediaKey, "replacement"], undefined);
  }

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", isEdited(["media", mediaKey]) && "border-amber-300/80")}>
      <div className="relative aspect-[16/9] bg-zinc-100">
        {item.kind === "video" ? (
          <video key={src} src={src} className="size-full object-cover" muted loop playsInline autoPlay preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of a library or bundled image
          <img src={src} alt={item.alt} className={cn("size-full", mediaKey.startsWith("logo") ? "object-contain p-6" : "object-cover")} />
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
          <Icon className="size-3" /> {item.kind === "video" ? "Video" : "Image"}
        </span>
        {item.replacement && (
          <Badge variant="warning" className="absolute right-3 top-3 max-w-[60%] truncate">
            New: {fileName}
          </Badge>
        )}
        {locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-zinc-950/55 text-white backdrop-blur-[1px]">
            <Lock className="size-5" />
            <span className="text-[13px] font-medium">Locked on your plan</span>
            <span className="text-[11px] text-white/75">Banners and hero videos come with Platinum</span>
          </div>
        )}
      </div>
      <div className="space-y-4 p-4">
        <div>
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            {item.label}
            {locked && <LockChip />}
          </div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">{item.usage}</div>
          <div className="mt-1 truncate font-mono text-[11px] text-zinc-400">{item.src}</div>
        </div>
        {item.kind === "image" && <TextField label="Alt text" path={["media", mediaKey, "alt"]} placeholder="Describe the image for screen readers" />}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={locked || noneLeft || item.kind === "video"}
            title={item.kind === "video" ? "Videos are replaced by the developer" : noneLeft && !locked ? "No image changes left this week" : undefined}
            onClick={() => setPicking(true)}
          >
            <Upload /> Replace {item.kind}
          </Button>
          {item.replacement && (
            <Button variant="ghost" size="sm" onClick={revert}>
              <RotateCcw /> Use the original
            </Button>
          )}
        </div>
        {noneLeft && !locked && (
          <p className="text-[12px] text-amber-700">No image changes left this week. They reset on Monday, or upgrade to Platinum for unlimited changes.</p>
        )}
        {item.kind === "video" && <p className="text-[12px] text-muted-foreground">Video files are large: send a new one to the developer to replace it.</p>}
        {item.kind === "image" && (
          <MediaPicker
            open={picking}
            onOpenChange={setPicking}
            title={`Replace: ${item.label}`}
            onPick={(m) => {
              update(["media", mediaKey, "replacement"], m.width && m.height ? withSize(m.url, m.width, m.height) : m.url);
              toast("Image selected", { description: "Save the page to put it on the website." });
            }}
          />
        )}
      </div>
    </div>
  );
}

export function MediaGrid({ keys }: { keys: readonly MediaKey[] }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
      {keys.map((k) => (
        <MediaCard key={k} mediaKey={k} />
      ))}
    </div>
  );
}
