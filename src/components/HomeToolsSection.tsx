import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Check,
  Plus,
  Ruler,
  Sun,
  Moon,
  Trash2,
  RotateCcw,
} from 'lucide-react';

interface HomeToolsSectionProps {
  hasPhoto: boolean;
  isDarkPhoto: boolean;
}

// PEAK_V358_WORLDTIME_12H
const WORLDTIME_FORMAT_KEY = "peak_worldtime_hour12_v1";
function readStoredHour12(): boolean {
  try {
    return window.localStorage.getItem(WORLDTIME_FORMAT_KEY) === "12h";
  } catch {
    return false;
  }
}
type ToolTab = 'converter' | 'worldtime';

interface UnitPairDef {
  id: string;
  group: string;
  fromLabel: string;
  fromShort: string;
  toLabel: string;
  toShort: string;
  defaultVal: string;
  toTarget: (v: number) => number;
  toSource: (v: number) => number;
}

const UNIT_PAIRS: UnitPairDef[] = [
  {
    id: 'temp-c-f',
    group: 'Temperature',
    fromLabel: 'Celsius',
    fromShort: '°C',
    toLabel: 'Fahrenheit',
    toShort: '°F',
    defaultVal: '22',
    toTarget: (c) => (c * 9) / 5 + 32,
    toSource: (f) => ((f - 32) * 5) / 9,
  },
  {
    id: 'wt-lb-kg',
    group: 'Weight',
    fromLabel: 'Pounds',
    fromShort: 'lb',
    toLabel: 'Kilograms',
    toShort: 'kg',
    defaultVal: '150',
    toTarget: (lb) => lb * 0.45359237,
    toSource: (kg) => kg / 0.45359237,
  },
  {
    id: 'wt-oz-g',
    group: 'Weight (kitchen)',
    fromLabel: 'Ounces',
    fromShort: 'oz',
    toLabel: 'Grams',
    toShort: 'g',
    defaultVal: '8',
    toTarget: (oz) => oz * 28.349523125,
    toSource: (g) => g / 28.349523125,
  },
  {
    id: 'vol-floz-ml',
    group: 'Volume (drinks)',
    fromLabel: 'Fluid oz (US)',
    fromShort: 'fl oz',
    toLabel: 'Milliliters',
    toShort: 'mL',
    defaultVal: '12',
    toTarget: (floz) => floz * 29.5735295625,
    toSource: (ml) => ml / 29.5735295625,
  },
  {
    id: 'vol-cup-ml',
    group: 'Volume (cups)',
    fromLabel: 'Cups (US)',
    fromShort: 'cup',
    toLabel: 'Milliliters',
    toShort: 'mL',
    defaultVal: '1',
    toTarget: (c) => c * 236.5882365,
    toSource: (ml) => ml / 236.5882365,
  },
  {
    id: 'vol-gal-l',
    group: 'Volume (large)',
    fromLabel: 'Gallons (US)',
    fromShort: 'gal',
    toLabel: 'Liters',
    toShort: 'L',
    defaultVal: '1',
    toTarget: (g) => g * 3.785411784,
    toSource: (l) => l / 3.785411784,
  },
  {
    id: 'len-in-cm',
    group: 'Length (short)',
    fromLabel: 'Inches',
    fromShort: 'in',
    toLabel: 'Centimeters',
    toShort: 'cm',
    defaultVal: '10',
    toTarget: (inch) => inch * 2.54,
    toSource: (cm) => cm / 2.54,
  },
  {
    id: 'len-ft-cm',
    group: 'Height',
    fromLabel: 'Feet',
    fromShort: 'ft',
    toLabel: 'Centimeters',
    toShort: 'cm',
    defaultVal: '5.8',
    toTarget: (ft) => ft * 30.48,
    toSource: (cm) => cm / 30.48,
  },
  {
    id: 'len-ft-m',
    group: 'Height / Length',
    fromLabel: 'Feet',
    fromShort: 'ft',
    toLabel: 'Meters',
    toShort: 'm',
    defaultVal: '6',
    toTarget: (ft) => ft * 0.3048,
    toSource: (m) => m / 0.3048,
  },
  {
    id: 'dist-mi-km',
    group: 'Distance',
    fromLabel: 'Miles',
    fromShort: 'mi',
    toLabel: 'Kilometers',
    toShort: 'km',
    defaultVal: '5',
    toTarget: (mi) => mi * 1.609344,
    toSource: (km) => km / 1.609344,
  },
  {
    id: 'spd-mph-kmh',
    group: 'Speed',
    fromLabel: 'Miles/hour',
    fromShort: 'mph',
    toLabel: 'km/hour',
    toShort: 'km/h',
    defaultVal: '60',
    toTarget: (mph) => mph * 1.609344,
    toSource: (kmh) => kmh / 1.609344,
  },
  {
    id: 'spn-tbsp-ml',
    group: 'Kitchen (tbsp)',
    fromLabel: 'Tablespoons',
    fromShort: 'tbsp',
    toLabel: 'Milliliters',
    toShort: 'mL',
    defaultVal: '1',
    toTarget: (tbsp) => tbsp * 14.78676478125,
    toSource: (ml) => ml / 14.78676478125,
  },
  {
    id: 'spn-tsp-ml',
    group: 'Kitchen (tsp)',
    fromLabel: 'Teaspoons',
    fromShort: 'tsp',
    toLabel: 'Milliliters',
    toShort: 'mL',
    defaultVal: '1',
    toTarget: (tsp) => tsp * 4.92892159375,
    toSource: (ml) => ml / 4.92892159375,
  },
  {
    id: 'area-sqft-m2',
    group: 'Area',
    fromLabel: 'Square feet',
    fromShort: 'sq ft',
    toLabel: 'Square meters',
    toShort: 'm²',
    defaultVal: '500',
    toTarget: (sqft) => sqft * 0.09290304,
    toSource: (m2) => m2 / 0.09290304,
  },
];

