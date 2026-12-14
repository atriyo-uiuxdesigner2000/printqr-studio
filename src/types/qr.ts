export type StudioTab = 'bulk' | 'print' | 'verify';

export type QuietZonePreset = 'compact' | 'standard' | 'wide';

export type ErrorCorrectionLevel = 'M' | 'Q' | 'H';

export interface BulkItem {
  id: string;
  label: string;
  hasExplicitLabel: boolean;
  content: string;
  index: number;
}

export type BusinessContentType = 'event' | 'review' | 'maps' | 'email' | 'bulk';

export type PrintLayoutMode = 'sheet' | 'tent' | 'dpi';

export type StickersPerPage = 4 | 6 | 9 | 12;

export type DpiUnit = 'cm' | 'in';

export interface SavedPrintSettings {
  stickersPerPage: StickersPerPage;
  showCutLines: boolean;
  stickerCta: string;
  dpiSize: number;
  dpiUnit: DpiUnit;
  dpiMargin: number;
  dpiEcc: ErrorCorrectionLevel;
  tentHeadline: string;
  tentSubtitle: string;
  tentFooter: string;
}

export interface PayloadSafetyAnalysis {
  kind: 'url' | 'event' | 'email' | 'maps' | 'phone' | 'wifi' | 'text';
  kindLabel: string;
  isHttps: boolean;
  isHttp: boolean;
  isShortener: boolean;
  isSuspiciousScheme: boolean;
  hostname: string | null;
}
