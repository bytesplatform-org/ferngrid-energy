"use client";
import { browserClient } from "@/lib/supabase/browser";
import { MEDIA_BUCKET } from "@/lib/supabase/env";
import { finishUpload, prepareUpload } from "@/lib/admin/media-actions";
import { uploadProblem, type MediaItem } from "@/lib/media/rules";

/** Natural pixel size of an image file (0×0 if the browser can't decode it). */
async function imageSize(file: File): Promise<{ width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: 0, height: 0 };
  }
}

/**
 * Uploads one image to the media library: checks it, asks the server for a
 * name and a one-time upload URL, sends the file straight to storage, then has
 * the server record it. Throws with a readable message on failure.
 */
export async function uploadImage(file: File, alt: string): Promise<MediaItem> {
  const problem = uploadProblem(file);
  if (problem) throw new Error(problem);
  if (!alt.trim()) throw new Error("Describe the image: alt text is required.");

  const { width, height } = await imageSize(file);
  if (!width || !height) throw new Error("This file couldn't be read as an image.");

  const prepared = await prepareUpload({ name: file.name, type: file.type, size: file.size });
  if (!prepared.ok || !prepared.data) throw new Error(prepared.ok ? "Couldn't start the upload." : prepared.error);

  const { error } = await browserClient().storage.from(MEDIA_BUCKET).uploadToSignedUrl(prepared.data.path, prepared.data.token, file, {
    contentType: file.type,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  const done = await finishUpload({ path: prepared.data.path, alt, width, height });
  if (!done.ok || !done.data) throw new Error(done.ok ? "Couldn't save the image." : done.error);
  return done.data;
}
