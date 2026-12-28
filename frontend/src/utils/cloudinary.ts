const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? "").trim();
const UPLOAD_PRESET = (
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? ""
).trim();

export class CloudinaryUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CloudinaryUploadError";
  }
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

interface ResizeOptions {
  maxDimension?: number;
  quality?: number;
}

function loadImageElement(file: File): Promise<{
  image: HTMLImageElement;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        image: img,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new CloudinaryUploadError("Could not read the selected image."));
    };
    img.src = objectUrl;
  });
}

/**
 * Downscale and compress an image File client-side via Canvas to keep
 * mobile uploads fast and within Cloudinary free-tier storage limits.
 */
export async function resizeImageFile(
  file: File,
  options: ResizeOptions = {},
): Promise<Blob> {
  const maxDimension = options.maxDimension ?? 1000;
  const quality = options.quality ?? 0.82;

  if (!file.type.startsWith("image/")) {
    throw new CloudinaryUploadError("Please select a valid image file.");
  }

  let width = 0;
  let height = 0;
  let drawSource: CanvasImageSource;
  let cleanup: () => void = () => {};

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      const loaded = await loadImageElement(file);
      width = loaded.image.naturalWidth;
      height = loaded.image.naturalHeight;
      drawSource = loaded.image;
      cleanup = loaded.cleanup;
    }
  } else {
    const loaded = await loadImageElement(file);
    width = loaded.image.naturalWidth;
    height = loaded.image.naturalHeight;
    drawSource = loaded.image;
    cleanup = loaded.cleanup;
  }

  try {
    if (width <= 0 || height <= 0) {
      throw new CloudinaryUploadError("Selected image has invalid dimensions.");
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new CloudinaryUploadError("Canvas is unavailable in this browser.");
    }

    // Fill white background before JPEG encoding so transparent PNGs don't turn black
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", quality);
    });

    if (!blob) {
      throw new CloudinaryUploadError("Failed to compress image.");
    }

    return blob;
  } finally {
    cleanup();
  }
}

/**
 * Resize a product image File and upload it to Cloudinary using an unsigned
 * upload preset, returning the HTTPS `secure_url`.
 */
export async function uploadProductImage(file: File): Promise<string> {
  if (!isCloudinaryConfigured()) {
    throw new CloudinaryUploadError(
      "Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.",
    );
  }

  const resizedBlob = await resizeImageFile(file);
  const formData = new FormData();
  const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
  formData.append("file", resizedBlob, `${baseName}.jpg`);
  formData.append("upload_preset", UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`;
  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let message = `Image upload failed (${response.status}).`;
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string };
      };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new CloudinaryUploadError(message);
  }

  const data = (await response.json()) as { secure_url?: string };
  if (!data.secure_url) {
    throw new CloudinaryUploadError("Upload succeeded but returned no URL.");
  }

  return data.secure_url;
}
