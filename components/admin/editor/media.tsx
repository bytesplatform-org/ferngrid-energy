"use client";
import { useRef, useState } from "react";
import { ImageIcon, RotateCcw, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import type { MediaItem, MediaKey } from "@/lib/admin/site-content";
import { cn } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { useEditor } from "./editor";
import { TextField } from "./fields";

/** Previews of files picked this session (blob URLs), so they survive tab switches. */
const previews = new Map<MediaKey, string>();

const ACCEPT = { image: "image/png,image/jpeg,image/webp,image/avif", video: "video/mp4,video/webm" } as const;

export function MediaCard({ mediaKey }: { mediaKey: MediaKey }) {
  const { get, update, isEdited } = useEditor();
  const item = get(["media", mediaKey]) as MediaItem;
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(() => (item.replacement ? previews.get(mediaKey) : undefined));
  const src = preview ?? item.src;
  const Icon = item.kind === "video" ? Video : ImageIcon;

  function choose(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    previews.set(mediaKey, url);
    setPreview(url);
    update(["media", mediaKey, "replacement"], file.name);
    toast(`${file.name} selected`, { description: "Previewing it here. In the demo the file isn't uploaded anywhere." });
  }

  function revert() {
    previews.delete(mediaKey);
    setPreview(undefined);
    update(["media", mediaKey, "replacement"], undefined);
  }

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", isEdited(["media", mediaKey]) && "border-amber-300/80")}>
      <div className="relative aspect-[16/9] bg-zinc-100">
        {item.kind === "video" ? (
          <video key={src} src={src} className="size-full object-cover" muted loop playsInline autoPlay preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- previews include local blob: URLs
          <img src={src} alt={item.alt} className={cn("size-full", mediaKey.startsWith("logo") ? "object-contain p-6" : "object-cover")} />
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
          <Icon className="size-3" /> {item.kind === "video" ? "Video" : "Image"}
        </span>
        {item.replacement && (
          <Badge variant="warning" className="absolute right-3 top-3 max-w-[60%] truncate">
            New: {item.replacement}
          </Badge>
        )}
      </div>
      <div className="space-y-4 p-4">
        <div>
          <div className="text-[14px] font-semibold">{item.label}</div>
          <div className="mt-0.5 text-[12px] text-muted-foreground">{item.usage}</div>
          <div className="mt-1 truncate font-mono text-[11px] text-zinc-400">{item.src}</div>
        </div>
        {item.kind === "image" && <TextField label="Alt text" path={["media", mediaKey, "alt"]} placeholder="Describe the image for screen readers" />}
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept={ACCEPT[item.kind]} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            <Upload /> Replace {item.kind}
          </Button>
          {item.replacement && (
            <Button variant="ghost" size="sm" onClick={revert}>
              <RotateCcw /> Keep current
            </Button>
          )}
        </div>
        {item.replacement && !preview && (
          <p className="text-[12px] text-muted-foreground">Replacement chosen earlier ({item.replacement}); its preview isn&apos;t kept after a reload in the demo.</p>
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