interface CityZone {
  id: string;
  city: string;
  tz: string;
}

const ALL_CITIES: CityZone[] = [
  { id: 'mnl', city: 'Manila', tz: 'Asia/Manila' },
  { id: 'nyc', city: 'New York', tz: 'America/New_York' },
  { id: 'lon', city: 'London', tz: 'Europe/London' },
  { id: 'lax', city: 'Los Angeles', tz: 'America/Los_Angeles' },
  { id: 'chi', city: 'Chicago', tz: 'America/Chicago' },
  { id: 'den', city: 'Denver', tz: 'America/Denver' },
  { id: 'tor', city: 'Toronto', tz: 'America/Toronto' },
  { id: 'van', city: 'Vancouver', tz: 'America/Vancouver' },
  { id: 'tyo', city: 'Tokyo', tz: 'Asia/Tokyo' },
  { id: 'sel', city: 'Seoul', tz: 'Asia/Seoul' },
  { id: 'sin', city: 'Singapore', tz: 'Asia/Singapore' },
  { id: 'hkg', city: 'Hong Kong', tz: 'Asia/Hong_Kong' },
  { id: 'tpe', city: 'Taipei', tz: 'Asia/Taipei' },
  { id: 'bkk', city: 'Bangkok', tz: 'Asia/Bangkok' },
  { id: 'jkt', city: 'Jakarta', tz: 'Asia/Jakarta' },
  { id: 'syd', city: 'Sydney', tz: 'Australia/Sydney' },
  { id: 'mel', city: 'Melbourne', tz: 'Australia/Melbourne' },
  { id: 'akl', city: 'Auckland', tz: 'Pacific/Auckland' },
  { id: 'dxb', city: 'Dubai', tz: 'Asia/Dubai' },
  { id: 'bom', city: 'Mumbai', tz: 'Asia/Kolkata' },
  { id: 'par', city: 'Paris', tz: 'Europe/Paris' },
  { id: 'ber', city: 'Berlin', tz: 'Europe/Berlin' },
  { id: 'ams', city: 'Amsterdam', tz: 'Europe/Amsterdam' },
  { id: 'mad', city: 'Madrid', tz: 'Europe/Madrid' },
  { id: 'zrh', city: 'Zurich', tz: 'Europe/Zurich' },
  { id: 'dub', city: 'Dublin', tz: 'Europe/Dublin' },
  { id: 'sao', city: 'São Paulo', tz: 'America/Sao_Paulo' },
  { id: 'mex', city: 'Mexico City', tz: 'America/Mexico_City' },
  { id: 'hnl', city: 'Honolulu', tz: 'Pacific/Honolulu' },
  { id: 'jnb', city: 'Johannesburg', tz: 'Africa/Johannesburg' },
  { id: 'utc', city: 'UTC', tz: 'UTC' },
];

const TOOLS_PREFS_KEY = 'peak_home_tools_prefs_v1';
const WORLD_CLOCKS_KEY = 'peak_world_clocks_v1';

