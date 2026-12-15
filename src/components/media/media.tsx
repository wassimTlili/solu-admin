"use client";

import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { uploadImage } from "./actions";

const MediaOrigin = createContext("");

/** Gives client components the API origin, so `/uploads/…` paths can be shown. */
export function MediaOriginProvider({ origin, children }: { origin: string; children: ReactNode }) {
  return <MediaOrigin.Provider value={origin}>{children}</MediaOrigin.Provider>;
}

/** Uploaded images are stored as `/uploads/<file>`, like in the app; links are kept as they are. */
export function useMediaUrl() {
  const origin = useContext(MediaOrigin);
  return (value: string | null | undefined) => (!value ? null : value.startsWith("/") ? `${origin}${value}` : value);
}

/** A stored image reference: an https link or an uploaded `/uploads/…` path. */
export const isImageReference = (value: string) => !value || /^(https?:\/\/\S+|\/uploads\/[\w.-]+)$/.test(value);

/**
 * An image picker: upload a file (stored by the API, the same way members' photos are) or paste
 * a link. Shows a preview with the given shape.
 */
export function ImageField({
  value,
  onChange,
  aspect = "aspect-[16/9] max-w-xs",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  aspect?: string;
  className?: string;
}) {
  const media = useMediaUrl();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, startUpload] = useTransition();
  const [broken, setBroken] = useState(false);
  const src = media(value);

  const upload = (file: File) =>
    startUpload(async () => {
      const form = new FormData();
      form.append("file", file);
      const result = await uploadImage(form);
      if (result.error || !result.url) toast.error(result.error ?? "The upload failed.");
      else {
        setBroken(false);
        onChange(result.url);
      }
    });

  return (
    <div className={cn("grid gap-2", className)}>
      <div
        className={cn(
          "relative grid w-full place-items-center overflow-hidden rounded-xl border border-dashed border-black/10 bg-gradient-to-br from-[#904EB4]/15 to-[#FC7B00]/15",
          aspect,
        )}
      >
        {src && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="absolute inset-0 size-full object-cover" onError={() => setBroken(true)} />
        ) : (
          <span className="text-xs text-muted-foreground">{broken ? "This image doesn't load" : "No image"}</span>
        )}
        {uploading ? (
          <span className="absolute inset-0 grid place-items-center bg-white/60">
            <Loader2 className="size-5 animate-spin" />
          </span>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={uploading} onClick={() => input.current?.click()}>
          <ImagePlus /> {value ? "Replace" : "Upload"}
        </Button>
        <Input
          value={value}
          onChange={(event) => {
            setBroken(false);
            onChange(event.target.value.trim());
          }}
          placeholder="or paste an https:// link"
          className="h-8 bg-white/60"
          aria-invalid={!isImageReference(value)}
        />
        {value ? (
          <Button type="button" variant="ghost" size="icon" aria-label="Remove image" onClick={() => onChange("")}>
            <X />
          </Button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) upload(file);
        }}
      />
    </div>
  );
}
