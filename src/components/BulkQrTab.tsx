import { ChangeEvent, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BulkItem, QuietZonePreset } from '../types/qr';
import {
  MAX_BULK_ITEMS,
  QUIET_ZONE_MODULES,
  parseBulkInput,
  renderQrPngBlob,
  sanitizeFilename,
} from '../utils/qrEngine';
import { InfoTooltip } from './InfoTooltip';
import { QrPreviewImage } from './QrPreviewImage';

const SAMPLE_TABLES_INPUT = `Table 1, https://cafe-studio.example/menu?table=1
Table 2, https://cafe-studio.example/menu?table=2
Table 3, https://cafe-studio.example/menu?table=3
Table 4, https://cafe-studio.example/menu?table=4
Table 5, https://cafe-studio.example/menu?table=5`;

interface BulkQrTabProps {
  rawInput: string;
  onRawInputChange: (val: string) => void;
  showLabelBelow: boolean;
  onShowLabelBelowChange: (val: boolean) => void;
  fgColor: string;
  onFgColorChange: (val: string) => void;
  bgColor: string;
  onBgColorChange: (val: string) => void;
  quietZone: QuietZonePreset;
  onQuietZoneChange: (val: QuietZonePreset) => void;
  onSendToPrintSheet: (items: BulkItem[]) => void;
}

