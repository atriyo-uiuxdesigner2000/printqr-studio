import QRCode from 'qrcode';
import {
  BulkItem,
  DpiUnit,
  ErrorCorrectionLevel,
  PayloadSafetyAnalysis,
  QuietZonePreset,
} from '../types/qr';

export const MAX_BULK_ITEMS = 100;

export const QUIET_ZONE_MODULES: Record<QuietZonePreset, number> = {
  compact: 2,
  standard: 4,
  wide: 6,
};

const SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'rebrand.ly',
  'cutt.ly',
  'shorturl.at',
  'rb.gy',
  'lnkd.in',
  'surl.li',
  'tiny.cc',
  'v.gd',
  'clck.ru',
]);

function stripCsvQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function parseBulkInput(raw: string): {
  items: BulkItem[];
  totalValidLines: number;
  truncated: boolean;
} {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { items: [], totalValidLines: 0, truncated: false };
  }

  // Skip optional CSV header row like "Label, Content" or "Name, URL"
  let startIdx = 0;
  if (/^"?(label|name|title|table|id)"?\s*,\s*"?(content|url|link|text|data|value)"?$/i.test(lines[0])) {
    startIdx = 1;
  }

  const validLines = lines.slice(startIdx);
  const totalValidLines = validLines.length;
  const truncated = totalValidLines > MAX_BULK_ITEMS;
  const sliced = validLines.slice(0, MAX_BULK_ITEMS);

  const items: BulkItem[] = sliced.map((line, idx) => {
    const commaIdx = line.indexOf(',');
    let label = `QR #${idx + 1}`;
    let hasExplicitLabel = false;
    let content = line;

    if (commaIdx > 0) {
      const left = stripCsvQuotes(line.slice(0, commaIdx));
      const right = stripCsvQuotes(line.slice(commaIdx + 1));
      const leftLooksLikeUri = /^(https?:\/\/|mailto:|tel:|geo:|WIFI:|BEGIN:)/i.test(left);

      if (!leftLooksLikeUri && left.length > 0 && right.length > 0) {
        label = left;
        hasExplicitLabel = true;
        content = right;
      } else {
        content = stripCsvQuotes(line);
      }
    } else {
      content = stripCsvQuotes(line);
    }

    return {
      id: `bulk-${idx}-${content.slice(0, 16)}`,
      label,
      hasExplicitLabel,
      content,
      index: idx + 1,
    };
  });

  return { items, totalValidLines, truncated };
}

export function calculateDpiPixels(size: number, unit: DpiUnit, dpi = 300): number {
  const safeSize = Number.isFinite(size) && size > 0 ? size : 1;
  if (unit === 'cm') {
    return Math.round((safeSize / 2.54) * dpi);
  }
  return Math.round(safeSize * dpi);
}

function formatIcsDate(localDateTime: string): string {
  if (!localDateTime) return '';
  const d = new Date(localDateTime);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `T${pad(d.getHours())}${pad(d.getMinutes())}00`
  );
}

export function buildEventPayload(params: {
  title: string;
  location: string;
  start: string;
  end: string;
}): string {
  const title = params.title.trim() || 'Store Opening Event';
  const location = params.location.trim();
  const dtStart = formatIcsDate(params.start);
  const dtEnd = formatIcsDate(params.end);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    `SUMMARY:${title}`,
  ];
  if (location) lines.push(`LOCATION:${location}`);
  if (dtStart) lines.push(`DTSTART:${dtStart}`);
  if (dtEnd) lines.push(`DTEND:${dtEnd}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\n');
}

export function buildMapsPayload(mode: 'url' | 'coords', url: string, lat: string, lng: string): string {
  if (mode === 'url') {
    const clean = url.trim();
    return clean || 'https://maps.google.com/?q=37.7749,-122.4194';
  }
  const safeLat = lat.trim() || '37.7749';
  const safeLng = lng.trim() || '-122.4194';
  return `https://maps.google.com/?q=${encodeURIComponent(`${safeLat},${safeLng}`)}`;
}

export function buildEmailPayload(address: string, subject: string, body: string): string {
  const to = address.trim() || 'hello@example.com';
  const query: string[] = [];
  if (subject.trim()) query.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) query.push(`body=${encodeURIComponent(body.trim())}`);
  return query.length > 0 ? `mailto:${to}?${query.join('&')}` : `mailto:${to}`;
}

export interface QrRenderOptions {
  darkColor?: string;
  lightColor?: string;
  margin?: number;
  errorCorrectionLevel?: ErrorCorrectionLevel;
  width?: number;
}

