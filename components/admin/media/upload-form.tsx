"use client";
import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, Upload } from "lucide-react";
import { MEDIA_ACCEPT, MEDIA_ALT_MAX, formatBytes, uploadProblem, type MediaItem } from "@/lib/media/rules";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Field } from "@/components/admin/content/form";
import { uploadImage } from "./upload";

/** Pick an image, describe it, upload. Alt text is required before the upload starts. */
export function UploadForm({ onUploaded }: { onUploaded: (item: MediaItem) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = (f: File | null) => {
    setError(null);
    if (preview) URL.revokeObjectURL(preview);
    if (!f) {
      setFile(null);
      setPreview(null);
      return;
    }
    const problem = uploadProblem(f);
    if (problem) {
      setError(problem);
      setFile(null);
      setPreview(null);
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const reset = () => {
    choose(null);
    setAlt("");
    if (input.current) input.current.value = "";
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const item = await uploadImage(file, alt);
      reset();
      onUploaded(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[160px_1fr]">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files[0] ?? null);
        }}
        className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-zinc-50 text-muted-foreground transition-colors hover:bg-zinc-100"
        aria-label="Choose an image"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview (blob: URL)
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-[12px]">
            <ImagePlus className="size-5" />
            Choose or drop
          </span>
        )}
      </button>
      <input ref={input} type="file" accept={MEDIA_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => choose(e.target.files?.[0] ?? null)} />
      <div className="space-y-3">
        <Field
          label="Alt text"
          htmlFor={`${id}-alt`}
          hint={file ? `${file.name} · ${formatBytes(file.size)}` : "JPG, PNG, WebP or AVIF, up to 5 MB."}
          error={error ?? undefined}
        >
          <Input
            id={`${id}-alt`}
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            maxLength={MEDIA_ALT_MAX}
            placeholder="What the image shows, e.g. “Wind turbines on a ridge at dusk”"
          />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" disabled={!file || !alt.trim() || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? "Uploading…" : "Upload"}
          </Button>
          {file && !busy && (
            <Button type="button" variant="ghost" onClick={reset}>
              Clear
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
