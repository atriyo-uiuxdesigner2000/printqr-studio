import { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileCode2,
  Grid,
  Layers,
  Mail,
  MapPin,
  Printer,
  Ruler,
  Scissors,
  Star,
  Tent,
} from 'lucide-react';
import {
  BulkItem,
  BusinessContentType,
  DpiUnit,
  ErrorCorrectionLevel,
  PrintLayoutMode,
  SavedPrintSettings,
  StickersPerPage,
} from '../types/qr';
import {
  buildEmailPayload,
  buildEventPayload,
  buildMapsPayload,
  calculateDpiPixels,
  generateQrSvgString,
  renderQrPngBlob,
  sanitizeFilename,
} from '../utils/qrEngine';
import { InfoTooltip } from './InfoTooltip';
import { QrPreviewImage } from './QrPreviewImage';

interface PrintStudioTabProps {
  bulkItems: BulkItem[];
  fgColor: string;
  bgColor: string;
  contentType: BusinessContentType;
  onContentTypeChange: (t: BusinessContentType) => void;
  layoutMode: PrintLayoutMode;
  onLayoutModeChange: (m: PrintLayoutMode) => void;
  printSettings: SavedPrintSettings;
  onPrintSettingsChange: (next: SavedPrintSettings) => void;
}

function chunkItems<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export function PrintStudioTab({
  bulkItems,
  fgColor,
  bgColor,
  contentType,
  onContentTypeChange,
  layoutMode,
  onLayoutModeChange,
  printSettings,
  onPrintSettingsChange,
}: PrintStudioTabProps) {
  // 1. Event / Calendar (.ics)
  const [eventTitle, setEventTitle] = useState('Summer Tasting Pop-Up');
  const [eventLocation, setEventLocation] = useState('240 Market St, Cafe Courtyard');
  const [eventStart, setEventStart] = useState('2026-06-20T10:00');
  const [eventEnd, setEventEnd] = useState('2026-06-20T14:00');

  // 2. Google Review Link
  const [reviewBusiness, setReviewBusiness] = useState('Roast & Linen Cafe');
  const [reviewUrl, setReviewUrl] = useState('https://g.page/r/example-cafe/review');

  // 3. Google Maps Pin
  const [mapsInputMode, setMapsInputMode] = useState<'url' | 'coords'>('url');
  const [mapsUrl, setMapsUrl] = useState('https://maps.google.com/?q=37.7749,-122.4194');
  const [mapsLat, setMapsLat] = useState('37.7749');
  const [mapsLng, setMapsLng] = useState('-122.4194');

  // 4. Pre-filled Email
  const [emailAddress, setEmailAddress] = useState('orders@cafestudio.example');
  const [emailSubject, setEmailSubject] = useState('Catering Inquiry');
  const [emailBody, setEmailBody] = useState('Hi team, I would like to request a quote for...');

  // Table tent extra toggle
  const [mirrorBackPanel, setMirrorBackPanel] = useState(true);
  const [exportBusy, setExportBusy] = useState(false);

  const updateSettings = (patch: Partial<SavedPrintSettings>) => {
    onPrintSettingsChange({ ...printSettings, ...patch });
  };

  // Resolve active single-QR payload & display title
  const activeSinglePayload = useMemo(() => {
    switch (contentType) {
      case 'event':
        return {
          payload: buildEventPayload({
            title: eventTitle,
            location: eventLocation,
            start: eventStart,
            end: eventEnd,
          }),
          label: eventTitle.trim() || 'Calendar Event',
        };
      case 'review':
        return {
          payload: reviewUrl.trim() || 'https://g.page/r/example/review',
          label: reviewBusiness.trim() || 'Google Review',
        };
      case 'maps':
        return {
          payload: buildMapsPayload(mapsInputMode, mapsUrl, mapsLat, mapsLng),
          label: mapsInputMode === 'coords' ? `${mapsLat}, ${mapsLng}` : 'Location Pin',
        };
      case 'email':
        return {
          payload: buildEmailPayload(emailAddress, emailSubject, emailBody),
          label: emailAddress.trim() || 'Email Us',
        };
      case 'bulk':
        if (bulkItems.length > 0) {
          return {
            payload: bulkItems[0].content,
            label: bulkItems[0].label,
          };
        }
        return {
          payload: 'https://example.com',
          label: 'Sample QR',
        };
    }
  }, [
    contentType,
    eventTitle,
    eventLocation,
    eventStart,
    eventEnd,
    reviewUrl,
    reviewBusiness,
    mapsInputMode,
    mapsUrl,
    mapsLat,
    mapsLng,
    emailAddress,
    emailSubject,
    emailBody,
    bulkItems,
  ]);

  // Build A4 sticker sheet pages
  const stickerPages = useMemo(() => {
    const count = printSettings.stickersPerPage;
    if (contentType === 'bulk' && bulkItems.length > 0) {
      return chunkItems(bulkItems, count);
    }
    const repeated: BulkItem[] = Array.from({ length: count }, (_, idx) => ({
      id: `repeat-${idx}`,
      label: activeSinglePayload.label,
      hasExplicitLabel: true,
      content: activeSinglePayload.payload,
      index: idx + 1,
    }));
    return [repeated];
  }, [contentType, bulkItems, printSettings.stickersPerPage, activeSinglePayload]);

  const dpiPixels = useMemo(
    () => calculateDpiPixels(printSettings.dpiSize, printSettings.dpiUnit, 300),
    [printSettings.dpiSize, printSettings.dpiUnit]
  );

  const handleUnitChange = (unit: DpiUnit) => {
    if (unit === printSettings.dpiUnit) return;
    if (unit === 'in') {
      const converted = Number(Math.min(6, Math.max(1, printSettings.dpiSize / 2.54)).toFixed(1));
      updateSettings({ dpiUnit: 'in', dpiSize: converted });
    } else {
      const converted = Number(Math.min(15, Math.max(2, printSettings.dpiSize * 2.54)).toFixed(1));
      updateSettings({ dpiUnit: 'cm', dpiSize: converted });
    }
  };

  const handleDownloadDpiPng = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const blob = await renderQrPngBlob(
        activeSinglePayload.payload,
        activeSinglePayload.label,
        false,
        {
          darkColor: fgColor,
          lightColor: bgColor,
          margin: printSettings.dpiMargin,
          errorCorrectionLevel: printSettings.dpiEcc,
          width: dpiPixels,
        }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFilename(activeSinglePayload.label, 'print-qr')}-${printSettings.dpiSize}${printSettings.dpiUnit}-300dpi.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportBusy(false);
    }
  };

  const handleDownloadDpiSvg = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      const svg = await generateQrSvgString(activeSinglePayload.payload, {
        darkColor: fgColor,
        lightColor: bgColor,
        margin: printSettings.dpiMargin,
        errorCorrectionLevel: printSettings.dpiEcc,
        width: dpiPixels,
      });
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFilename(activeSinglePayload.label, 'print-qr')}-${printSettings.dpiSize}${printSettings.dpiUnit}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportBusy(false);
    }
  };

  const gridColsClass =
    printSettings.stickersPerPage === 4
      ? 'grid-cols-2 grid-rows-2'
      : printSettings.stickersPerPage === 6
        ? 'grid-cols-2 grid-rows-3'
        : printSettings.stickersPerPage === 9
          ? 'grid-cols-3 grid-rows-3'
          : 'grid-cols-3 grid-rows-4';

  const contentButtons: { id: BusinessContentType; label: string; icon: typeof Calendar; disabled?: boolean }[] = [
    { id: 'review', label: 'Google Review', icon: Star },
    { id: 'event', label: 'Calendar (.ics)', icon: Calendar },
    { id: 'maps', label: 'Maps Pin', icon: MapPin },
    { id: 'email', label: 'Email (mailto)', icon: Mail },
    {
      id: 'bulk',
      label: bulkItems.length > 0 ? `Bulk Batch (${bulkItems.length})` : 'Bulk Batch',
      icon: Layers,
      disabled: bulkItems.length === 0,
    },
  ];

  const minDpiSize = printSettings.dpiUnit === 'cm' ? 2 : 1;
  const maxDpiSize = printSettings.dpiUnit === 'cm' ? 15 : 6;
  const stepDpiSize = printSettings.dpiUnit === 'cm' ? 0.5 : 0.25;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch w-full max-w-full">
      {/* Left Column: Controls (hidden on print) */}
      <section className="no-print lg:col-span-5 min-w-0 w-full max-w-full bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-4 sm:p-6 space-y-5">
        {/* Step 1: Content Type Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
              1. Business QR Content
            </h2>
            <InfoTooltip
              align="right"
              text="Create specialized business QR codes or pull in your batch from Tab 1."
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {contentButtons.map((btn) => {
              const Icon = btn.icon;
              const active = contentType === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  disabled={btn.disabled}
                  onClick={() => onContentTypeChange(btn.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818]'
                      : 'bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535] text-[#1F2421] dark:text-[#E8ECEB] hover:border-[#1E6B6B] dark:hover:border-[#4CA6A6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Content Form */}
        <div className="space-y-3 pt-1">
          {contentType === 'review' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  value={reviewBusiness}
                  onChange={(e) => setReviewBusiness(e.target.value)}
                  placeholder="Roast & Linen Cafe"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Direct Google Review URL
                </label>
                <input
                  type="url"
                  value={reviewUrl}
                  onChange={(e) => setReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/..."
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base font-mono text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
            </>
          )}

          {contentType === 'event' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Summer Tasting Pop-Up"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="240 Market St"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                    Start Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={eventStart}
                    onChange={(e) => setEventStart(e.target.value)}
                    className="w-full max-w-full min-w-0 min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                    End Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={eventEnd}
                    onChange={(e) => setEventEnd(e.target.value)}
                    className="w-full max-w-full min-w-0 min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                  />
                </div>
              </div>
            </>
          )}

          {contentType === 'maps' && (
            <>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
                <button
                  type="button"
                  onClick={() => setMapsInputMode('url')}
                  className={`min-h-[38px] rounded-md text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                    mapsInputMode === 'url'
                      ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                      : 'text-[#5F6662] dark:text-[#94A09F]'
                  }`}
                >
                  Google Maps URL
                </button>
                <button
                  type="button"
                  onClick={() => setMapsInputMode('coords')}
                  className={`min-h-[38px] rounded-md text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                    mapsInputMode === 'coords'
                      ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                      : 'text-[#5F6662] dark:text-[#94A09F]'
                  }`}
                >
                  Lat / Lng Pin
                </button>
              </div>
              {mapsInputMode === 'url' ? (
                <div>
                  <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                    Google Maps Link
                  </label>
                  <input
                    type="url"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/?q=..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base font-mono text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                      Latitude
                    </label>
                    <input
                      type="text"
                      value={mapsLat}
                      onChange={(e) => setMapsLat(e.target.value)}
                      placeholder="37.7749"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base font-mono text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                      Longitude
                    </label>
                    <input
                      type="text"
                      value={mapsLng}
                      onChange={(e) => setMapsLng(e.target.value)}
                      placeholder="-122.4194"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base font-mono text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {contentType === 'email' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Recipient Email
                </label>
                <input
                  type="email"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="orders@cafestudio.example"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Catering Inquiry"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                  Pre-filled Message
                </label>
                <textarea
                  rows={2}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6] resize-none"
                />
              </div>
            </>
          )}

          {contentType === 'bulk' && (
            <div className="p-3 rounded-lg bg-[#E6F2F2] dark:bg-[#1E3030] border border-[#1E6B6B]/20 dark:border-[#4CA6A6]/25 text-xs text-[#1F2421] dark:text-[#E8ECEB] flex items-center justify-between gap-2">
              <span>
                Using <strong className="tabular-nums">{bulkItems.length}</strong> QR items from Bulk
                Generator.
              </span>
              {layoutMode !== 'sheet' && (
                <span className="text-[#5F6662] dark:text-[#94A09F]">Showing item #1</span>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Layout Mode Switcher */}
        <div className="pt-4 border-t border-[#E2DFD7] dark:border-[#2C3535] space-y-3">
          <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
            2. Output Mode
          </h2>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
            <button
              type="button"
              onClick={() => onLayoutModeChange('sheet')}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-md text-[11px] sm:text-sm font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                layoutMode === 'sheet'
                  ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                  : 'text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB]'
              }`}
            >
              <Grid className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>A4 Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => onLayoutModeChange('tent')}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-md text-[11px] sm:text-sm font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                layoutMode === 'tent'
                  ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                  : 'text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB]'
              }`}
            >
              <Tent className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>Table Tent</span>
            </button>
            <button
              type="button"
              onClick={() => onLayoutModeChange('dpi')}
              className={`min-h-[42px] px-1.5 sm:px-2 py-1.5 rounded-md text-[11px] sm:text-sm font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                layoutMode === 'dpi'
                  ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                  : 'text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB]'
              }`}
            >
              <Ruler className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>300 DPI</span>
            </button>
          </div>
        </div>

        {/* Mode-specific Controls */}
        {layoutMode === 'sheet' && (
          <div className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1.5">
                Stickers per A4 Page
              </span>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
                {([4, 6, 9, 12] as StickersPerPage[]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateSettings({ stickersPerPage: n })}
                    className={`min-h-[38px] rounded-md text-sm font-semibold tabular-nums cursor-pointer transition-colors ${
                      printSettings.stickersPerPage === n
                        ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                        : 'text-[#5F6662] dark:text-[#94A09F]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                CTA Caption Below Each QR
              </label>
              <input
                type="text"
                value={printSettings.stickerCta}
                onChange={(e) => updateSettings({ stickerCta: e.target.value })}
                placeholder="Scan for Menu"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
              />
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[42px]">
              <span className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                Dashed cut lines
              </span>
              <input
                type="checkbox"
                checked={printSettings.showCutLines}
                onChange={(e) => updateSettings({ showCutLines: e.target.checked })}
                className="w-5 h-5 accent-[#1E6B6B] dark:accent-[#4CA6A6] rounded cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818] hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print / Save A4 PDF</span>
            </button>
          </div>
        )}

        {layoutMode === 'tent' && (
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                Headline
              </label>
              <input
                type="text"
                value={printSettings.tentHeadline}
                onChange={(e) => updateSettings({ tentHeadline: e.target.value })}
                placeholder="Scan to Order or Review"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                Subtitle
              </label>
              <input
                type="text"
                value={printSettings.tentSubtitle}
                onChange={(e) => updateSettings({ tentSubtitle: e.target.value })}
                placeholder="Point your phone camera below"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5F6662] dark:text-[#94A09F] mb-1">
                Footer CTA
              </label>
              <input
                type="text"
                value={printSettings.tentFooter}
                onChange={(e) => updateSettings({ tentFooter: e.target.value })}
                placeholder="Thank you for visiting"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-base text-[#1F2421] dark:text-[#E8ECEB] focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6]"
              />
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[42px]">
              <span className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                Mirror upside-down on back fold
              </span>
              <input
                type="checkbox"
                checked={mirrorBackPanel}
                onChange={(e) => setMirrorBackPanel(e.target.checked)}
                className="w-5 h-5 accent-[#1E6B6B] dark:accent-[#4CA6A6] rounded cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818] hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print / Save A4 PDF</span>
            </button>
          </div>
        )}

        {layoutMode === 'dpi' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#5F6662] dark:text-[#94A09F]">
                Physical Print Size
              </span>
              <div className="inline-flex rounded-lg p-0.5 bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
                {(['cm', 'in'] as DpiUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`min-h-[34px] px-3 rounded-md text-xs font-semibold uppercase cursor-pointer transition-colors ${
                      printSettings.dpiUnit === u
                        ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6]'
                        : 'text-[#5F6662] dark:text-[#94A09F]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                  {printSettings.dpiSize} {printSettings.dpiUnit}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#1E6B6B] dark:text-[#4CA6A6] font-semibold">
                  {printSettings.dpiSize} {printSettings.dpiUnit} @ 300 DPI = {dpiPixels} × {dpiPixels} px
                </span>
              </div>
              <input
                type="range"
                min={minDpiSize}
                max={maxDpiSize}
                step={stepDpiSize}
                value={printSettings.dpiSize}
                onChange={(e) => updateSettings({ dpiSize: parseFloat(e.target.value) })}
                className="w-full accent-[#1E6B6B] dark:accent-[#4CA6A6] cursor-pointer"
                aria-label="Physical size slider"
              />
              <div className="flex justify-between text-[11px] font-mono text-[#5F6662] dark:text-[#94A09F] tabular-nums">
                <span>
                  {minDpiSize} {printSettings.dpiUnit}
                </span>
                <span>
                  {maxDpiSize} {printSettings.dpiUnit}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#5F6662] dark:text-[#94A09F]">
                  Quiet Zone Margin (modules)
                </span>
                <span className="font-mono font-semibold text-[#1F2421] dark:text-[#E8ECEB] tabular-nums">
                  {printSettings.dpiMargin}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={printSettings.dpiMargin}
                onChange={(e) => updateSettings({ dpiMargin: parseInt(e.target.value, 10) })}
                className="w-full accent-[#1E6B6B] dark:accent-[#4CA6A6] cursor-pointer"
                aria-label="Quiet zone margin modules"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-[#5F6662] dark:text-[#94A09F]">
                  Error Correction
                </span>
                <InfoTooltip
                  align="left"
                  text="M (15%) is crispest for small labels. Q (25%) or H (30%) tolerates scuffs on outdoor packaging."
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
                {(['M', 'Q', 'H'] as ErrorCorrectionLevel[]).map((ecc) => (
                  <button
                    key={ecc}
                    type="button"
                    onClick={() => updateSettings({ dpiEcc: ecc })}
                    className={`min-h-[38px] rounded-md text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                      printSettings.dpiEcc === ecc
                        ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#E2DFD7] dark:border-[#2C3535]'
                        : 'text-[#5F6662] dark:text-[#94A09F]'
                    }`}
                  >
                    {ecc} ({ecc === 'M' ? '15%' : ecc === 'Q' ? '25%' : '30%'})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={exportBusy}
                onClick={handleDownloadDpiPng}
                className="min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818] hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>PNG ({dpiPixels}px)</span>
              </button>
              <button
                type="button"
                disabled={exportBusy}
                onClick={handleDownloadDpiSvg}
                className="min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-medium border border-[#1E6B6B] dark:border-[#4CA6A6] text-[#1E6B6B] dark:text-[#4CA6A6] hover:bg-[#E6F2F2] dark:hover:bg-[#1E3030] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <FileCode2 className="w-4 h-4 shrink-0" />
                <span>Vector SVG</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Right Column: Live Print Preview / A4 Canvas */}
      <section className="lg:col-span-7 min-w-0 w-full max-w-full print-container flex flex-col h-full">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
            {layoutMode === 'sheet'
              ? `A4 Sticker Sheet Preview (${stickerPages.length} ${stickerPages.length === 1 ? 'page' : 'pages'})`
              : layoutMode === 'tent'
                ? 'A4 Foldable Table Tent Preview'
                : '300 DPI Print-Shop Preview'}
          </h2>
          {layoutMode !== 'dpi' && (
            <span className="text-xs font-mono text-[#5F6662] dark:text-[#94A09F] tabular-nums">
              A4 Portrait · 210 × 297 mm
            </span>
          )}
        </div>

        {/* MODE 1: A4 Sticker Sheet */}
        {layoutMode === 'sheet' && (
          <div className="space-y-6 w-full max-w-full overflow-hidden print:overflow-visible">
            {stickerPages.map((pageItems, pageIdx) => (
              <div
                key={`page-${pageIdx}`}
                className="print-page-break w-full aspect-[210/297] max-w-[520px] mx-auto overflow-hidden bg-[#FFFFFF] text-[#1F2421] rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] p-3 sm:p-5 shadow-xs print:overflow-visible print:aspect-auto print:border-0 print:shadow-none print:p-0 print:max-w-none print:h-[275mm]"
              >
                <div className={`grid ${gridColsClass} gap-1.5 sm:gap-2.5 h-full w-full`}>
                  {pageItems.map((item) => (
                    <div
                      key={item.id}
                      className={`min-w-0 min-h-0 overflow-hidden flex flex-col items-center justify-center p-1.5 sm:p-2.5 rounded ${
                        printSettings.showCutLines
                          ? 'border border-dashed border-[#94A09F]'
                          : 'border border-transparent'
                      }`}
                    >
                      <div className="w-full max-w-[140px] flex-1 flex items-center justify-center min-h-0">
                        <QrPreviewImage
                          value={item.content}
                          darkColor={fgColor}
                          lightColor="#FFFFFF"
                          margin={3}
                          size={300}
                          alt={`Sticker QR for ${item.label}`}
                          className="max-h-full w-auto max-w-full object-contain"
                        />
                      </div>
                      <div className="mt-1.5 text-center w-full space-y-0.5">
                        {item.label && (
                          <p className="text-[11px] sm:text-xs font-bold text-[#1F2421] truncate leading-tight">
                            {item.label}
                          </p>
                        )}
                        {printSettings.stickerCta.trim() && (
                          <p className="text-[10px] sm:text-[11px] font-medium text-[#5F6662] truncate leading-tight">
                            {printSettings.stickerCta}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODE 2: Foldable Cafe Table Tent */}
        {layoutMode === 'tent' && (
          <div className="w-full max-w-full overflow-hidden print:overflow-visible">
            <div className="w-full aspect-[210/297] max-w-[520px] mx-auto overflow-hidden bg-[#FFFFFF] text-[#1F2421] rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] p-4 sm:p-7 shadow-xs print:overflow-visible print:aspect-auto print:border-0 print:shadow-none print:p-0 print:max-w-none print:h-[275mm] flex flex-col">
            {/* Top Half (Back panel when folded) */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-3 py-2 overflow-hidden">
              {mirrorBackPanel ? (
                <div className="rotate-180 flex flex-col items-center justify-center gap-2 w-full max-w-sm min-w-0">
                  <h3 className="text-base sm:text-xl font-bold text-[#1F2421] leading-tight truncate max-w-full">
                    {printSettings.tentHeadline || 'Scan to Order'}
                  </h3>
                  {printSettings.tentSubtitle && (
                    <p className="text-[11px] sm:text-sm text-[#5F6662] truncate max-w-full">
                      {printSettings.tentSubtitle}
                    </p>
                  )}
                  <QrPreviewImage
                    value={activeSinglePayload.payload}
                    darkColor={fgColor}
                    lightColor="#FFFFFF"
                    margin={4}
                    size={320}
                    alt="Table tent back QR"
                    className="w-24 h-24 sm:w-36 sm:h-36"
                  />
                  {printSettings.tentFooter && (
                    <p className="text-xs sm:text-sm font-semibold text-[#1E6B6B]">
                      {printSettings.tentFooter}
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-xs text-[#94A09F] space-y-1">
                  <p className="font-medium">Back Fold Panel</p>
                  <p>Fold along center dashed line to stand upright on table.</p>
                </div>
              )}
            </div>

            {/* Center Fold Line */}
            <div className="relative flex items-center justify-center py-2 my-1">
              <div className="w-full border-t-2 border-dashed border-[#94A09F]" />
              <span className="absolute bg-[#FFFFFF] px-3 text-[11px] font-mono uppercase tracking-wider text-[#5F6662] inline-flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5" />
                Fold Here
              </span>
            </div>

            {/* Bottom Half (Front panel) */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-3 py-2 overflow-hidden">
              <div className="flex flex-col items-center justify-center gap-2 w-full max-w-sm min-w-0">
                <h3 className="text-base sm:text-xl font-bold text-[#1F2421] leading-tight truncate max-w-full">
                  {printSettings.tentHeadline || 'Scan to Order'}
                </h3>
                {printSettings.tentSubtitle && (
                  <p className="text-[11px] sm:text-sm text-[#5F6662] truncate max-w-full">
                    {printSettings.tentSubtitle}
                  </p>
                )}
                <QrPreviewImage
                  value={activeSinglePayload.payload}
                  darkColor={fgColor}
                  lightColor="#FFFFFF"
                  margin={4}
                  size={320}
                  alt="Table tent front QR"
                  className="w-24 h-24 sm:w-36 sm:h-36"
                />
                {printSettings.tentFooter && (
                  <p className="text-xs sm:text-sm font-semibold text-[#1E6B6B]">
                    {printSettings.tentFooter}
                  </p>
                )}
              </div>
            </div>
          </div>
          </div>
        )}

        {/* MODE 3: 300 DPI Print-Shop Preview */}
        {layoutMode === 'dpi' && (
          <div className="flex-1 bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-6 sm:p-8 flex flex-col items-center justify-center min-h-[420px] space-y-5">
            <div
              className="p-4 rounded-xl border border-[#E2DFD7] dark:border-[#2C3535] shadow-xs"
              style={{ backgroundColor: bgColor }}
            >
              <QrPreviewImage
                value={activeSinglePayload.payload}
                darkColor={fgColor}
                lightColor={bgColor}
                margin={printSettings.dpiMargin}
                errorCorrectionLevel={printSettings.dpiEcc}
                size={360}
                alt="300 DPI export preview"
                className="w-56 h-56 sm:w-64 sm:h-64"
              />
            </div>

            <div className="text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
                {activeSinglePayload.label}
              </p>
              <p className="text-xs font-mono text-[#1E6B6B] dark:text-[#4CA6A6] tabular-nums">
                {printSettings.dpiSize} {printSettings.dpiUnit} @ 300 DPI = {dpiPixels} × {dpiPixels} px · ECC {printSettings.dpiEcc} · Margin {printSettings.dpiMargin}
              </p>
              <p className="text-xs font-mono text-[#5F6662] dark:text-[#94A09F] max-w-full break-all px-2 mx-auto">
                {activeSinglePayload.payload}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
