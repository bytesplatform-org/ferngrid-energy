"use client";
import { useState, useTransition } from "react";
import Image from "next/image";
import { Check, Copy, ImageOff, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteMedia, updateMediaAlt } from "@/lib/admin/media-actions";
import { withSize } from "@/lib/articles/images";
import { MEDIA_ALT_MAX, formatBytes, type MediaItem } from "@/lib/media/rules";
import { formatDate } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { PageHeader, SectionTitle } from "@/components/admin/shared/page-header";
import { Field } from "@/components/admin/content/form";
import { UploadForm } from "./upload-form";

/** Markdown for an image, with its size in the URL so articles can use next/image. */
export function imageMarkdown(m: MediaItem) {
  const url = m.width && m.height ? withSize(m.url, m.width, m.height) : m.url;
  return `![${m.alt.replace(/[[\]]/g, "")}](${url})`;
}

export function MediaLibraryView({ initial }: { initial: MediaItem[] }) {
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [toDelete, setToDelete] = useState<MediaItem | null>(null);
  const removeFromList = (id: string) => {
    setItems((list) => list.filter((x) => x.id !== id));
    setOpen((o) => (o?.id === id ? null : o));
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Media Library" description={`${items.length} ${items.length === 1 ? "image" : "images"} · used in articles, FAQ answers and page images. Files are renamed and served from the media bucket.`} className="mb-0" />

      <Card className="p-5">
        <SectionTitle>Upload an image</SectionTitle>
        <UploadForm
          onUploaded={(item) => {
            setItems((list) => [item, ...list]);
            toast.success("Image uploaded");
          }}
        />
      </Card>

      {items.length === 0 ? (
        <EmptyState icon={ImageOff} title="No images yet" description="Upload images here, then add them to articles as a cover or inside the text." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {items.map((m) => (
            <div key={m.id} className="group relative overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md">
              <button type="button" onClick={() => setOpen(m)} className="block w-full text-left">
                <div className="relative aspect-[4/3] bg-zinc-100">
                  <Image src={m.url} alt={m.alt} fill sizes="240px" className="object-cover" />
                </div>
                <div className="space-y-0.5 px-3 py-2 pr-10">
                  <p className="truncate text-[13px]">{m.alt}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {m.width && m.height ? `${m.width}×${m.height} · ` : ""}
                    {formatBytes(m.bytes)}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setToDelete(m)}
                aria-label={`Delete ${m.alt || "image"}`}
                title="Delete"
                className="absolute bottom-2 right-2 inline-flex size-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <MediaDialog
        key={open?.id ?? "none"}
        item={open}
        onClose={() => setOpen(null)}
        onSaved={(m) => setItems((list) => list.map((x) => (x.id === m.id ? m : x)))}
        onDeleted={removeFromList}
      />
      <DeleteDialog item={toDelete} onClose={() => setToDelete(null)} onDeleted={removeFromList} />
    </div>
  );
}

/** Confirms deleting an image from the grid. */
function DeleteDialog({ item, onClose, onDeleted }: { item: MediaItem | null; onClose: () => void; onDeleted: (id: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-md overflow-hidden">
        <DialogHeader>
          <DialogTitle>Delete this image?</DialogTitle>
          <DialogDescription>
            It&apos;s removed from the media library and storage for good. Images still used on the website (in an article, a FAQ answer or a page) can&apos;t be deleted.
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className="flex min-w-0 items-center gap-3 overflow-hidden rounded-lg border border-border p-2">
            <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-zinc-100">
              <Image src={item.url} alt="" fill sizes="56px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{item.alt || "Untitled image"}</p>
              <p className="truncate text-[11px] text-muted-foreground">{item.path}</p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending || !item}
            onClick={() =>
              start(async () => {
                if (!item) return;
                const res = await deleteMedia(item.id);
                if (!res.ok) return void toast.error("Not deleted", { description: res.error });
                toast.success("Image deleted");
                onDeleted(item.id);
                onClose();
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MediaDialog({
  item,
  onClose,
  onSaved,
  onDeleted,
}: {
  item: MediaItem | null;
  onClose: () => void;
  onSaved: (m: MediaItem) => void;
  onDeleted: (id: string) => void;
}) {
  const [alt, setAlt] = useState(item?.alt ?? "");
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState<"url" | "md" | null>(null);
  const [confirm, setConfirm] = useState(false);
  if (!item) return null;

  const copy = async (what: "url" | "md") => {
    await navigator.clipboard.writeText(what === "url" ? item.url : imageMarkdown(item));
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Image details</DialogTitle>
          <DialogDescription className="truncate">{item.path}</DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-zinc-100">
          <Image src={item.url} alt={item.alt} fill sizes="640px" className="object-contain" />
        </div>
        <p className="text-[12px] text-muted-foreground">
          {item.width && item.height ? `${item.width}×${item.height} px · ` : ""}
          {formatBytes(item.bytes)} · uploaded {formatDate(item.createdAt)}
        </p>
        <Field label="Alt text" htmlFor="media-alt" hint="Used when this image is inserted into an article. Changing it here doesn't change articles that already use it.">
          <div className="flex gap-2">
            <Input id="media-alt" value={alt} maxLength={MEDIA_ALT_MAX} onChange={(e) => setAlt(e.target.value)} />
            <Button
              variant="outline"
              disabled={pending || !alt.trim() || alt.trim() === item.alt}
              onClick={() =>
                start(async () => {
                  const res = await updateMediaAlt(item.id, alt);
                  if (!res.ok) return void toast.error("Not saved", { description: res.error });
                  onSaved({ ...item, alt: alt.trim() });
                  toast.success("Alt text saved");
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Save
            </Button>
          </div>
        </Field>
        <DialogFooter className="flex-wrap sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => copy("url")}>
              {copied === "url" ? <Check /> : <Copy />} Copy URL
            </Button>
            <Button variant="outline" size="sm" onClick={() => copy("md")}>
              {copied === "md" ? <Check /> : <Copy />} Copy Markdown
            </Button>
          </div>
          {confirm ? (
            <div className="flex items-center gap-2">
              <span className="text-[13px]">Delete for good?</span>
              <Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await deleteMedia(item.id);
                    if (!res.ok) {
                      setConfirm(false);
                      return void toast.error("Not deleted", { description: res.error });
                    }
                    toast.success("Image deleted");
                    onDeleted(item.id);
                  })
                }
              >
                <Trash2 /> Delete
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirm(true)}>
              <Trash2 /> Delete
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