export async function generateQrDataUrl(text: string, opts: QrRenderOptions = {}): Promise<string> {
  const safeText = text.trim() || 'https://printqrstudio.local';
  return QRCode.toDataURL(safeText, {
    width: opts.width ?? 360,
    margin: opts.margin ?? 4,
    errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
    color: {
      dark: opts.darkColor ?? '#1F2421',
      light: opts.lightColor ?? '#FFFFFF',
    },
  });
}

export async function generateQrSvgString(text: string, opts: QrRenderOptions = {}): Promise<string> {
  const safeText = text.trim() || 'https://printqrstudio.local';
  return QRCode.toString(safeText, {
    type: 'svg',
    width: opts.width ?? 591,
    margin: opts.margin ?? 4,
    errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
    color: {
      dark: opts.darkColor ?? '#1F2421',
      light: opts.lightColor ?? '#FFFFFF',
    },
  });
}

export async function renderQrPngBlob(
  text: string,
  label: string,
  includeLabel: boolean,
  opts: QrRenderOptions = {}
): Promise<Blob> {
  const qrSize = opts.width ?? 1000;
  const lightColor = opts.lightColor ?? '#FFFFFF';
  const darkColor = opts.darkColor ?? '#1F2421';

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, text.trim() || ' ', {
    width: qrSize,
    margin: opts.margin ?? 4,
    errorCorrectionLevel: opts.errorCorrectionLevel ?? 'M',
    color: {
      dark: darkColor,
      light: lightColor,
    },
  });

  const labelHeight = includeLabel && label.trim() ? Math.round(qrSize * 0.14) : 0;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = qrSize;
  outCanvas.height = qrSize + labelHeight;

  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas 2D context');
  }

  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  ctx.drawImage(qrCanvas, 0, 0, qrSize, qrSize);

  if (labelHeight > 0) {
    ctx.fillStyle = darkColor;
    const fontSize = Math.max(24, Math.round(qrSize * 0.052));
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Truncate label cleanly if unusually long
    let display = label.trim();
    const maxTextWidth = qrSize * 0.88;
    while (ctx.measureText(display).width > maxTextWidth && display.length > 3) {
      display = `${display.slice(0, -2)}…`;
    }
    ctx.fillText(display, qrSize / 2, qrSize + labelHeight * 0.42);
  }

  return new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob'));
    }, 'image/png');
  });
}

export function sanitizeFilename(name: string, fallback: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function analyzePayloadSafety(payload: string): PayloadSafetyAnalysis {
  const trimmed = payload.trim();

  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return {
      kind: 'url',
      kindLabel: 'Unsafe Script URI',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: true,
      hostname: null,
    };
  }

  if (/^BEGIN:(VCALENDAR|VEVENT)/i.test(trimmed)) {
    return {
      kind: 'event',
      kindLabel: 'Calendar Event (.ics)',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: false,
      hostname: null,
    };
  }

  if (/^mailto:/i.test(trimmed)) {
    return {
      kind: 'email',
      kindLabel: 'Pre-filled Email',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: false,
      hostname: null,
    };
  }

  if (/^tel:/i.test(trimmed)) {
    return {
      kind: 'phone',
      kindLabel: 'Phone Number',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: false,
      hostname: null,
    };
  }

  if (/^WIFI:/i.test(trimmed)) {
    return {
      kind: 'wifi',
      kindLabel: 'Wi-Fi Credentials',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: false,
      hostname: null,
    };
  }

  if (/^geo:/i.test(trimmed)) {
    return {
      kind: 'maps',
      kindLabel: 'Geographic Pin',
      isHttps: false,
      isHttp: false,
      isShortener: false,
      isSuspiciousScheme: false,
      hostname: null,
    };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    let hostname: string | null = null;
    let isShortener = false;
    try {
      const parsed = new URL(trimmed);
      hostname = parsed.hostname.toLowerCase();
      const bareHost = hostname.replace(/^www\./, '');
      isShortener = SHORTENER_DOMAINS.has(bareHost);
    } catch {
      hostname = null;
    }

    const isHttps = /^https:\/\//i.test(trimmed);
    const isHttp = /^http:\/\//i.test(trimmed);
    const isMaps =
      hostname !== null &&
      (hostname.includes('maps.google.') ||
        hostname === 'maps.app.goo.gl' ||
        hostname === 'goo.gl');

    return {
      kind: isMaps ? 'maps' : 'url',
      kindLabel: isMaps ? 'Google Maps Link' : 'Web URL',
      isHttps,
      isHttp,
      isShortener,
      isSuspiciousScheme: false,
      hostname,
    };
  }

  return {
    kind: 'text',
    kindLabel: 'Plain Text',
    isHttps: false,
    isHttp: false,
    isShortener: false,
    isSuspiciousScheme: false,
    hostname: null,
  };
}
