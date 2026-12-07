import { api } from "./api";

const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** One place for picture uploads: checks type and size before sending (friendly Arabic message), shrinks big JPEG/HEIC photos, then posts the file. */
export function checkImage(file: File, maxMb = 6): string {
  if (file.type && !OK_TYPES.includes(file.type)) return "الصورة لازم تكون JPG أو PNG أو WebP.";
  if (file.size > maxMb * 1024 * 1024) return `الصورة أكبر من ${maxMb} ميجا. صغّرها وجرّب تاني.`;
  return "";
}

/** Downscale and re-encode photos (JPEG/HEIC only; PNG and WebP are sent untouched so transparency survives) before uploading: iPhone shots arrive huge (and sometimes HEIC), and the public site shows them as JPEG anyway. Falls back to the original file when the browser can't decode it. */
export async function prepareImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  // PNG/WebP can carry transparency (a cut-out photo): JPEG has none and would turn it into a black or checkered box. Never convert those.
  if (file.type === "image/png" || file.type === "image/webp") return file;
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.width * scale));
    cv.height = Math.max(1, Math.round(img.height * scale));
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    img.close();
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.85));
    if (blob && blob.size < file.size) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { /* undecodable here: send it as is */ }
  return file;
}


/** POST a picture as multipart. Throws Error(message) for a bad file so callers can show it with errorText. */
export async function postImage<T = unknown>(url: string, field: string, file: File, opts: { maxMb?: number; headers?: Record<string, string>; extra?: Record<string, string> } = {}) {
  const bad = checkImage(file, opts.maxMb ?? 6);
  if (bad) throw new Error(bad);
  const fd = new FormData();
  fd.append(field, await prepareImage(file));
  Object.entries(opts.extra || {}).forEach(([k, v]) => fd.append(k, v));
  return api.post<T>(url, fd, opts.headers ? { headers: opts.headers } : undefined);
}
