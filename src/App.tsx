import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Lock, Moon, Printer, QrCode, ShieldCheck, Sun } from 'lucide-react';
import { AdSlot } from './components/AdSlot';
import { BulkQrTab } from './components/BulkQrTab';
import { FaqAccordion } from './components/FaqAccordion';
import { PrintStudioTab } from './components/PrintStudioTab';
import { QrVerifierTab } from './components/QrVerifierTab';
import {
  BulkItem,
  BusinessContentType,
  PrintLayoutMode,
  QuietZonePreset,
  SavedPrintSettings,
  StudioTab,
} from './types/qr';
import { parseBulkInput } from './utils/qrEngine';
import { safeGetStorage, safeSetStorage } from './utils/storage';

const THEME_STORAGE_KEY = 'printqr_theme';
const PRINT_SETTINGS_KEY = 'printqr_print_settings';

const DEFAULT_PRINT_SETTINGS: SavedPrintSettings = {
  stickersPerPage: 6,
  showCutLines: true,
  stickerCta: 'Scan for Menu',
  dpiSize: 5,
  dpiUnit: 'cm',
  dpiMargin: 4,
  dpiEcc: 'M',
  tentHeadline: 'Scan to View Menu',
  tentSubtitle: 'Point your phone camera at the code below',
  tentFooter: 'Thank you for visiting',
};

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = safeGetStorage<'light' | 'dark'>(THEME_STORAGE_KEY, 'light');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('bulk');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const privacyRef = useRef<HTMLDivElement>(null);

  // Shared Bulk State (synced to Tab 2 on demand)
  const [bulkRawInput, setBulkRawInput] = useState<string>(
    `Table 1, https://cafe-studio.example/menu?table=1\nTable 2, https://cafe-studio.example/menu?table=2\nTable 3, https://cafe-studio.example/menu?table=3`
  );
  const [showLabelBelow, setShowLabelBelow] = useState(true);
  const [fgColor, setFgColor] = useState('#1F2421');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [quietZone, setQuietZone] = useState<QuietZonePreset>('standard');

  // Print Studio State
  const [printContentType, setPrintContentType] = useState<BusinessContentType>('review');
  const [printLayoutMode, setPrintLayoutMode] = useState<PrintLayoutMode>('sheet');
  const [printSettings, setPrintSettings] = useState<SavedPrintSettings>(() => ({
    ...DEFAULT_PRINT_SETTINGS,
    ...safeGetStorage<Partial<SavedPrintSettings>>(PRINT_SETTINGS_KEY, {}),
  }));

  const bulkItems = useMemo(() => parseBulkInput(bulkRawInput).items, [bulkRawInput]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    safeSetStorage(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    safeSetStorage(PRINT_SETTINGS_KEY, printSettings);
  }, [printSettings]);

  useEffect(() => {
    if (!privacyOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (privacyRef.current && !privacyRef.current.contains(e.target as Node)) {
        setPrivacyOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [privacyOpen]);

  const handleSendToPrintSheet = (items: BulkItem[]) => {
    if (items.length === 0) return;
    setPrintContentType('bulk');
    setPrintLayoutMode('sheet');
    setActiveTab('print');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tabs: { id: StudioTab; label: string; icon: typeof Layers }[] = [
    { id: 'bulk', label: 'Bulk QR Generator', icon: Layers },
    { id: 'print', label: 'Print & 300 DPI Studio', icon: Printer },
    { id: 'verify', label: 'QR Safety Verifier', icon: ShieldCheck },
  ];

  return (
    <div className="w-full max-w-full min-h-[100dvh] flex flex-col bg-[#F5F4F0] dark:bg-[#141818] text-[#1F2421] dark:text-[#E8ECEB] overflow-x-hidden print:bg-white">
      {/* Single-Line Header */}
      <header className="no-print w-full border-b border-[#E2DFD7] dark:border-[#2C3535] bg-[#FDFCFA] dark:bg-[#1C2222]">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Brand Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818] flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1F2421] dark:text-[#E8ECEB] whitespace-nowrap truncate">
              PrintQR Studio
            </span>
          </div>

          {/* Right Utilities: Compact Privacy Pill + Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              ref={privacyRef}
              className="relative"
              onMouseEnter={() => setPrivacyOpen(true)}
              onMouseLeave={() => setPrivacyOpen(false)}
            >
              <button
                type="button"
                onClick={() => setPrivacyOpen((p) => !p)}
                aria-expanded={privacyOpen}
                className="min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-[#E6F2F2] dark:bg-[#1E3030] text-[#1E6B6B] dark:text-[#4CA6A6] border border-[#1E6B6B]/15 dark:border-[#4CA6A6]/25 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span className="sm:hidden">Local</span>
                <span className="hidden sm:inline">100% Local</span>
              </button>
              {privacyOpen && (
                <div
                  role="tooltip"
                  className="absolute right-0 top-full mt-2 z-50 w-64 max-w-[calc(100vw-2rem)] p-3 rounded-lg text-xs leading-relaxed bg-[#1F2421] dark:bg-[#242C2C] text-[#FDFCFA] dark:text-[#E8ECEB] border border-[#2C3535] shadow-md"
                >
                  Zero servers, zero uploads, zero watermarks. Every QR, ZIP pack, and scan runs privately inside your browser.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-10 h-10 rounded-lg border border-[#E2DFD7] dark:border-[#2C3535] bg-[#F5F4F0] dark:bg-[#141818] text-[#1F2421] dark:text-[#E8ECEB] hover:border-[#1E6B6B] dark:hover:border-[#4CA6A6] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 print:p-0 print:max-w-none">
        {/* Top AdSense-Safe Banner */}
        <AdSlot variant="top" />

        {/* 3 Workspace Segmented Tabs */}
        <nav
          aria-label="Studio Modes"
          className="no-print mb-6 grid grid-cols-1 sm:grid-cols-3 gap-2 w-full p-1.5 rounded-xl bg-[#FDFCFA] dark:bg-[#1C2222] border border-[#E2DFD7] dark:border-[#2C3535]"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full min-w-0 min-h-[42px] px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1E6B6B] dark:bg-[#4CA6A6] text-[#FDFCFA] dark:text-[#141818]'
                    : 'text-[#5F6662] dark:text-[#94A09F] hover:text-[#1F2421] dark:hover:text-[#E8ECEB] hover:bg-[#F5F4F0] dark:hover:bg-[#141818]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Workspace Panel */}
        {activeTab === 'bulk' && (
          <BulkQrTab
            rawInput={bulkRawInput}
            onRawInputChange={setBulkRawInput}
            showLabelBelow={showLabelBelow}
            onShowLabelBelowChange={setShowLabelBelow}
            fgColor={fgColor}
            onFgColorChange={setFgColor}
            bgColor={bgColor}
            onBgColorChange={setBgColor}
            quietZone={quietZone}
            onQuietZoneChange={setQuietZone}
            onSendToPrintSheet={handleSendToPrintSheet}
          />
        )}

        {activeTab === 'print' && (
          <PrintStudioTab
            bulkItems={bulkItems}
            fgColor={fgColor}
            bgColor={bgColor}
            contentType={printContentType}
            onContentTypeChange={setPrintContentType}
            layoutMode={printLayoutMode}
            onLayoutModeChange={setPrintLayoutMode}
            printSettings={printSettings}
            onPrintSettingsChange={setPrintSettings}
          />
        )}

        {activeTab === 'verify' && <QrVerifierTab />}

        {/* Below-the-Fold AdSense-Safe Banner */}
        <AdSlot variant="bottom" />

        {/* Collapsed-by-Default FAQ Accordion */}
        <FaqAccordion />
      </main>
    </div>
  );
}
