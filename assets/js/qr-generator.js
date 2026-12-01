/**
 * QR Generation Engine powered by qr-code-styling
 */

import { getSettings } from './storage.js';
import { getContrastRatio } from './utils.js';

export function createDefaultConfig() {
  const settings = getSettings();
  return {
    fgColor: settings.defaultFgColor || '#0F172A',
    bgColor: settings.defaultBgColor || '#FFFFFF',
    bgTransparent: false,
    useGradient: false,
    gradientStart: '#8B5CF6',
    gradientEnd: '#22D3EE',
    gradientType: 'linear', // 'linear' | 'radial'
    gradientRotation: 45,   // degrees
    dotsType: 'rounded',    // square | dots | rounded | extra-rounded | classy | classy-rounded
    cornersSquareType: 'extra-rounded', // square | dot | extra-rounded
    cornersDotType: 'dot',  // square | dot
    size: Number(settings.defaultSize) || 300,
    margin: 12,
    errorCorrectionLevel: 'M', // L | M | Q | H
    logoDataUrl: '',
    logoName: '',
    logoSize: 0.35,         // 0.15 - 0.45
    logoMargin: 6,
  };
}

/**
 * Convert studio config + payload into qr-code-styling options
 */
export function buildQrStylingOptions(payload, config, overrideSize = null, renderType = 'canvas') {
  const size = overrideSize || Number(config.size) || 300;
  const effectiveEcc = config.logoDataUrl ? 'H' : (config.errorCorrectionLevel || 'M');

  const dotsOptions = {
    type: config.dotsType || 'square',
  };

  if (config.useGradient) {
    dotsOptions.gradient = {
      type: config.gradientType || 'linear',
      rotation: ((Number(config.gradientRotation) || 0) * Math.PI) / 180,
      colorStops: [
        { offset: 0, color: config.gradientStart || '#8B5CF6' },
        { offset: 1, color: config.gradientEnd || '#22D3EE' },
      ],
    };
  } else {
    dotsOptions.color = config.fgColor || '#0F172A';
  }

  const cornersColor = config.useGradient
    ? (config.gradientStart || '#8B5CF6')
    : (config.fgColor || '#0F172A');

  const options = {
    width: size,
    height: size,
    type: renderType,
    data: payload || 'https://qrstudiopro.app',
    margin: Math.max(4, Number(config.margin) ?? 12),
    qrOptions: {
      typeNumber: 0,
      mode: 'Byte',
      errorCorrectionLevel: effectiveEcc,
    },
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: Number(config.logoSize) || 0.35,
      margin: Number(config.logoMargin) ?? 6,
      crossOrigin: 'anonymous',
    },
    dotsOptions,
    cornersSquareOptions: {
      type: config.cornersSquareType || 'square',
      color: cornersColor,
    },
    cornersDotOptions: {
      type: config.cornersDotType || 'square',
      color: cornersColor,
    },
    backgroundOptions: {
      color: config.bgTransparent ? 'transparent' : (config.bgColor || '#FFFFFF'),
    },
  };

  if (config.logoDataUrl) {
    options.image = config.logoDataUrl;
  }

  return options;
}

/**
 * Evaluate scannability heuristics (contrast, quiet zone, logo size)
 */
export function evaluateScannability(config) {
  const warnings = [];
  const fg = config.useGradient ? config.gradientStart : config.fgColor;

  if (!config.bgTransparent) {
    const ratio = getContrastRatio(fg, config.bgColor);
    if (ratio < 3.0) {
      warnings.push('Low contrast between foreground and background may prevent some scanners from reading this QR code.');
    }
  } else {
    warnings.push('Transparent background enabled. Ensure you place this QR code over a high-contrast surface.');
  }

  if (Number(config.margin) < 8) {
    warnings.push('Quiet zone margin is very small. Keep at least 8px margin for reliable scanning.');
  }

  if (config.logoDataUrl && Number(config.logoSize) > 0.42) {
    warnings.push('Large center logos can obscure data modules. Consider keeping logo size at or below 40%.');
  }

  return {
    scannable: warnings.length === 0,
    warnings,
  };
}

/**
 * Render a QR code into any DOM container (used for Live Preview, Thumbnails, Templates)
 */
export function renderQrToElement(container, payload, config, sizeOverride = null) {
  if (!container) return null;
  if (typeof window.QRCodeStyling !== 'function') {
    container.innerHTML = '<p class="field-error">QR engine failed to load. Check internet/CDN access.</p>';
    return null;
  }

  const options = buildQrStylingOptions(payload, config, sizeOverride, 'canvas');
  const qr = new window.QRCodeStyling(options);
  container.innerHTML = '';
  qr.append(container);
  return qr;
}
