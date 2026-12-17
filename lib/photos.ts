import { Platform } from "react-native";

/** Biggest side of a saved photo, and the most a photo may weigh as text (Firestore docs cap at 1 MB). */
const MAX_SIDE = 1280;
const MAX_CHARS = 700_000;

export const canPickPhotos = Platform.OS === "web" && typeof document !== "undefined";

function shrink(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      // Lower the quality until the photo fits.
      for (const quality of [0.78, 0.65, 0.5, 0.38]) {
        const data = canvas.toDataURL("image/jpeg", quality);
        if (data.length <= MAX_CHARS) return resolve(data);
      }
      resolve(null);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

/** Opens the photo picker (gallery or camera on phones) and returns small JPEGs as data URLs. */
export function pickPhotos(limit: number): Promise<string[]> {
  if (!canPickPhotos || limit <= 0) return Promise.resolve([]);
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files ?? []).slice(0, limit);
      const photos = await Promise.all(files.map(shrink));
      resolve(photos.filter((photo): photo is string => !!photo));
    };
    input.click();
  });
}
