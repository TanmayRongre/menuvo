export async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process the selected photo.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let quality = 0.84;
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    while (blob && blob.size > 2 * 1024 * 1024 && quality > 0.48) {
      quality -= 0.1;
      blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    }
    if (!blob) throw new Error("The selected photo could not be processed.");
    if (blob.size > 4 * 1024 * 1024) throw new Error("This photo is still too large after compression. Choose a smaller image.");
    return blob;
  } finally {
    bitmap.close();
  }
}
