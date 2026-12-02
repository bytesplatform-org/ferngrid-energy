"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { listMedia } from "@/lib/admin/media-actions";
import type { MediaItem } from "@/lib/media/rules";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { UploadForm } from "./upload-form";

/** Choose an image from the media library (or upload a new one). */
export function MediaPicker({ open, onOpenChange, onPick, title = "Choose an image" }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (m: MediaItem) => void; title?: string }) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open || items) return;
    let live = true;
    listMedia().then((res) => {
      if (!live) return;
      if (res.ok) setItems(res.data ?? []);
      else setError(res.error);
    });
    return () => {
      live = false;
    };
  }, [open, items]);

  const term = q.trim().toLowerCase();
  const shown = (items ?? []).filter((m) => !term || m.alt.toLowerCase().includes(term) || m.path.includes(term));

  const pick = (m: MediaItem) => {
    onPick(m);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Pick from the media library, or upload a new image.</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-border p-4">
          <UploadForm onUploaded={pick} />
        </div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by alt text or file name…" aria-label="Search images" />
        {error ? (
          <p className="text-[13px] text-red-600">{error}</p>
        ) : !items ? (
          <div className="flex justify-center py-10 text-muted-foreground">
            <Loader2 className="animate-spin" />
          </div>
        ) : shown.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-muted-foreground">{items.length ? "No images match." : "The library is empty: upload the first image above."}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shown.map((m) => (
              <button key={m.id} type="button" onClick={() => pick(m)} className="overflow-hidden rounded-lg border border-border text-left hover:ring-2 hover:ring-ring/40">
                <div className="relative aspect-[4/3] bg-zinc-100">
                  <Image src={m.url} alt={m.alt} fill sizes="180px" className="object-cover" />
                </div>
                <p className="truncate px-2 py-1.5 text-[12px]">{m.alt}</p>
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