export function BulkQrTab({
  rawInput,
  onRawInputChange,
  showLabelBelow,
  onShowLabelBelowChange,
  fgColor,
  onFgColorChange,
  bgColor,
  onBgColorChange,
  quietZone,
  onQuietZoneChange,
  onSendToPrintSheet,
}: BulkQrTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [zipProgress, setZipProgress] = useState<{ active: boolean; done: number; total: number }>({
    active: false,
    done: 0,
    total: 0,
  });
  const [zipError, setZipError] = useState<string | null>(null);

  const parsed = useMemo(() => parseBulkInput(rawInput), [rawInput]);
  const marginModules = QUIET_ZONE_MODULES[quietZone];

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onRawInputChange(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadZip = async () => {
    if (parsed.items.length === 0 || zipProgress.active) return;
    setZipError(null);
    setZipProgress({ active: true, done: 0, total: parsed.items.length });

    try {
      const zip = new JSZip();
      const usedNames = new Map<string, number>();

      for (let i = 0; i < parsed.items.length; i++) {
        const item = parsed.items[i];
        const blob = await renderQrPngBlob(
          item.content,
          item.label,
          showLabelBelow,
          {
            darkColor: fgColor,
            lightColor: bgColor,
            margin: marginModules,
            width: 1000,
            errorCorrectionLevel: 'M',
          }
        );

        const baseName = sanitizeFilename(item.label, `qr-${item.index}`);
        const count = usedNames.get(baseName) ?? 0;
        usedNames.set(baseName, count + 1);
        const fileName = count === 0 ? `${baseName}.png` : `${baseName}-${count + 1}.png`;

        zip.file(fileName, blob);
        setZipProgress({ active: true, done: i + 1, total: parsed.items.length });
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bulk-qr-codes.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setZipError('Could not package ZIP file. Check for oversized payloads and try again.');
    } finally {
      setZipProgress((prev) => ({ ...prev, active: false }));
    }
  };

  const progressPct =
    zipProgress.total > 0 ? Math.round((zipProgress.done / zipProgress.total) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch w-full max-w-full">
      {/* Left Column: Bulk Input & Settings */}
      <section className="lg:col-span-5 min-w-0 w-full max-w-full bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-4 sm:p-6 space-y-5 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
              Batch List or CSV
            </h2>
            <InfoTooltip
              align="left"
              text="Enter one QR per line. Use 'Label, Content' to give each code a custom filename and bottom caption."
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-[#1E6B6B] dark:text-[#4CA6A6] font-medium">
            {parsed.items.length} {parsed.items.length === 1 ? 'QR code' : 'QR codes'} ready
          </span>
        </div>

        {/* Quick actions row */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onRawInputChange(SAMPLE_TABLES_INPUT)}
            className="min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium bg-[#E6F2F2] dark:bg-[#1E3030] text-[#1E6B6B] dark:text-[#4CA6A6] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Sample (5)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium border border-[#E2DFD7] dark:border-[#2C3535] text-[#1F2421] dark:text-[#E8ECEB] hover:bg-[#F5F4F0] dark:hover:bg-[#141818] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Upload CSV</span>
          </button>

          {rawInput.trim().length > 0 && (
            <button
              type="button"
              onClick={() => onRawInputChange('')}
              aria-label="Clear batch input"
              className="min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Clear</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={handleFileUpload}
            className="sr-only"
          />
        </div>

        {/* Textarea */}
        <div>
          <label htmlFor="bulk-textarea" className="sr-only">
            Paste QR items, one per line
          </label>
          <textarea
            id="bulk-textarea"
            rows={7}
            value={rawInput}
            onChange={(e) => onRawInputChange(e.target.value)}
            placeholder={`Table 1, https://cafe.com/menu?t=1\nTable 2, https://cafe.com/menu?t=2\nhttps://example.com/wifi`}
            className="w-full max-w-full min-w-0 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-[#1F2421] dark:text-[#E8ECEB] placeholder:text-[#5F6662]/70 dark:placeholder:text-[#94A09F]/70 p-3 text-base font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1E6B6B] dark:focus:ring-[#4CA6A6] resize-none"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6662] dark:text-[#94A09F]">
            <span>Format: Content or Label, Content</span>
            <span className="tabular-nums">Max {MAX_BULK_ITEMS} / batch</span>
          </div>
          {parsed.truncated && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
              Batch capped at {MAX_BULK_ITEMS} items ({parsed.totalValidLines} lines pasted) for
              instant browser export.
            </p>
          )}
        </div>

        {/* Settings */}
        <div className="pt-4 border-t border-[#E2DFD7] dark:border-[#2C3535] space-y-4">
          <label className="flex items-center justify-between gap-3 cursor-pointer min-h-[42px]">
            <span className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
              Print label text below each QR
            </span>
            <input
              type="checkbox"
              checked={showLabelBelow}
              onChange={(e) => onShowLabelBelowChange(e.target.checked)}
              className="w-5 h-5 accent-[#1E6B6B] dark:accent-[#4CA6A6] rounded cursor-pointer"
            />
          </label>

          {/* Foreground + Background Colors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
            <label className="w-full min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] min-h-[42px] cursor-pointer">
              <span className="text-sm text-[#1F2421] dark:text-[#E8ECEB] shrink-0">QR Ink</span>
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-mono text-[#5F6662] dark:text-[#94A09F] uppercase truncate min-w-0">
                  {fgColor}
                </span>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => onFgColorChange(e.target.value)}
                  className="w-7 h-7 shrink-0 rounded border-0 bg-transparent cursor-pointer p-0"
                  aria-label="QR foreground color"
                />
              </span>
            </label>

            <label className="w-full min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] min-h-[42px] cursor-pointer">
              <span className="text-sm text-[#1F2421] dark:text-[#E8ECEB] shrink-0">Paper</span>
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-mono text-[#5F6662] dark:text-[#94A09F] uppercase truncate min-w-0">
                  {bgColor}
                </span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => onBgColorChange(e.target.value)}
                  className="w-7 h-7 shrink-0 rounded border-0 bg-transparent cursor-pointer p-0"
                  aria-label="QR background color"
                />
              </span>
            </label>
          </div>

          {(fgColor.toLowerCase() !== '#1f2421' || bgColor.toLowerCase() !== '#ffffff') && (
            <button
              type="button"
              onClick={() => {
                onFgColorChange('#1F2421');
                onBgColorChange('#FFFFFF');
              }}
              className="text-xs text-[#5F6662] dark:text-[#94A09F] hover:text-[#1E6B6B] dark:hover:text-[#4CA6A6] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset ink colors
            </button>
          )}

          {/* Quiet Zone */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
                Quiet Zone Margin
              </span>
              <InfoTooltip
                align="left"
                text="Blank border around QR modules. Standard (4 modules) ensures reliable scanning on curved or textured stickers."
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#F5F4F0] dark:bg-[#141818] border border-[#E2DFD7] dark:border-[#2C3535]">
              {(['compact', 'standard', 'wide'] as QuietZonePreset[]).map((preset) => {
                const active = quietZone === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onQuietZoneChange(preset)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-md text-xs sm:text-sm font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#FDFCFA] dark:bg-[#1C2222] text-[#1E6B6B] dark:text-[#4CA6A6] shadow-xs border border-[#E2DFD7] dark:border-[#2C3535]'
                        : 'text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* One-Click Actions */}
        <div className="pt-4 border-t border-[#E2DFD7] dark:border-[#2C3535] space-y-2.5">
          <button
            type="button"
            disabled={parsed.items.length === 0 || zipProgress.active}
            onClick={handleDownloadZip}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {zipProgress.active
                ? `Packaging ZIP (${zipProgress.done}/${zipProgress.total})…`
                : 'Download All as .ZIP'}
            </span>
          </button>

          {zipProgress.active && (
            <div className="w-full h-2 rounded-full bg-[#E2DFD7] dark:bg-[#2C3535] overflow-hidden">
              <div
                className="h-full bg-[#1E6B6B] dark:bg-[#4CA6A6] transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {zipError && (
            <p className="text-xs text-red-700 dark:text-red-400">{zipError}</p>
          )}

          <button
            type="button"
            disabled={parsed.items.length === 0}
            onClick={() => onSendToPrintSheet(parsed.items)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-medium border border-[#1E6B6B] dark:border-[#4CA6A6] text-[#1E6B6B] dark:text-[#4CA6A6] hover:bg-[#E6F2F2] dark:hover:bg-[#1E3030] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Send to A4 Print Sheet</span>
          </button>
        </div>
      </section>

      {/* Right Column: Live Preview Grid */}
      <section className="lg:col-span-7 min-w-0 w-full max-w-full bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535] rounded-xl p-4 sm:p-6 flex flex-col h-full">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-[#1F2421] dark:text-[#E8ECEB]">
            Live Batch Preview
          </h2>
          <span className="text-xs text-[#5F6662] dark:text-[#94A09F] tabular-nums">
            1000 × 1000 px PNG output
          </span>
        </div>

        {parsed.items.length === 0 ? (
          <div className="flex-1 min-h-[320px] rounded-xl border border-dashed border-[#E2DFD7] dark:border-[#2C3535] flex flex-col items-center justify-center p-6 text-center space-y-3">
            <p className="text-sm font-medium text-[#1F2421] dark:text-[#E8ECEB]">
              No QR items in batch yet
            </p>
            <p className="text-xs text-[#5F6662] dark:text-[#94A09F] max-w-xs">
              Paste URLs or label pairs on the left, upload a CSV, or load the 5-table cafe sample.
            </p>
            <button
              type="button"
              onClick={() => onRawInputChange(SAMPLE_TABLES_INPUT)}
              className="min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium bg-[#E6F2F2] dark:bg-[#1E3030] text-[#1E6B6B] dark:text-[#4CA6A6] cursor-pointer"
            >
              Sample (5)
            </button>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3 content-start max-h-[680px] overflow-y-auto pr-1">
            {parsed.items.map((item) => (
              <div
                key={`${item.index}-${item.content}`}
                className="min-w-0 w-full rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] p-2.5 flex flex-col items-center gap-2 overflow-hidden"
                style={{ backgroundColor: bgColor }}
              >
                <QrPreviewImage
                  value={item.content}
                  darkColor={fgColor}
                  lightColor={bgColor}
                  margin={marginModules}
                  size={220}
                  alt={`QR code for ${item.label}`}
                  className="w-full h-auto rounded"
                />
                {showLabelBelow && (
                  <span
                    className="text-xs font-semibold text-center truncate w-full px-1"
                    style={{ color: fgColor }}
                    title={item.label}
                  >
                    {item.label}
                  </span>
                )}
                <span
                  className="text-[11px] font-mono truncate w-full text-center opacity-70"
                  style={{ color: fgColor }}
                  title={item.content}
                >
                  {item.content}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
