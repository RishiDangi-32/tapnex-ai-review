/**
 * Center-crops and scales an image File using "cover" geometry into a JPEG Data URL
 * suitable for storing business profile avatars (400x400) and header banners (1000x320).
 */
export function cropImageFileToDataUrl(
  file: File,
  targetWidth: number,
  targetHeight: number,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') {
        reject(new Error('Unable to decode image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or unsupported image format.'));
      img.onload = () => {
        const srcW = img.naturalWidth || targetWidth;
        const srcH = img.naturalHeight || targetHeight;
        const targetRatio = targetWidth / targetHeight;
        const srcRatio = srcW / srcH;

        let cropW = srcW;
        let cropH = srcH;
        let sx = 0;
        let sy = 0;

        if (srcRatio > targetRatio) {
          cropW = srcH * targetRatio;
          sx = Math.floor((srcW - cropW) / 2);
        } else if (srcRatio < targetRatio) {
          cropH = srcW / targetRatio;
          sy = Math.floor((srcH - cropH) / 2);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas rendering is not supported in this browser.'));
          return;
        }

        ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
