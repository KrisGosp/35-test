// Turns any photo the browser can open into a small JPEG. This keeps uploads
// under the hosting limit and removes hidden details such as the GPS location.

const MAX_SIDE = 2000; // enough to read the text on an invoice
const THUMB_SIDE = 400;
const MAX_BYTES = 1.4 * 1024 * 1024; // a little under the limit in api/images

function draw(image: HTMLImageElement, maxSide: number) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.fillStyle = "#ffffff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be saved"))),
      "image/jpeg",
      quality,
    );
  });
}

export async function shrinkImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = draw(image, MAX_SIDE);
    let full = await toJpeg(canvas, 0.82);
    for (const quality of [0.65, 0.5, 0.35]) {
      if (full.size <= MAX_BYTES) break;
      full = await toJpeg(canvas, quality);
    }
    const thumb = await toJpeg(draw(image, THUMB_SIDE), 0.7);
    return { full, thumb };
  } finally {
    URL.revokeObjectURL(url);
  }
}