function loadToolsPrefs(): { open: boolean; tab: ToolTab; unitId: string } {
  try {
    const raw = JSON.parse(localStorage.getItem(TOOLS_PREFS_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        open: typeof raw.open === 'boolean' ? raw.open : true,
        tab: raw.tab === 'worldtime' ? 'worldtime' : 'converter',
        unitId: UNIT_PAIRS.some((u) => u.id === raw.unitId) ? raw.unitId : 'temp-c-f',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { open: true, tab: 'converter', unitId: 'temp-c-f' };
}

function getLocalZone(): CityZone {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const match = ALL_CITIES.find((c) => c.tz === tz);
    if (match) return match;
    const label = tz.split('/').pop()?.replace(/_/g, ' ') || 'Local';
    return { id: 'local', city: label, tz };
  } catch {
    return { id: 'utc', city: 'UTC', tz: 'UTC' };
  }
}

function loadSavedZones(): CityZone[] {
  try {
    const raw = JSON.parse(localStorage.getItem(WORLD_CLOCKS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length > 0) {
      const cleaned = raw.filter(
        (z): z is CityZone =>
          z && typeof z.id === 'string' && typeof z.city === 'string' && typeof z.tz === 'string'
      );
      if (cleaned.length > 0) return cleaned.slice(0, 8);
    }
  } catch {
    // ignore storage errors
  }
  const local = getLocalZone();
  const defaults = [
    local,
    ALL_CITIES.find((c) => c.tz === 'Asia/Manila')!,
    ALL_CITIES.find((c) => c.tz === 'America/New_York')!,
    ALL_CITIES.find((c) => c.tz === 'Europe/London')!,
  ];
  const seen = new Set<string>();
  return defaults.filter((c) => {
    if (!c || seen.has(c.tz)) return false;
    seen.add(c.tz);
    return true;
  });
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return String(Number(n.toFixed(4)));
}

function getHourInZone(date: Date, tz: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      hour12: readStoredHour12(),
    }).formatToParts(date);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    return h === 24 ? 0 : h;
  } catch {
    return date.getUTCHours();
  }
}

