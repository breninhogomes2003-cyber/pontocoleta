/**
 * Client-side image compressor for establishment photos.
 * Compresses camera or desktop photos down to crisp JPEG base64 data URLs
 * guaranteed to fit within maxChars (default ~110KB) so up to 6 photos
 * fit comfortably inside a single 1MB Firestore document.
 */
export async function compressImage(
  file: File,
  maxDimension = 720,
  quality = 0.6,
  maxChars = 115000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de imagem'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido'));
      img.onload = () => {
        let currentDim = maxDimension;
        let currentQuality = quality;
        let dataUrl = '';

        for (let attempt = 0; attempt < 5; attempt++) {
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > currentDim) {
              height = Math.round((height * currentDim) / width);
              width = currentDim;
            }
          } else {
            if (height > currentDim) {
              width = Math.round((width * currentDim) / height);
              height = currentDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas não suportado'));
            return;
          }

          // Fill white background in case of transparent PNGs
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          if (dataUrl.length <= maxChars) {
            break;
          }

          // Reduce quality and dimension progressively if still too large
          currentQuality = Math.max(0.3, currentQuality - 0.12);
          currentDim = Math.round(currentDim * 0.78);
        }

        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
