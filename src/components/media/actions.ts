"use server";

import { adminUpload, errorMessage } from "@/lib/server/api";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_BYTES = 8 * 1024 * 1024;

/** Uploads one image for a cover or community picture; returns the path to store. */
export async function uploadImage(form: FormData): Promise<{ url?: string; error?: string }> {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose an image first." };
  if (file.type && !TYPES.includes(file.type)) return { error: "Use a JPEG, PNG, WebP or HEIC image." };
  if (file.size > MAX_BYTES) return { error: "That image is over 8 MB. Use a smaller one." };
  try {
    return { url: await adminUpload(file) };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