function formatTimeInZone(date: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat([], {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

function formatDayInZone(date: Date, tz: string): string {
  try {
    return new Intl.DateTimeFormat([], {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

function formatShortOffset(date: Date, tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

export function HomeToolsSection({ hasPhoto, isDarkPhoto }: HomeToolsSectionProps) {
  const initialPrefs = useMemo(() => loadToolsPrefs(), []);
  const [open, setOpen] = useState(initialPrefs.open);
  const [tab, setTab] = useState<ToolTab>(initialPrefs.tab);
  const [unitId, setUnitId] = useState(initialPrefs.unitId);
  const [swapped, setSwapped] = useState(false);
  const [inputVal, setInputVal] = useState(
    () => UNIT_PAIRS.find((u) => u.id === initialPrefs.unitId)?.defaultVal ?? '22'
  );
  const [copiedResult, setCopiedResult] = useState(false);

  // World Time Buddy state
  const [zones, setZones] = useState<CityZone[]>(loadSavedZones);
  const [cityPicker, setCityPicker] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clockFormatTick, setClockFormatTick] = useState(0);
  const use12Hour = clockFormatTick >= 0 ? readStoredHour12() : false;
  const [hourOffset, setHourOffset] = useState(0); // 0 = live current hour

  useEffect(() => {
    try {
      localStorage.setItem(TOOLS_PREFS_KEY, JSON.stringify({ open, tab, unitId }));
    } catch {
      // ignore storage errors
    }
  }, [open, tab, unitId]);

  useEffect(() => {
    try {
      localStorage.setItem(WORLD_CLOCKS_KEY, JSON.stringify(zones));
    } catch {
      // ignore storage errors
    }
  }, [zones]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const pair = UNIT_PAIRS.find((u) => u.id === unitId) ?? UNIT_PAIRS[0];
  const fromLabel = swapped ? pair.toLabel : pair.fromLabel;
  const fromShort = swapped ? pair.toShort : pair.fromShort;
  const toLabel = swapped ? pair.fromLabel : pair.toLabel;
  const toShort = swapped ? pair.fromShort : pair.toShort;

  const parsedInput = Number(inputVal);
  const convertedNum =
    inputVal.trim() === '' || Number.isNaN(parsedInput)
      ? NaN
      : swapped
        ? pair.toSource(parsedInput)
        : pair.toTarget(parsedInput);
  const resultText = Number.isFinite(convertedNum) ? formatNum(convertedNum) : '—';

  const heroHeadingClass = isDarkPhoto ? 'text-white' : 'text-[var(--vesper-text)]';
  const pillSurfaceClass = isDarkPhoto
    ? 'bg-slate-900/60 backdrop-blur-md border border-white/15'
    : hasPhoto
      ? 'bg-[var(--vesper-surface)]/80 backdrop-blur-md border border-[var(--vesper-border)]/75'
      : '';

  const baseDate = new Date(nowMs);
  const selectedDate = new Date(nowMs + hourOffset * 3600000);
  // Build 24 hours starting at local midnight of baseDate
  const dayStartMs = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
  const currentLocalHour = baseDate.getHours();
  const activeHourIndex = ((currentLocalHour + hourOffset) % 24 + 24) % 24;

  const availableCities = ALL_CITIES.filter((c) => !zones.some((z) => z.tz === c.tz));

  const handleCopyResult = async () => {
    if (resultText === '—') return;
    try {
      await navigator.clipboard.writeText(`${resultText} ${toShort}`);
      setCopiedResult(true);
      window.setTimeout(() => setCopiedResult(false), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section aria-label="Home tools" className="space-y-3">
      {/* Header bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 ${
          hasPhoto ? `${pillSurfaceClass} px-3.5 py-2 rounded-[var(--vesper-radius-sm)]` : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <h2 className={`font-display font-semibold text-sm ${heroHeadingClass}`}>
            Tools
          </h2>
          {open && (
            <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-surface)]/85 border border-[var(--vesper-border)]">
              <button
                type="button"
                onClick={() => setTab('converter')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'converter'
                    ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                    : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <Ruler className="w-3 h-3" />
                Unit Converter
              </button>
              <button
                type="button"
                onClick={() => setTab('worldtime')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-[calc(var(--vesper-radius-sm)-2px)] flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tab === 'worldtime'
                    ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)]'
                    : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
                }`}
              >
                <Clock className="w-3 h-3" />
                World Time
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`text-xs flex items-center gap-1 cursor-pointer ${
            isDarkPhoto
              ? 'text-slate-200 hover:text-white'
              : 'text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)]'
          }`}
        >
          {open ? (
            <>
              Hide tools
              <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Show tools
              <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {/* Body card */}
      {open && (
        <div className="rounded-[var(--vesper-radius)] border border-[var(--vesper-border)] bg-[var(--vesper-surface)]/88 backdrop-blur-md p-4 sm:p-5 space-y-4">
          {tab === 'converter' ? (
            <div className="space-y-4">
              {/* Category chip grid */}
              <div className="flex flex-wrap gap-1.5">
                {UNIT_PAIRS.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setUnitId(u.id);
                      setSwapped(false);
                      setInputVal(u.defaultVal);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border cursor-pointer transition-colors ${
                      unitId === u.id
                        ? 'border-[var(--vesper-accent)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)]'
                        : 'border-[var(--vesper-border)] bg-[var(--vesper-canvas)]/70 text-[var(--vesper-text-muted)] hover:text-[var(--vesper-text)] hover:border-[var(--vesper-border-strong)]'
                    }`}
                  >
                    {u.fromShort} ↔ {u.toShort}
                  </button>
                ))}
              </div>

              {/* Converter inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--vesper-text-muted)] flex items-center justify-between">
                    <span>{fromLabel} ({fromShort})</span>
                    <span className="text-[10px] text-[var(--vesper-text-subtle)]">{pair.group}</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    placeholder="Enter value"
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] focus:border-[var(--vesper-accent)] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (Number.isFinite(convertedNum)) {
                      setInputVal(String(Number(convertedNum.toFixed(4))));
                    }
                    setSwapped((s) => !s);
                  }}
                  title="Swap units"
                  aria-label="Swap units"
                  className="p-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] hover:text-[var(--vesper-accent)] cursor-pointer justify-self-center"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--vesper-text-muted)]">
                    {toLabel} ({toShort})
                  </label>
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)]">
                    <span className="text-sm font-mono font-semibold tabular-nums truncate">
                      {resultText}{' '}
                      <span className="text-xs font-normal text-[var(--vesper-text-muted)]">{toShort}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyResult()}
                      title="Copy result"
                      aria-label="Copy converted result"
                      className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-muted)] cursor-pointer shrink-0"
                    >
                      {copiedResult ? (
                        <Check className="w-3.5 h-3.5 text-[var(--vesper-success)]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
                            {/* PEAK_V358_WT_TOGGLE_FINAL */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--vesper-text-muted)]">World Time format</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !use12Hour;
                    try { window.localStorage.setItem(WORLDTIME_FORMAT_KEY, next ? "12h" : "24h"); } catch {}
                    setClockFormatTick((n) => n + 1);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text)] cursor-pointer"
                >
                  {use12Hour ? "12-hour (AM/PM)" : "24-hour"}
                </button>
              </div>
{/* World Time Buddy toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Add city time zone"
                    value={cityPicker}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const found = ALL_CITIES.find((c) => c.tz === val);
                      if (found && zones.length < 8) {
                        setZones((prev) => [...prev, found]);
                      }
                      setCityPicker('');
                    }}
                    className="px-2.5 py-1.5 text-xs rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)] text-[var(--vesper-text)] cursor-pointer"
                  >
                    <option value="">+ Add city (max 8)</option>
                    {availableCities.map((c) => (
                      <option key={c.tz} value={c.tz}>
                        {c.city} ({formatShortOffset(baseDate, c.tz)})
                      </option>
                    ))}
                  </select>
                  {hourOffset !== 0 && (
                    <button
                      type="button"
                      onClick={() => setHourOffset(0)}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--vesper-radius-sm)] bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] hover:opacity-90 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Back to now
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[var(--vesper-text-muted)]">
                  Click any hour below to compare times across cities
                </p>
              </div>

              {/* 24-hour comparison grid */}
              <div className="space-y-2 overflow-x-auto vesper-scroll pb-1">
                {zones.map((z) => {
                  const selTime = formatTimeInZone(selectedDate, z.tz);
                  const selDay = formatDayInZone(selectedDate, z.tz);
                  const selHour = getHourInZone(selectedDate, z.tz);
                  const isDay = selHour >= 7 && selHour < 19;
                  return (
                    <div
                      key={z.tz}
                      className="min-w-[680px] grid grid-cols-[160px_1fr] items-center gap-3 p-2 rounded-[var(--vesper-radius-sm)] border border-[var(--vesper-border)] bg-[var(--vesper-canvas)]/75"
                    >
                      {/* City summary */}
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isDay ? (
                              <Sun className="w-3 h-3 text-[var(--vesper-warning)] shrink-0" />
                            ) : (
                              <Moon className="w-3 h-3 text-[var(--vesper-accent)] shrink-0" />
                            )}
                            <span className="text-xs font-semibold truncate">{z.city}</span>
                          </div>
                          <p className="text-[11px] font-mono tabular-nums text-[var(--vesper-text-muted)] truncate mt-0.5">
                            {selTime} · {selDay}
                          </p>
                          <p className="text-[10px] text-[var(--vesper-text-subtle)]">
                            {formatShortOffset(selectedDate, z.tz)}
                          </p>
                        </div>
                        {zones.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setZones((prev) => prev.filter((item) => item.tz !== z.tz))}
                            aria-label={`Remove ${z.city}`}
                            className="p-1 rounded hover:bg-[var(--vesper-surface-hover)] text-[var(--vesper-text-subtle)] hover:text-[var(--vesper-danger)] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {/* 24 clickable hour blocks */}
                      <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-0.5">
                        {Array.from({ length: 24 }, (_, idx) => {
                          const cellDate = new Date(dayStartMs + idx * 3600000);
                          const h = getHourInZone(cellDate, z.tz);
                          const dayCell = h >= 7 && h < 19;
                          const isSelected = idx === activeHourIndex;
                          const isNow = idx === currentLocalHour;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setHourOffset(idx - currentLocalHour)}
                              title={`${z.city}: ${h}:00 (${formatDayInZone(cellDate, z.tz)})`}
                              className={`h-8 text-[10px] font-mono tabular-nums rounded-[3px] flex items-center justify-center cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--vesper-accent)] text-[var(--vesper-accent-fg)] font-semibold ring-1 ring-[var(--vesper-accent)]'
                                  : isNow
                                    ? 'bg-[var(--vesper-accent-soft)] text-[var(--vesper-accent)] font-semibold'
                                    : dayCell
                                      ? 'bg-[var(--vesper-surface)] text-[var(--vesper-text)] hover:bg-[var(--vesper-surface-hover)]'
                                      : 'bg-[var(--vesper-chrome)]/75 text-[var(--vesper-text-subtle)] hover:bg-[var(--vesper-surface-hover)]'
                              }`}
                            >
                              {h}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {zones.length === 0 && (
                <p className="text-xs text-[var(--vesper-text-muted)] flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add a city above to start comparing time zones.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
