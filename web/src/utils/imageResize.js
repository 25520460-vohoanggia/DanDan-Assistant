export async function resizeImageFileToBase64(file, maxDimension = 1024, quality = 0.82) {
  if (!file) {
    throw new Error('Không tìm thấy tệp ảnh hợp lệ.');
  }

  const rawDataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh vừa chọn.'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl.startsWith('data:image/')) {
    throw new Error('Vui lòng chọn đúng định dạng hình ảnh (PNG, JPG, WEBP).');
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('Không thể giải mã hình ảnh.'));
      imageEl.src = rawDataUrl;
    });

    const width = img.naturalWidth || img.width || maxDimension;
    const height = img.naturalHeight || img.height || maxDimension;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas không khả dụng.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = compressedDataUrl.split(',')[1] || '';
    return {
      base64,
      mimeType: 'image/jpeg',
      dataUrl: compressedDataUrl,
      width: targetW,
      height: targetH
    };
  } catch {
    const [, meta = 'data:image/png;base64', base64 = ''] =
      rawDataUrl.match(/^data:([^;]+);base64,(.*)$/) || [];
    return {
      base64: base64 || rawDataUrl.split(',')[1] || '',
      mimeType: meta.replace(/^data:/, '') || file.type || 'image/png',
      dataUrl: rawDataUrl,
      width: null,
      height: null
    };
  }
}
