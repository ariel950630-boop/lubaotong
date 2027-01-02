const AIRPORT_TIMEZONES: Record<string, string> = {
  TPE: 'Asia/Taipei',
  TSA: 'Asia/Taipei',
  KHH: 'Asia/Taipei',
  RMQ: 'Asia/Taipei',
  CYI: 'Asia/Taipei',
  TNN: 'Asia/Taipei',
  TTT: 'Asia/Taipei',
  HUN: 'Asia/Taipei',
  MZG: 'Asia/Taipei',
  KNH: 'Asia/Taipei',
  LZN: 'Asia/Taipei',
  MFK: 'Asia/Taipei',
  NRT: 'Asia/Tokyo',
  HND: 'Asia/Tokyo',
  KIX: 'Asia/Tokyo',
  FUK: 'Asia/Tokyo',
  CTS: 'Asia/Tokyo',
  OKA: 'Asia/Tokyo',
  NGO: 'Asia/Tokyo',
  SDJ: 'Asia/Tokyo',
  ICN: 'Asia/Seoul',
  GMP: 'Asia/Seoul',
  PUS: 'Asia/Seoul',
  CJU: 'Asia/Seoul',
  HKG: 'Asia/Hong_Kong',
  MFM: 'Asia/Macau',
  BKK: 'Asia/Bangkok',
  DMK: 'Asia/Bangkok',
  CNX: 'Asia/Bangkok',
  HKT: 'Asia/Bangkok',
  SIN: 'Asia/Singapore',
  KUL: 'Asia/Kuala_Lumpur',
  PEN: 'Asia/Kuala_Lumpur',
  MNL: 'Asia/Manila',
  CEB: 'Asia/Manila',
  HAN: 'Asia/Ho_Chi_Minh',
  SGN: 'Asia/Ho_Chi_Minh',
  DAD: 'Asia/Ho_Chi_Minh',
  CGK: 'Asia/Jakarta',
  DPS: 'Asia/Makassar',
  PVG: 'Asia/Shanghai',
  SHA: 'Asia/Shanghai',
  PEK: 'Asia/Shanghai',
  PKX: 'Asia/Shanghai',
  CAN: 'Asia/Shanghai',
  SZX: 'Asia/Shanghai',
  LAX: 'America/Los_Angeles',
  SFO: 'America/Los_Angeles',
  SEA: 'America/Los_Angeles',
  YVR: 'America/Vancouver',
  JFK: 'America/New_York',
  EWR: 'America/New_York',
  YYZ: 'America/Toronto',
  LHR: 'Europe/London',
  CDG: 'Europe/Paris',
  FRA: 'Europe/Frankfurt',
  AMS: 'Europe/Amsterdam',
  VIE: 'Europe/Vienna',
  FCO: 'Europe/Rome',
  SYD: 'Australia/Sydney',
  MEL: 'Australia/Sydney',
  BNE: 'Australia/Brisbane',
  AKL: 'Pacific/Auckland',
};

export function getAirportTimezone(iata: string | undefined, fallbackTz = 'Asia/Taipei'): string {
  const code = (iata || '').trim().toUpperCase();
  return AIRPORT_TIMEZONES[code] || fallbackTz;
}

function getTimeZoneOffsetMinutes(utcDate: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(utcDate);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hour = get('hour') === 24 ? 0 : get('hour');
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return Math.round((asUtc - utcDate.getTime()) / 60000);
}

/**
 * Convert a local date (YYYY-MM-DD) + time (HH:mm) in the given airport's timezone
 * into an ISO-8601 string with explicit UTC offset (e.g. +08:00, +09:00).
 */
export function localDateTimeToAirportIso(
  dateStr: string,
  timeStr: string,
  airportCode: string | undefined,
  fallbackTz = 'Asia/Taipei'
): string {
  const tz = getAirportTimezone(airportCode, fallbackTz);
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcGuess = new Date(Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0));
  const offsetMin = getTimeZoneOffsetMinutes(utcGuess, tz);
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const offH = String(Math.floor(absMin / 60)).padStart(2, '0');
  const offM = String(absMin % 60).padStart(2, '0');
  const hhStr = String(hh || 0).padStart(2, '0');
  const mmStr = String(mm || 0).padStart(2, '0');
  return `${dateStr}T${hhStr}:${mmStr}:00${sign}${offH}:${offM}`;
}

/**
 * Format an ISO timestamp in the specified airport's local timezone as HH:mm.
 * Never shifts by the user's device timezone.
 */
export function formatTimeInAirportTz(
  value: string | undefined,
  airportCode: string | undefined,
  fallbackTz = 'Asia/Taipei'
): string {
  if (!value) return '—';
  const trimmed = value.trim();
  // If string has no timezone offset (legacy manual entry), read HH:mm directly
  if (!/[Zz]|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const m = trimmed.match(/T(\d{2}:\d{2})/);
    return m ? m[1] : '—';
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return '—';
  const tz = getAirportTimezone(airportCode, fallbackTz);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Format delay duration in minutes into readable Traditional Chinese:
 * e.g. 42 -> "42 分鐘", 80 -> "1 小時 20 分", 120 -> "2 小時".
 */
export function formatDelayDuration(totalMinutes: number | null | undefined): string {
  if (totalMinutes === null || totalMinutes === undefined || Number.isNaN(totalMinutes)) {
    return '';
  }
  const mins = Math.round(totalMinutes);
  if (mins <= 0) return '';
  if (mins < 60) return `${mins} 分鐘`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hours} 小時` : `${hours} 小時 ${rem} 分`;
}

