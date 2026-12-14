import { useEffect, useState } from 'react';
import { ErrorCorrectionLevel } from '../types/qr';
import { generateQrDataUrl } from '../utils/qrEngine';

interface QrPreviewImageProps {
  value: string;
  darkColor?: string;
  lightColor?: string;
  margin?: number;
  errorCorrectionLevel?: ErrorCorrectionLevel;
  size?: number;
  alt?: string;
  className?: string;
}

export function QrPreviewImage({
  value,
  darkColor = '#1F2421',
  lightColor = '#FFFFFF',
  margin = 4,
  errorCorrectionLevel = 'M',
  size = 280,
  alt = 'QR code preview',
  className = '',
}: QrPreviewImageProps) {
  const [src, setSrc] = useState<string>('');
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(value, {
      darkColor,
      lightColor,
      margin,
      errorCorrectionLevel,
      width: size,
    })
      .then((url) => {
        if (active) {
          setSrc(url);
          setError(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
        }
      });

    return () => {
      active = false;
    };
  }, [value, darkColor, lightColor, margin, errorCorrectionLevel, size]);

  if (error) {
    return (
      <div
        className={`flex items-center justify-center text-xs text-center p-3 border border-dashed border-[#E2DFD7] dark:border-[#2C3535] rounded-lg text-[#5F6662] dark:text-[#94A09F] ${className}`}
      >
        Content too long for QR
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={`animate-pulse rounded-lg bg-[#E2DFD7]/50 dark:bg-[#2C3535]/50 aspect-square ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`block select-none ${className}`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
