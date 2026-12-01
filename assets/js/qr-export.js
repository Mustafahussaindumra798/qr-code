/**
 * QR Export System (PNG standard/high-res/custom & Vector SVG)
 */

import { buildQrStylingOptions } from './qr-generator.js';
import { sanitizeFilename, showToast } from './utils.js';

/**
 * Download QR code as PNG or SVG with descriptive filename and error handling
 */
export async function exportQrCode({
  payload,
  config,
  format = 'png',
  dimension = null,
  filenameBase = 'qr-code',
}) {
  if (!payload) {
    showToast('Please enter valid QR content before exporting.', 'warning');
    return false;
  }

  if (typeof window.QRCodeStyling !== 'function') {
    showToast('QR export engine is unavailable.', 'error');
    return false;
  }

  const safeName = sanitizeFilename(filenameBase);
  const targetSize = dimension ? Math.min(4096, Math.max(128, Number(dimension))) : Number(config.size) || 300;
  const renderType = format === 'svg' ? 'svg' : 'canvas';

  try {
    const options = buildQrStylingOptions(payload, config, targetSize, renderType);
    const exportInstance = new window.QRCodeStyling(options);

    await exportInstance.download({
      name: `${safeName}-${targetSize}px`,
      extension: format === 'svg' ? 'svg' : 'png',
    });

    showToast(`Exported ${format.toUpperCase()} (${targetSize}×${targetSize}px) successfully.`, 'success');
    return true;
  } catch (err) {
    console.error('QR export error:', err);
    showToast(`Failed to export ${format.toUpperCase()}. Please try again.`, 'error');
    return false;
  }
}
