import { MAX_PHOTO_MB, PHOTO_MAX_SIDE } from "../config.js";

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("not-an-image"));
    };
    img.src = url;
  });
}

// Makes the photo smaller before upload (longest side 1920 px, JPEG). Faster on mobile data.
// Browsers apply the EXIF rotation when they draw the image. The server removes EXIF anyway.
export async function compressPhoto(file, { maxSide = PHOTO_MAX_SIDE, quality = 0.85 } = {}) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("not-an-image");
  }
  let loaded;
  try {
    loaded = await loadImage(file);
  } catch {
    // The browser cannot read it (for example HEIC on some desktops). Let the server decide.
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) throw new Error("too-large");
    return file;
  }
  const { img, url } = loaded;
  try {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) return file;
    const smaller =
      blob.size < file.size || !["image/jpeg", "image/png"].includes(file.type) ? blob : null;
    const result = smaller
      ? new File([smaller], `${(file.name || "photo").replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" })
      : file;
    if (result.size > MAX_PHOTO_MB * 1024 * 1024) throw new Error("too-large");
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
