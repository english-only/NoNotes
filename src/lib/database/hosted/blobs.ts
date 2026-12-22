/**
 * Hosted note-image blob adapter. It presents the same `BlobRow` shape as the
 * local Dexie store while keeping the bytes in private Supabase storage.
 */

import type { BlobRow } from "@/lib/database/manan/schema";
import {
  downloadHostedMedia,
  HostedUploadError,
  uploadHostedMedia,
  type HostedMediaDeps,
  type HostedMediaMimeType,
} from "@/lib/storage/browser";

export type HostedBlobInput = {
  blob: Blob;
  mime: string;
  width?: number | null;
  height?: number | null;
};

function assertImageMime(mime: string): asserts mime is HostedMediaMimeType {
  if (mime !== "image/png" && mime !== "image/jpeg") {
    throw new HostedUploadError(
      "invalid_input",
      "Only PNG and JPEG images can be stored in your account.",
    );
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function addHostedBlob(
  input: HostedBlobInput,
  now: () => number = Date.now,
  deps: HostedMediaDeps = {},
): Promise<BlobRow> {
  assertImageMime(input.mime);
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await input.blob.arrayBuffer());
  } catch {
    throw new HostedUploadError("invalid_input", "The image could not be read.");
  }
  if (bytes.byteLength === 0) {
    throw new HostedUploadError("invalid_input", "The image file is empty.");
  }
  const asset = await uploadHostedMedia(
    {
      bytes,
      mimeType: input.mime,
      fileName: input.mime === "image/png" ? "note-image.png" : "note-image.jpg",
      width:
        typeof input.width === "number" ? input.width : undefined,
      height:
        typeof input.height === "number" ? input.height : undefined,
    },
    deps,
  );
  return {
    id: asset.assetId,
    mime: asset.mimeType,
    byteSize: asset.sizeBytes,
    width: asset.width ?? input.width ?? null,
    height: asset.height ?? input.height ?? null,
    createdAt: now(),
    data: toArrayBuffer(bytes),
  };
}

export async function getHostedBlob(
  blobId: string,
  deps: HostedMediaDeps = {},
): Promise<BlobRow | null> {
  const download = await downloadHostedMedia(blobId, deps);
  if (!download) return null;
  return {
    id: blobId,
    mime: download.mimeType,
    byteSize: download.bytes.byteLength,
    width: download.width,
    height: download.height,
    createdAt: download.createdAt,
    data: toArrayBuffer(download.bytes),
  };
}

export { addHostedBlob as addBlob, getHostedBlob as getBlob };
