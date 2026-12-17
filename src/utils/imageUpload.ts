export interface PreparedSymptomImage {
  base64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  previewDataUrl: string;
}

function stripDataUrlPrefix(dataUrl: string): { base64: string; mime: string } {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    return { base64: dataUrl.trim(), mime: 'image/jpeg' };
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1).trim();
  const mimeMatch = /^data:([^;]+);base64/i.exec(header);
  return {
    base64,
    mime: mimeMatch?.[1]?.toLowerCase() || 'image/jpeg',
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length > 0) {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas foto yang dipilih.'));
      }
    };
    reader.onerror = () => reject(new Error('Berkas foto tidak dapat dibaca oleh browser.'));
    reader.readAsDataURL(file);
  });
}

function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format foto tidak didukung oleh browser untuk pratinjau langsung.'));
    img.src = src;
  });
}

/**
 * Compresses & normalizes symptom photos to <=1280px JPEG so mobile camera shots
 * never exceed Vercel's 4.5MB serverless payload limit or trigger MIME/pattern errors.
 */
export async function prepareSymptomImageForUpload(file: File): Promise<PreparedSymptomImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);
    const maxEdge = 1280;
    const srcW = Math.max(1, img.naturalWidth || img.width || 800);
    const srcH = Math.max(1, img.naturalHeight || img.height || 600);
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Kanvas gambar tidak tersedia.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Export normalized JPEG; retry at lower quality if still > 2.8MB base64 (~2MB binary)
    let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    if (dataUrl.length > 2_800_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }
    const { base64 } = stripDataUrlPrefix(dataUrl);
    return {
      base64,
      mimeType: 'image/jpeg',
      previewDataUrl: dataUrl,
    };
  } catch {
    // Fallback to raw DataURL if standard JPEG/PNG/WebP and under 3.8MB base64
    const rawDataUrl = await readFileAsDataUrl(file);
    const { base64, mime } = stripDataUrlPrefix(rawDataUrl);
    const normalizedMime: PreparedSymptomImage['mimeType'] =
      mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
    if (base64.length > 3_800_000) {
      throw new Error('Ukuran foto terlalu besar (>3 MB). Ambil foto dengan resolusi sedang atau crop bagian gejala daun/buah.');
    }
    return {
      base64,
      mimeType: normalizedMime,
      previewDataUrl: rawDataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
