import { ChangeEvent, DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ImagePlus,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { analyzePayloadSafety, generateQrDataUrl } from '../utils/qrEngine';
import { InfoTooltip } from './InfoTooltip';

interface VerifyResult {
  success: boolean;
  payload: string | null;
  imageName: string;
  imageUrl: string;
  dimensions: { width: number; height: number };
}

function decodeImageElement(img: HTMLImageElement): string | null {
  const tryDecodeAtMaxDim = (maxDim: number): string | null => {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // Fill light background in case the QR PNG has a transparent background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });
    return decoded?.data ?? null;
  };

  return tryDecodeAtMaxDim(1600) ?? tryDecodeAtMaxDim(800);
}

export function QrVerifierTab() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [copied, setCopied] = useState(false);

  const processImageFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please drop or paste a valid PNG, JPG, or WebP image.');
      return;
    }

    setErrorMsg(null);
    setDecoding(true);
    setCopied(false);

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const payload = decodeImageElement(img);
        setResult((prev) => {
          if (prev?.imageUrl.startsWith('blob:')) {
            URL.revokeObjectURL(prev.imageUrl);
          }
          return {
            success: payload !== null,
            payload,
            imageName: file.name || 'clipboard-qr.png',
            imageUrl: objectUrl,
            dimensions: { width: img.naturalWidth, height: img.naturalHeight },
          };
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg('Failed to read image pixels in browser.');
      } finally {
        setDecoding(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setDecoding(false);
      setErrorMsg('Could not open image file.');
    };
    img.src = objectUrl;
  }, []);

  // Global paste listener while Tab 3 is mounted
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            processImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processImageFile]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  const handleTestSample = async () => {
    setErrorMsg(null);
    setDecoding(true);
    setCopied(false);
    try {
      const dataUrl = await generateQrDataUrl('https://cafe-studio.example/menu?table=4', {
        width: 400,
        margin: 4,
      });
      const img = new Image();
      img.onload = () => {
        const payload = decodeImageElement(img);
        setResult((prev) => {
          if (prev?.imageUrl.startsWith('blob:')) {
            URL.revokeObjectURL(prev.imageUrl);
          }
          return {
            success: payload !== null,
            payload,
            imageName: 'sample-table-4.png',
            imageUrl: dataUrl,
            dimensions: { width: img.naturalWidth, height: img.naturalHeight },
          };
        });
        setDecoding(false);
      };
      img.src = dataUrl;
    } catch {
      setDecoding(false);
      setErrorMsg('Could not generate sample QR image.');
    }
  };

  const handleCopyPayload = async () => {
    if (!result?.payload) return;
    try {
      await navigator.clipboard.writeText(result.payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard permissions are blocked
    }
  };

  const handleClear = () => {
    if (result?.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(result.imageUrl);
    }
    setResult(null);
    setErrorMsg(null);
    setCopied(false);
  };

  const safety = useMemo(
    () => (result?.payload ? analyzePayloadSafety(result.payload) : null),
    [result]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch w-full max-w-full">
      {/* Left Column: Upload / Drag-Drop / Clipboard Paste */}
      <section className="lg:col-span-5 min-w-0 w-full max-w-full bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-4 sm:p-6 space-y-5 flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
              Inspect QR Image
            </h2>
            <InfoTooltip
              align="left"
              text="All decoding happens offline in your browser via jsQR. No image is ever uploaded."
            />
          </div>
          <button
            type="button"
            onClick={handleTestSample}
            className="text-xs font-medium text-[#1E6B6B] dark:text-[#4CA6A6] hover:underline cursor-pointer whitespace-nowrap"
          >
            Test sample QR
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-3 min-h-[240px] ${
            dragging
              ? 'border-[#1E6B6B] dark:border-[#4CA6A6] bg-[#E6F2F2]/70 dark:bg-[#1E3030]/70'
              : 'border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] hover:border-[#1E6B6B] dark:hover:border-[#4CA6A6]'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-[#E6F2F2] dark:bg-[#1E3030] text-[#1E6B6B] dark:text-[#4CA6A6] flex items-center justify-center">
            <ImagePlus className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
              Drop QR image or click to upload
            </p>
            <p className="text-xs text-[#5F6662] dark:text-[#94A09F]">
              Supports PNG, JPG, and WebP
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#5F6662] dark:text-[#94A09F] pt-1">
            <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
            <span>Or press Ctrl+V / Cmd+V anywhere to paste</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>

        {errorMsg && (
          <p className="text-xs text-red-700 dark:text-red-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        )}

        {result && (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2DFD7] dark:border-[#2C3535]">
            <span className="text-xs font-mono text-[#5F6662] dark:text-[#94A09F] truncate">
              {result.imageName} · {result.dimensions.width}×{result.dimensions.height}px
            </span>
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </section>

      {/* Right Column: Verification & Safety Results */}
      <section className="lg:col-span-7 min-w-0 w-full max-w-full bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-4 sm:p-6 space-y-5 min-h-[360px] flex flex-col h-full">
        <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
          Verification & Safety Report
        </h2>

        {decoding ? (
          <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-[#5F6662] dark:text-[#94A09F]">
            Scanning pixels locally…
          </div>
        ) : !result ? (
          <div className="flex-1 min-h-[260px] rounded-xl border border-dashed border-[#E2DFD7] dark:border-[#2C3535] flex flex-col items-center justify-center p-6 text-center space-y-2">
            <p className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
              Waiting for QR image
            </p>
            <p className="text-xs text-[#5F6662] dark:text-[#94A09F] max-w-sm">
              Upload a downloaded sticker, screenshot, or photo to check readability and inspect its destination link before scanning with a phone.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Status Badge + Image Thumbnail */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2DFD7] dark:border-[#2C3535] min-w-0">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                {result.success ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Readable QR Verified</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-sm font-semibold">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Could not decode — Check contrast or blur</span>
                  </div>
                )}
              </div>

              <div className="w-20 h-20 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#FFFFFF] p-1 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={result.imageUrl}
                  alt="Scanned QR preview"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </div>

            {result.success && result.payload !== null && safety && (
              <>
                {/* Safety Check Pills */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F]">
                    Link & Payload Checks
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535] text-[#1F2421] dark:text-[#E8ECEB]">
                      <span>{safety.kindLabel}</span>
                    </span>

                    {safety.isHttps && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Safe HTTPS Link</span>
                      </span>
                    )}

                    {safety.isHttp && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Unencrypted HTTP (http://)</span>
                      </span>
                    )}

                    {safety.isShortener && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Shortened URL ({safety.hostname}) — Destination hidden</span>
                      </span>
                    )}

                    {safety.isSuspiciousScheme && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>High Risk Script URI</span>
                      </span>
                    )}

                    {safety.hostname && !safety.isShortener && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-[#E6F2F2] dark:bg-[#1E3030] text-[#1E6B6B] dark:text-[#4CA6A6]">
                        {safety.hostname}
                      </span>
                    )}
                  </div>
                </div>

                {/* Exact Decoded Payload */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#5F6662] dark:text-[#94A09F]">
                      Exact Decoded Payload
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPayload}
                      className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border border-[#E2DFD7] dark:border-[#2C3535] text-[#1F2421] dark:text-[#E8ECEB] hover:bg-[#F5F4F0] dark:hover:bg-[#141818] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="w-full max-w-full p-3.5 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535] text-xs sm:text-sm font-mono text-[#1F2421] dark:text-[#E8ECEB] whitespace-pre-wrap break-words break-all max-h-56 overflow-y-auto overflow-x-hidden">
                    {result.payload}
                  </pre>
                </div>
              </>
            )}

            {!result.success && (
              <div className="p-4 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535] text-xs text-[#5F6662] dark:text-[#94A09F] space-y-1.5">
                <p className="font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                  Troubleshooting tips:
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Ensure a quiet zone (white border) surrounds all four sides of the QR.</li>
                  <li>Use dark ink on a light background; avoid inverted light-on-dark codes.</li>
                  <li>Crop tightly around the QR code if it is part of a busy flyer photo.</li>
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
