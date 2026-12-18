/** Largest logo file accepted anywhere in the app. */
export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const MAX_FILE_BYTES = MAX_LOGO_BYTES;
const MAX_WIDTH = 400;
const MAX_HEIGHT = 160;

/**
 * Shrinks a picked image to logo size and returns it as a PNG data URL, so
 * transparency survives and the invoice stays small enough to save.
 */
export async function readLogoFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Choose a PNG, JPG or WebP image.");
  if (file.size > MAX_FILE_BYTES) throw new Error("The logo must be smaller than 5 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read that picture.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}
