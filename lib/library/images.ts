/**
 * Image intake for notes (SPEC [10.7]): resize to a maximum of 1600 px on the
 * long edge before storage, keep the alpha channel for PNG, and never store the
 * original multi-megabyte file.
 */

export const MAX_IMAGE_EDGE = 1600;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export type ResizedImage = {
  blob: Blob;
  width: number;
  height: number;
  mime: string;
};

export async function resizeImageFile(file: File): Promise<ResizedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("That file is not an image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("That image is larger than 12 MB. Choose a smaller file.");
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser could not prepare the image.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, mime, 0.9);
  });
  if (!blob) throw new Error("This browser could not prepare the image.");
  return { blob, width, height, mime };
}
