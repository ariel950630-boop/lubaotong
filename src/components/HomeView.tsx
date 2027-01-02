import React, { useEffect, useState } from 'react';
import {
  formatEvidenceTimestamp,
  formatTripDatesRange,
} from '../data/travelData';
import { getNoticeDeadlineInfo } from '../services/incidentService';
import { searchFlightSchedules } from '../services/tripService';
import {
  formatDelayDuration,
  formatTimeInAirportTz,
  localDateTimeToAirportIso,
} from '../utils/flightTime';
import {
  COVERAGE_CATEGORY_LABELS,
  type AppScreen,
  type AuthUser,
  type Companion,
  type CoverageItem,
  type CreateFlightInput,
  type CreateIncidentPreset,
  type CreateTripInput,
  type DailyCheckin,
  type DbEmergencyContact,
  type DbIncident,
  type Flight,
  type FlightScheduleOption,
  type FlightStatus,
  type PolicyCatalogData,
  type Trip,
  type UserPolicy,
  type UserSettings,
} from '../types';
import { AvatarImg } from './ResilientImage';
import { Icon } from './Icon';

function inferTimezoneFromDestination(destination: string): string | null {
  const d = destination.trim().toLowerCase();
  if (!d) return null;
  if (
    ['日本', '東京', '大阪', '京都', '沖繩', '北海道', '札幌', '福岡', '名古屋', '成田', '羽田'].some(
      (kw) => d.includes(kw)
    )
  ) {
    return 'Asia/Tokyo';
  }
  if (['韓國', '首爾', '釜山', '濟州', '仁川'].some((kw) => d.includes(kw))) {
    return 'Asia/Seoul';
  }
  if (['香港', '澳門'].some((kw) => d.includes(kw))) {
    return 'Asia/Hong_Kong';
  }
  if (['泰國', '曼谷', '清邁', '普吉'].some((kw) => d.includes(kw))) {
    return 'Asia/Bangkok';
  }
  if (d.includes('新加坡')) {
    return 'Asia/Singapore';
  }
  if (
    ['美國西岸', '美西', '洛杉磯', '舊金山', '西雅圖', '溫哥華'].some((kw) => d.includes(kw))
  ) {
    return 'America/Los_Angeles';
  }
  if (['英國', '倫敦'].some((kw) => d.includes(kw))) {
    return 'Europe/London';
  }
  if (['台灣', '臺灣', '台北', '臺北', '高雄', '台中', '台南', '澎湖', '金門'].some((kw) => d.includes(kw))) {
    return 'Asia/Taipei';
  }
  return null;
}

const COMMON_TRIP_TIMEZONES = [
  { tz: 'Asia/Tokyo', label: 'Asia/Tokyo（日本）' },
  { tz: 'Asia/Seoul', label: 'Asia/Seoul（韓國）' },
  { tz: 'Asia/Hong_Kong', label: 'Asia/Hong_Kong（香港）' },
  { tz: 'Asia/Bangkok', label: 'Asia/Bangkok（泰國）' },
  { tz: 'Asia/Singapore', label: 'Asia/Singapore（新加坡）' },
  { tz: 'America/Los_Angeles', label: 'America/Los_Angeles（美國西岸）' },
  { tz: 'Europe/London', label: 'Europe/London（英國）' },
  { tz: 'Asia/Taipei', label: 'Asia/Taipei（台灣）' },
];

const FLIGHT_LEG_OPTIONS = ['去程', '回程', '轉機'];

const TAIWAN_AIRPORTS = new Set([
  'TPE',
  'TSA',
  'KHH',
  'RMQ',
  'CYI',
  'TNN',
  'TTT',
  'HUN',
  'MZG',
  'KNH',
  'LZN',
  'MFK',
  'GNI',
  'KYD',
  'CMJ',
  'WOT',
]);

function isInboundToTaiwanFlight(f: Flight): boolean {
  const dep = (f.departureAirport || '').trim().toUpperCase();
  const arr = (f.arrivalAirport || '').trim().toUpperCase();
  if (!arr || !TAIWAN_AIRPORTS.has(arr)) return false;
  return !dep || !TAIWAN_AIRPORTS.has(dep);
}

function isTaiwanAirportFlight(f: Flight): boolean {
  const dep = (f.departureAirport || '').trim().toUpperCase();
  const arr = (f.arrivalAirport || '').trim().toUpperCase();
  return (Boolean(dep) && TAIWAN_AIRPORTS.has(dep)) || (Boolean(arr) && TAIWAN_AIRPORTS.has(arr));
}

const COMMON_AIRPORT_OPTIONS: Array<{ code: string; label: string }> = [
  { code: 'NRT', label: 'NRT 東京成田' },
  { code: 'HND', label: 'HND 東京羽田' },
  { code: 'KIX', label: 'KIX 大阪關西' },
  { code: 'OKA', label: 'OKA 沖繩那霸' },
  { code: 'CTS', label: 'CTS 札幌新千歲' },
  { code: 'FUK', label: 'FUK 福岡' },
  { code: 'ICN', label: 'ICN 首爾仁川' },
  { code: 'BKK', label: 'BKK 曼谷蘇凡納布' },
  { code: 'HKG', label: 'HKG 香港' },
  { code: 'SIN', label: 'SIN 新加坡' },
];

function inferDestinationAirportCode(destination: string): string {
  const d = destination.trim();
  if (!d) return 'NRT';
  if (/^[A-Za-z]{3}$/.test(d)) return d.toUpperCase();
  if (d.includes('羽田')) return 'HND';
  if (d.includes('東京') || d.includes('成田') || d.includes('日本')) return 'NRT';
  if (d.includes('大阪') || d.includes('關西') || d.includes('京都')) return 'KIX';
  if (d.includes('沖繩') || d.includes('那霸')) return 'OKA';
  if (d.includes('札幌') || d.includes('北海道')) return 'CTS';
  if (d.includes('福岡')) return 'FUK';
  if (d.includes('名古屋')) return 'NGO';
  if (d.includes('首爾') || d.includes('韓國') || d.includes('仁川')) return 'ICN';
  if (d.includes('釜山')) return 'PUS';
  if (d.includes('曼谷') || d.includes('泰國')) return 'BKK';
  if (d.includes('清邁')) return 'CNX';
  if (d.includes('香港')) return 'HKG';
  if (d.includes('澳門')) return 'MFM';
  if (d.includes('新加坡')) return 'SIN';
  if (d.includes('吉隆坡') || d.includes('馬來西亞')) return 'KUL';
  if (d.includes('胡志明') || d.includes('越南')) return 'SGN';
  if (d.includes('河內')) return 'HAN';
  if (d.includes('馬尼拉')) return 'MNL';
  if (d.includes('倫敦')) return 'LHR';
  if (d.includes('巴黎')) return 'CDG';
  if (d.includes('洛杉磯')) return 'LAX';
  if (d.includes('舊金山')) return 'SFO';
  if (d.includes('紐約')) return 'JFK';
  if (d.includes('雪梨')) return 'SYD';
  return 'NRT';
}

function resolveAirportInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[A-Za-z]{3}$/.test(trimmed)) return trimmed.toUpperCase();
  return inferDestinationAirportCode(trimmed);
}

function getTaipeiDateString(offsetDays = 0): string {
  const now = new Date();
  const base = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
  const [y, m, d] = base.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10);
}

function getFlightStatusBadgeClass(status: FlightStatus | null): string {
  switch (status) {
    case '延誤':
      return 'bg-warning-container text-on-warning-container';
    case '取消':
      return 'bg-emergency-container text-emergency';
    case '正常':
      return 'bg-secondary-container text-on-secondary-container';
    case '已落地':
    default:
      return 'bg-surface-container text-on-surface-variant';
  }
}

interface HomeViewProps {
  trip: Trip | null;
  flights: Flight[];
  primaryFlight: Flight | null;
  tripLoading: boolean;
  tripError: string | null;
  isAuthenticated: boolean;
  onRetryTrip: () => void;
  onCreateTrip: (input: CreateTripInput) => Promise<void>;
  onCreateFlight: (input: CreateFlightInput) => Promise<void>;
  onReportFlightIssue: (
    flight: Flight,
    issue: { status: '延誤' | '取消'; delayHours?: number }
  ) => Promise<void>;
  onSaveManualDepartureDelay: (flight: Flight, delayHours: number) => Promise<void>;
  onDeleteFlight: (flightId: string) => Promise<void>;
  onRefreshFlight: (flightId: string, silent?: boolean) => Promise<void>;
  delayHoursByFlightId: Record<string, number>;
  delayMetaByFlightId: Record<string, { delayMinutes: number; isEstimated: boolean }>;
  onJoinTripByCode: (code: string) => Promise<void>;
  authUser: AuthUser | null;
  userPolicy: UserPolicy | null;
  userPolicies: UserPolicy[];
  policyCatalog: PolicyCatalogData | null;
  emergencyContacts: DbEmergencyContact[];
  incidents: DbIncident[];
  onOpenIncident: (incidentId: string) => void;
  onCreateClaimFromFlight: (preset: CreateIncidentPreset) => void;
  dailyCheckins: DailyCheckin[];
  userSettings: UserSettings;
  companions: Companion[];
  coverageItems: CoverageItem[];
  onNavigate: (screen: AppScreen) => void;
  requireAuth: (reason: string, action: () => void) => void;
  onShowToast: (msg: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  trip,
  flights,
  primaryFlight,
  tripLoading,
  tripError,
  isAuthenticated,
  onRetryTrip,
  onCreateTrip,
  onCreateFlight,
  onReportFlightIssue,
  onSaveManualDepartureDelay,
  onDeleteFlight,
  onRefreshFlight,
  delayHoursByFlightId,
  delayMetaByFlightId,
  onJoinTripByCode,
  authUser,
  userPolicy,
  userPolicies,
  policyCatalog,
  emergencyContacts,
  incidents,
  onOpenIncident,
  onCreateClaimFromFlight,
  dailyCheckins,
  userSettings,
  companions,
  coverageItems,
  onNavigate,
  requireAuth,
  onShowToast,
}) => {
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showOfflineCardModal, setShowOfflineCardModal] = useState(false);
  const [showAddTripModal, setShowAddTripModal] = useState(false);
  const [showAddFlightModal, setShowAddFlightModal] = useState(false);

  const [tripDestination, setTripDestination] = useState('');
  const [tripStartDate, setTripStartDate] = useState('');
  const [tripEndDate, setTripEndDate] = useState('');
  const [tripTimezone, setTripTimezone] = useState('');
  const [tripSubmitting, setTripSubmitting] = useState(false);
  const [tripFormError, setTripFormError] = useState<string | null>(null);

  const [flightCode, setFlightCode] = useState('');
  const [flightLeg, setFlightLeg] = useState('去程');
  const [flightDate, setFlightDate] = useState('');
  const [departureAirport, setDepartureAirport] = useState('');
  const [arrivalAirport, setArrivalAirport] = useState('');
  const [scheduledDeparture, setScheduledDeparture] = useState('');
  const [scheduledArrival, setScheduledArrival] = useState('');
  const [flightSubmitting, setFlightSubmitting] = useState(false);
  const [flightFormError, setFlightFormError] = useState<string | null>(null);
  const [flightInputMode, setFlightInputMode] = useState<'search' | 'manual'>('search');
  const [searchFlightNo, setSearchFlightNo] = useState('');
  const [searchResults, setSearchResults] = useState<FlightScheduleOption[]>([]);
  const [searchingSchedules, setSearchingSchedules] = useState(false);
  const [hasSearchedSchedules, setHasSearchedSchedules] = useState(false);
  const [searchScheduleError, setSearchScheduleError] = useState<string | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<FlightScheduleOption | null>(null);
  const [deletingFlightId, setDeletingFlightId] = useState<string | null>(null);
  const [refreshingFlightId, setRefreshingFlightId] = useState<string | null>(null);
  const [reportingFlight, setReportingFlight] = useState<Flight | null>(null);
  const [reportStatus, setReportStatus] = useState<'延誤' | '取消'>('延誤');
  const [reportDelayHours, setReportDelayHours] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [manualDepDelayFlight, setManualDepDelayFlight] = useState<Flight | null>(null);
  const [manualDepDelayHours, setManualDepDelayHours] = useState('');
  const [manualDepDelaySubmitting, setManualDepDelaySubmitting] = useState(false);
  const [manualDepDelayError, setManualDepDelayError] = useState<string | null>(null);
  const [infoFlight, setInfoFlight] = useState<Flight | null>(null);

  const todayTaipei = getTaipeiDateString(0);
  const yesterdayTaipei = getTaipeiDateString(-1);
  const tomorrowTaipei = getTaipeiDateString(1);

  // Auto-refresh today's flights every 10 minutes while the app is open
  useEffect(() => {
    if (!isAuthenticated || flights.length === 0) return;
    const todayFlights = flights.filter((f) => f.flightDate === todayTaipei);
    if (todayFlights.length === 0) return;

    const timer = setInterval(() => {
      todayFlights.forEach((f) => {
        void onRefreshFlight(f.id, true).catch(() => {});
      });
    }, 10 * 60 * 1000);

    return () => clearInterval(timer);
  }, [flights, isAuthenticated, onRefreshFlight, todayTaipei]);

  const [joinCode, setJoinCode] = useState('');
  const [joiningTrip, setJoiningTrip] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const coveredCount = coverageItems.filter((c) => c.covered).length;

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinCode.trim();
    if (!trimmed) {
      setJoinError('請輸入旅程邀請碼');
      return;
    }
    setJoiningTrip(true);
    setJoinError(null);
    try {
      await onJoinTripByCode(trimmed);
      setJoinCode('');
      setShowInviteModal(false);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : '加入旅程失敗，請確認邀請碼');
    } finally {
      setJoiningTrip(false);
    }
  };

  const openAddTripModal = () => {
    requireAuth('登入後即可新增與管理你的旅程。', () => {
      setTripFormError(null);
      setShowAddTripModal(true);
    });
  };

  const applyFlightSearchDefaultsForLeg = (leg: string) => {
    if (!trip) return;
    const destCode = inferDestinationAirportCode(trip.destination);
    setFlightLeg(leg);
    setSelectedSchedule(null);
    setSearchResults([]);
    setHasSearchedSchedules(false);
    setSearchScheduleError(null);
    if (leg === '回程') {
      setFlightDate(trip.endDate || trip.startDate);
      setDepartureAirport(destCode);
      setArrivalAirport('TPE');
    } else {
      setFlightDate(trip.startDate);
      setDepartureAirport('TPE');
      setArrivalAirport(destCode);
    }
  };

  const openAddFlightModal = () => {
    if (!trip) return;
    setFlightFormError(null);
    setFlightInputMode('search');
    setFlightCode('');
    setSearchFlightNo('');
    setScheduledDeparture('');
    setScheduledArrival('');
    applyFlightSearchDefaultsForLeg('去程');
    setShowAddFlightModal(true);
  };

  const handleSearchSchedules = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!flightDate) {
      setSearchScheduleError('請選擇出發日期');
      return;
    }
    const resolvedFrom = resolveAirportInput(departureAirport);
    const resolvedTo = resolveAirportInput(arrivalAirport);
    const trimmedFlightNo = searchFlightNo.trim().toUpperCase();
    if (!resolvedTo && !trimmedFlightNo) {
      setSearchScheduleError('請至少輸入目的地機場／城市或航班號碼');
      return;
    }
    setSearchingSchedules(true);
    setSearchScheduleError(null);
    setSelectedSchedule(null);
    try {
      const list = await searchFlightSchedules({
        date: flightDate,
        from: resolvedFrom || undefined,
        to: resolvedTo || undefined,
        flightNo: trimmedFlightNo || undefined,
      });
      setSearchResults(list);
      setHasSearchedSchedules(true);
    } catch (err) {
      setSearchScheduleError(
        err instanceof Error ? err.message : '搜尋班表失敗，請稍後再試'
      );
      setSearchResults([]);
      setHasSearchedSchedules(true);
    } finally {
      setSearchingSchedules(false);
    }
  };

  const handleSelectSchedule = (item: FlightScheduleOption) => {
    setSelectedSchedule(item);
    setFlightCode(item.flightNo);
    setDepartureAirport(item.departureAirport);
    setArrivalAirport(item.arrivalAirport);
    setScheduledDeparture(item.scheduledDeparture);
    setScheduledArrival(item.scheduledArrival);
    setFlightFormError(null);
  };

  const handleTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripDestination.trim() || !tripStartDate || !tripEndDate) {
      setTripFormError('請填寫目的地與出發／回程日期');
      return;
    }
    if (!tripTimezone.trim()) {
      setTripFormError('請選擇或輸入目的地時區');
      return;
    }
    if (tripEndDate < tripStartDate) {
      setTripFormError('回程日期不能早於出發日期');
      return;
    }
    setTripSubmitting(true);
    setTripFormError(null);
    try {
      await onCreateTrip({
        destination: tripDestination.trim(),
        startDate: tripStartDate,
        endDate: tripEndDate,
        timezone: tripTimezone.trim(),
      });
      setTripDestination('');
      setTripStartDate('');
      setTripEndDate('');
      setTripTimezone('');
      setShowAddTripModal(false);
    } catch (err) {
      setTripFormError(err instanceof Error ? err.message : '新增旅程失敗，請稍後再試');
    } finally {
      setTripSubmitting(false);
    }
  };

  const handleFlightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip) return;
    if (!flightCode.trim() || !flightDate) {
      setFlightFormError('請填寫班機號碼與日期');
      return;
    }
    setFlightSubmitting(true);
    setFlightFormError(null);
    try {
      const resolvedDepAirport =
        resolveAirportInput(departureAirport) || departureAirport.trim().toUpperCase();
      const resolvedArrAirport =
        resolveAirportInput(arrivalAirport) || arrivalAirport.trim().toUpperCase();
      const depValue = scheduledDeparture.includes('T')
        ? scheduledDeparture
        : scheduledDeparture
          ? localDateTimeToAirportIso(
              flightDate,
              scheduledDeparture,
              resolvedDepAirport,
              trip.timezone
            )
          : '';
      const arrValue = scheduledArrival.includes('T')
        ? scheduledArrival
        : scheduledArrival
          ? localDateTimeToAirportIso(
              flightDate,
              scheduledArrival,
              resolvedArrAirport,
              trip.timezone
            )
          : '';
      await onCreateFlight({
        tripId: trip.id,
        flightCode: flightCode.trim(),
        leg: flightLeg,
        flightDate,
        departureAirport: resolvedDepAirport,
        arrivalAirport: resolvedArrAirport,
        scheduledDeparture: depValue,
        scheduledArrival: arrValue,
      });
      setFlightCode('');
      setDepartureAirport('');
      setArrivalAirport('');
      setScheduledDeparture('');
      setScheduledArrival('');
      setSelectedSchedule(null);
      setSearchResults([]);
      setHasSearchedSchedules(false);
      setShowAddFlightModal(false);
    } catch (err) {
      setFlightFormError(err instanceof Error ? err.message : '新增航班失敗，請稍後再試');
    } finally {
      setFlightSubmitting(false);
    }
  };

  const openReportFlightModal = (flight: Flight) => {
    setReportingFlight(flight);
    setReportStatus(flight.status === '取消' ? '取消' : '延誤');
    const existingDelay = getFlightDelayHours(flight);
    setReportDelayHours(existingDelay && existingDelay > 0 ? String(existingDelay) : '');
    setReportError(null);
  };

  const handleReportFlightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingFlight) return;
    let parsedDelay: number | undefined;
    if (reportStatus === '延誤') {
      const n = Number(reportDelayHours.trim());
      if (!reportDelayHours.trim() || Number.isNaN(n) || n <= 0) {
        setReportError('請輸入大於 0 的延誤時數');
        return;
      }
      parsedDelay = Math.round(n * 10) / 10;
    }
    setReportSubmitting(true);
    setReportError(null);
    try {
      await onReportFlightIssue(reportingFlight, {
        status: reportStatus,
        delayHours: parsedDelay,
      });
      setReportingFlight(null);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : '回報航班狀態失敗');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleManualRefreshFlight = async (flightId: string) => {
    setRefreshingFlightId(flightId);
    try {
      await onRefreshFlight(flightId, false);
    } catch {
      // Toast already handled by parent
    } finally {
      setRefreshingFlightId(null);
    }
  };

  const handleDeleteFlightClick = async (flight: Flight) => {
    if (!window.confirm(`確定要刪除航班「${flight.flightCode}」嗎？`)) return;
    setDeletingFlightId(flight.id);
    try {
      await onDeleteFlight(flight.id);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '刪除航班失敗');
    } finally {
      setDeletingFlightId(null);
    }
  };

  const openManualDepDelayModal = (flight: Flight) => {
    setManualDepDelayFlight(flight);
    const existingDepHours = getFlightDepartureDelayHours(flight);
    setManualDepDelayHours(existingDepHours && existingDepHours > 0 ? String(existingDepHours) : '');
    setManualDepDelayError(null);
  };

  const handleManualDepDelaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDepDelayFlight) return;
    const n = Number(manualDepDelayHours.trim());
    if (!manualDepDelayHours.trim() || Number.isNaN(n) || n <= 0) {
      setManualDepDelayError('請輸入大於 0 的起飛延誤時數');
      return;
    }
    setManualDepDelaySubmitting(true);
    setManualDepDelayError(null);
    try {
      await onSaveManualDepartureDelay(manualDepDelayFlight, Math.round(n * 10) / 10);
      setManualDepDelayFlight(null);
    } catch (err) {
      setManualDepDelayError(err instanceof Error ? err.message : '儲存起飛延誤時數失敗');
    } finally {
      setManualDepDelaySubmitting(false);
    }
  };

  const getFlightDepartureDelayMinutes = (f: Flight): number | null => {
    if (f.actualDeparture && f.scheduledDeparture) {
      const diff =
        (new Date(f.actualDeparture).getTime() - new Date(f.scheduledDeparture).getTime()) /
        60000;
      if (!Number.isNaN(diff) && diff > 0) {
        return Math.round(diff);
      }
    }
    return null;
  };

  const getFlightDepartureDelayHours = (f: Flight): number | null => {
    const mins = getFlightDepartureDelayMinutes(f);
    return mins !== null ? Math.round((mins / 60) * 10) / 10 : null;
  };

  const getFlightArrivalDelayMinutes = (f: Flight): number | null => {
    if (f.actualArrival && f.scheduledArrival) {
      const diff =
        (new Date(f.actualArrival).getTime() - new Date(f.scheduledArrival).getTime()) / 60000;
      if (!Number.isNaN(diff) && diff > 0) {
        return Math.round(diff);
      }
    }
    if (delayMetaByFlightId[f.id]?.delayMinutes !== undefined) {
      return delayMetaByFlightId[f.id].delayMinutes;
    }
    if (delayHoursByFlightId[f.id] !== undefined) {
      return Math.round(delayHoursByFlightId[f.id] * 60);
    }
    return null;
  };

  const getFlightDelayMinutes = (f: Flight): number | null => {
    if (isInboundToTaiwanFlight(f)) {
      return getFlightArrivalDelayMinutes(f);
    }
    const depMins = getFlightDepartureDelayMinutes(f);
    if (depMins !== null) return depMins;
    if (delayMetaByFlightId[f.id]?.delayMinutes !== undefined) {
      return delayMetaByFlightId[f.id].delayMinutes;
    }
    if (delayHoursByFlightId[f.id] !== undefined) {
      return Math.round(delayHoursByFlightId[f.id] * 60);
    }
    return null;
  };

  const getFlightDelayHours = (f: Flight): number | null => {
    const mins = getFlightDelayMinutes(f);
    return mins !== null ? Math.round((mins / 60) * 10) / 10 : null;
  };

  const getFlightBestDelayPolicyAlert = (f: Flight) => {
    const inboundTaiwan = isInboundToTaiwanFlight(f);
    const depDelayMinutes = getFlightDepartureDelayMinutes(f);
    const depDelayHours =
      depDelayMinutes !== null ? Math.round((depDelayMinutes / 60) * 10) / 10 : null;

    if (inboundTaiwan && depDelayHours === null && f.status !== '取消') {
      return null;
    }

    if (!inboundTaiwan && f.status !== '延誤' && f.status !== '取消') {
      return null;
    }

    const effectiveHours = inboundTaiwan ? depDelayHours : getFlightDelayHours(f);
    const effectiveMinutes = inboundTaiwan ? depDelayMinutes : getFlightDelayMinutes(f);

    let best: {
      userPolicyId: string;
      policyShortName: string;
      thresholdHours: number | null;
      thresholdMinutes: number | null;
      meetsThreshold: boolean;
      delayHours: number | null;
      delayMinutes: number | null;
    } | null = null;

    for (const up of userPolicies) {
      const productId = up.tiiProductId || up.planId;
      const catalogPolicy = policyCatalog?.policies.find(
        (p) => p.tii_product_id === productId
      );
      const delayCov = catalogPolicy?.coverages.find((c) => c.item.includes('班機延誤'));
      if (!delayCov) continue;

      const thresholdHours = delayCov.threshold_hours ?? null;
      const thresholdMinutes =
        thresholdHours !== null ? Math.round(thresholdHours * 60) : null;
      const meetsThreshold =
        f.status === '取消' ||
        thresholdMinutes === null ||
        (effectiveMinutes !== null && effectiveMinutes >= thresholdMinutes);

      const candidate = {
        userPolicyId: up.id,
        policyShortName: up.insurerDisplay || up.insurerName || up.planName || '旅平險',
        thresholdHours,
        thresholdMinutes,
        meetsThreshold,
        delayHours: effectiveHours,
        delayMinutes: effectiveMinutes,
      };

      if (
        !best ||
        (candidate.thresholdMinutes ?? 0) < (best.thresholdMinutes ?? Number.MAX_SAFE_INTEGER)
      ) {
        best = candidate;
      }
    }

    return best;
  };

  const notifications = (() => {
    if (!isAuthenticated) return [];
    const list: Array<{
      id: string;
      title: string;
      body: string;
      time: string;
      unread: boolean;
      onClick: () => void;
    }> = [];

    const tz = trip?.timezone || 'Asia/Taipei';
    const todayInTz = new Date().toLocaleDateString('en-CA', { timeZone: tz });
    const nowTimeInTz = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());

    // 1. 旅程期間、已過提醒時間、今天還沒回報平安
    if (
      trip &&
      todayInTz >= trip.startDate &&
      todayInTz <= trip.endDate &&
      userSettings.reminderFrequency !== 'off' &&
      nowTimeInTz >= (userSettings.reminderTime || '20:00') &&
      !dailyCheckins.some(
        (c) => c.date === todayInTz && (!c.userId || c.userId === authUser?.id)
      )
    ) {
      const id = `checkin-${todayInTz}`;
      list.push({
        id,
        title: '今天還沒回報平安',
        body: '點擊前往每日關懷完成今天的平安回報',
        time: userSettings.reminderTime || '20:00',
        unread: !readNotifIds.includes(id),
        onClick: () => {
          setShowNotifModal(false);
          onNavigate('daily-checkin');
        },
      });
    }

    // 2. 理賠案件「準備中」、通知期限在 3 天內
    for (const inc of incidents) {
      if (inc.status !== '準備中') continue;
      const info = getNoticeDeadlineInfo(inc.notice_deadline);
      if (!info || info.daysLeft > 3) continue;
      const id = `incident-${inc.id}`;
      list.push({
        id,
        title:
          info.daysLeft < 0
            ? `「${inc.item}」已超過通知期限`
            : `「${inc.item}」通知期限剩 ${info.daysLeft} 天`,
        body: '請盡快備齊文件並向保險公司通知或送出申請',
        time: inc.notice_deadline?.slice(0, 10) || '',
        unread: !readNotifIds.includes(id),
        onClick: () => {
          setShowNotifModal(false);
          onOpenIncident(inc.id);
        },
      });
    }

    // 3. 同行旅伴今天回報「需要協助」或「不舒服」
    for (const c of dailyCheckins) {
      if (c.date !== todayInTz) continue;
      if (!c.userId || c.userId === authUser?.id) continue;
      if (c.status !== 'need_help' && c.status !== 'unwell') continue;
      const compName = companions.find((comp) => comp.id === c.userId)?.name || '同行旅伴';
      const id = `companion-${c.id}-${c.status}`;
      list.push({
        id,
        title:
          c.status === 'need_help'
            ? `${compName}回報需要協助`
            : `${compName}更新了回報`,
        body:
          c.status === 'need_help'
            ? '點擊前往每日關懷查看位置與即時狀態'
            : '對方回報身體不舒服，點擊前往每日關懷查看詳情',
        time: c.checkedAt ? formatEvidenceTimestamp(c.checkedAt) : '',
        unread: !readNotifIds.includes(id),
        onClick: () => {
          setShowNotifModal(false);
          onNavigate('daily-checkin');
        },
      });
    }

    // 4. 航班狀態是延誤或取消
    for (const f of flights) {
      if (f.status !== '延誤' && f.status !== '取消') continue;
      const mins = getFlightDelayMinutes(f);
      const dur = formatDelayDuration(mins);
      const id = `flight-${f.id}-${f.status}-${mins ?? 0}`;
      list.push({
        id,
        title:
          f.status === '取消'
            ? `${f.flightCode} 航班已取消`
            : dur
              ? `${f.flightCode} 延誤 ${dur}`
              : `${f.flightCode} 航班延誤`,
        body: '查看航班卡片的延誤提醒與理賠門檻',
        time: f.flightDate,
        unread: !readNotifIds.includes(id),
        onClick: () => {
          setShowNotifModal(false);
        },
      });
    }

    return list;
  })();

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleMarkAllRead = () => {
    setReadNotifIds((prev) => Array.from(new Set([...prev, ...notifications.map((n) => n.id)])));
  };

  const tripDates = trip ? formatTripDatesRange(trip) : '';
  const latestCheckin = dailyCheckins[0];
  const urgentNoticeIncidents = isAuthenticated
    ? incidents
        .filter((inc) => inc.status === '準備中')
        .map((inc) => ({ inc, info: getNoticeDeadlineInfo(inc.notice_deadline) }))
        .filter(
          (item): item is { inc: DbIncident; info: NonNullable<ReturnType<typeof getNoticeDeadlineInfo>> } =>
            Boolean(item.info && item.info.isWithin7Days)
        )
    : [];

  const buildOfflineCardText = () => {
    const holderName = authUser?.nickname?.trim() || authUser?.email || '未填寫';
    const companyName = userPolicy?.insurerDisplay || userPolicy?.insurerName || '未填寫';
    const policyNo = userPolicy?.policyNumber || '未填寫';
    const hotline = userPolicy?.emergencyHotline || '未填寫';
    const contactsLines =
      emergencyContacts.length > 0
        ? emergencyContacts.map(
            (c) => `  - ${c.name}${c.relation ? `（${c.relation}）` : ''}：${c.phone}`
          )
        : ['  未填寫'];

    return [
      '=== 旅保通 TravelCare 離線緊急救助卡 ===',
      `姓名：${holderName}`,
      `目的地：${trip ? `${trip.destination} (${tripDates})` : '未填寫'}`,
      `保單公司：${companyName}`,
      `保單號碼：${policyNo}`,
      `24 小時救援電話：${hotline}`,
      '緊急聯絡人：',
      ...contactsLines,
    ].join('\n');
  };

  const triggerDownloadOfflineCard = (content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TravelCare_離線緊急救助卡_${userPolicy?.policyNumber || '未填寫'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('已下載到手機的『下載』資料夾。iPhone 請到『檔案』App →『下載項目』查看');
  };

  const handleDownloadOfflineCard = () => {
    triggerDownloadOfflineCard(buildOfflineCardText());
  };

  const handleShareOfflineCard = async () => {
    const content = buildOfflineCardText();
    const filename = `TravelCare_離線緊急救助卡_${userPolicy?.policyNumber || '未填寫'}.txt`;
    const file = new File([content], filename, { type: 'text/plain;charset=utf-8' });

    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      try {
        await navigator.share({
          title: '旅保通離線緊急救助卡',
          files: [file],
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // Fallback to download if file sharing is rejected/unsupported
      }
    }

    triggerDownloadOfflineCard(content);
  };

  return (
    <div className="flex flex-col pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="px-4 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-[12px] font-medium text-primary lg:hidden">
            旅保通 TravelCare
          </span>
          <h1 className="font-headline text-[22px] lg:text-[26px] font-bold text-on-surface leading-[30px] text-balance">
            嗨，準備出發了嗎？
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="設定"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150"
          >
            <Icon name="settings" className="text-[20px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowNotifModal(true)}
            aria-label="通知中心"
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:bg-surface-container transition-colors duration-150"
          >
            <Icon name="notifications" className="text-[20px]" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                role="status"
                aria-label="有未讀通知"
                className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-warning"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            aria-label="SOS 緊急救援"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-emergency text-on-emergency font-label text-[12px] font-semibold shadow-sm hover:opacity-95 active:scale-[0.96] transition-transform duration-150"
          >
            <span>SOS</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (Trip + Reminders) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* 目前旅程大卡片 */}
          <section aria-label="目前旅程">
            {tripLoading ? (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center gap-3 text-[14px] text-on-surface-variant">
                <Icon name="progress_activity" className="text-[20px] text-primary animate-spin" aria-hidden="true" />
                <span>正在讀取你的旅程資料…</span>
              </article>
            ) : tripError ? (
              <article
                role="alert"
                className="bg-surface rounded-lg p-5 border border-emergency/40 flex flex-col gap-3"
              >
                <div className="flex items-start gap-2.5 text-emergency">
                  <Icon name="error" className="text-[22px] shrink-0" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <h2 className="font-title text-[16px] font-semibold">讀取旅程失敗</h2>
                    <p className="font-body text-[13px] text-on-surface-variant">{tripError}</p>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={onRetryTrip}
                    className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95"
                  >
                    重新載入
                  </button>
                </div>
              </article>
            ) : !trip ? (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="flight_takeoff" className="text-[24px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-label text-[12px] font-medium text-on-surface-variant">
                      目前旅程
                    </p>
                    <h2 className="font-headline text-[19px] font-bold text-on-surface leading-[26px]">
                      還沒有旅程，新增一趟吧
                    </h2>
                    <p className="font-body text-[13px] text-on-surface-variant">
                      {isAuthenticated
                        ? '建立旅程後就能管理航班狀態、同行旅伴與行前保障檢查。'
                        : '登入後即可建立並同步你的旅程與航班資訊。'}
                    </p>
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={openAddTripModal}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity"
                  >
                    <Icon name="add" className="text-[18px]" aria-hidden="true" />
                    <span>{isAuthenticated ? '新增旅程' : '登入並新增旅程'}</span>
                  </button>
                </div>
              </article>
            ) : (
              <article className="bg-surface rounded-lg p-5 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex flex-col gap-4">
                <header className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <Icon name="flight_takeoff" className="text-[24px]" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-label text-[12px] font-medium text-on-surface-variant">
                        目前旅程 · {trip.timezone}
                      </p>
                      <h2 className="font-headline text-[22px] font-bold text-on-surface leading-[30px]">
                        {trip.destination}
                      </h2>
                    </div>
                  </div>
                  {primaryFlight && (
                    <span
                      role="status"
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-[12px] font-medium ${getFlightStatusBadgeClass(
                        primaryFlight.status
                      )}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          primaryFlight.status === '正常'
                            ? 'bg-secondary'
                            : primaryFlight.status === '延誤'
                              ? 'bg-warning'
                              : primaryFlight.status === '取消'
                                ? 'bg-emergency'
                                : 'bg-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{primaryFlight.status || '尚未更新'}</span>
                    </span>
                  )}
                </header>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline-variant">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      旅程日期
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                      {tripDates}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      代表航班
                    </span>
                    <span className="font-mono text-[13px] font-medium text-on-surface tabular-nums">
                      {primaryFlight ? primaryFlight.flightCode : '尚未新增'}
                    </span>
                  </div>
                </div>

                {/* Flights list with manual status update */}
                <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      航班資訊（{flights.length} 筆）
                    </span>
                    <button
                      type="button"
                      onClick={openAddFlightModal}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container transition-colors"
                    >
                      <Icon name="add" className="text-[16px]" aria-hidden="true" />
                      <span>新增航班</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-on-surface-variant">
                    台灣機場起降航班由 TDX 更新即時狀態；起訖皆為國外機場的航班可自行回報延誤或取消。
                  </p>

                  {flights.length === 0 ? (
                    <p className="text-[12px] text-on-surface-variant bg-surface-container-low rounded-md px-3 py-2.5">
                      尚未新增航班資料，可點擊右上角「新增航班」紀錄班機資訊。
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2.5">
                      {flights.map((f) => {
                        const inTdxRange =
                          f.flightDate >= yesterdayTaipei && f.flightDate <= tomorrowTaipei;
                        const isTaiwanFlight = isTaiwanAirportFlight(f);
                        const inboundTaiwan = isInboundToTaiwanFlight(f);
                        const delayMinutes = getFlightDelayMinutes(f);
                        const delayText = formatDelayDuration(delayMinutes);
                        const hasActualTime = inboundTaiwan
                          ? Boolean(f.actualArrival)
                          : Boolean(f.actualDeparture);
                        const isEstimatedDelay =
                          !hasActualTime && Boolean(delayMetaByFlightId[f.id]?.isEstimated);
                        const depDelayMinutes = getFlightDepartureDelayMinutes(f);
                        const showInboundLargeDelayPrompt =
                          inboundTaiwan &&
                          depDelayMinutes === null &&
                          f.status !== '取消' &&
                          (delayMinutes ?? 0) >= 60;
                        const statusBadgeClass = getFlightStatusBadgeClass(f.status);
                        const bestAlert = getFlightBestDelayPolicyAlert(f);
                        const isRefreshing = refreshingFlightId === f.id;
                        const isDeleting = deletingFlightId === f.id;

                        let statusBadgeText = '尚未更新';
                        if (f.status) {
                          if (inboundTaiwan) {
                            if (depDelayMinutes !== null) {
                              statusBadgeText = `延誤 ${formatDelayDuration(depDelayMinutes)}`;
                            } else if (
                              (f.status === '延誤' || (delayMinutes ?? 0) > 15) &&
                              delayText
                            ) {
                              statusBadgeText =
                                (delayMinutes ?? 0) < 60
                                  ? `預計晚 ${delayText}抵達`
                                  : isEstimatedDelay
                                    ? `預計晚 ${delayText}抵達`
                                    : `晚 ${delayText}抵達`;
                            } else {
                              statusBadgeText = f.status;
                            }
                          } else if (f.status === '延誤' && delayText) {
                            statusBadgeText = isEstimatedDelay
                              ? `預計延誤 ${delayText}（起飛後會更新）`
                              : `延誤 ${delayText}`;
                          } else {
                            statusBadgeText = f.status;
                          }
                        }

                        return (
                          <li
                            key={f.id}
                            className="rounded-md bg-surface-container-low border border-outline-variant px-3 py-2.5 flex flex-col gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono text-[13px] font-semibold text-on-surface">
                                    {f.flightCode}
                                  </span>
                                  {f.leg && (
                                    <span className="px-1.5 py-0.5 rounded bg-surface text-[10px] font-medium text-on-surface-variant border border-outline-variant">
                                      {f.leg}
                                    </span>
                                  )}
                                  <span className="text-[11px] text-on-surface-variant tabular-nums">
                                    {f.flightDate}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass}`}
                                  >
                                    {statusBadgeText}
                                  </span>
                                  {f.source === 'user' && (
                                    <span className="px-1.5 py-0.5 rounded bg-surface text-[10px] font-medium text-on-surface-variant border border-outline-variant">
                                      使用者回報
                                    </span>
                                  )}
                                </div>
                                {(() => {
                                  const schedDepText = formatTimeInAirportTz(
                                    f.scheduledDeparture,
                                    f.departureAirport,
                                    trip.timezone
                                  );
                                  const actDepText = f.actualDeparture
                                    ? formatTimeInAirportTz(
                                        f.actualDeparture,
                                        f.departureAirport,
                                        trip.timezone
                                      )
                                    : null;
                                  const schedArrText = formatTimeInAirportTz(
                                    f.scheduledArrival,
                                    f.arrivalAirport,
                                    trip.timezone
                                  );
                                  const actArrText = f.actualArrival
                                    ? formatTimeInAirportTz(
                                        f.actualArrival,
                                        f.arrivalAirport,
                                        trip.timezone
                                      )
                                    : null;
                                  const depDelayed =
                                    Boolean(f.actualDeparture && f.scheduledDeparture) &&
                                    new Date(f.actualDeparture!).getTime() -
                                      new Date(f.scheduledDeparture).getTime() >
                                      15 * 60000;
                                  const arrDelayed =
                                    Boolean(f.actualArrival && f.scheduledArrival) &&
                                    new Date(f.actualArrival!).getTime() -
                                      new Date(f.scheduledArrival).getTime() >
                                      15 * 60000;

                                  return (
                                    <div className="flex flex-col gap-0.5 text-[11px] font-mono tabular-nums text-on-surface mt-0.5">
                                      <div>
                                        <span className="font-sans text-on-surface-variant">起飛：</span>
                                        <span>
                                          {f.departureAirport || '—'} {schedDepText}
                                        </span>
                                        {actDepText && actDepText !== '—' && (
                                          <span
                                            className={
                                              depDelayed || (f.status === '延誤' && !inboundTaiwan)
                                                ? 'text-warning font-semibold'
                                                : 'text-on-surface-variant'
                                            }
                                          >
                                            {' '}
                                            → 實際 {actDepText}
                                          </span>
                                        )}
                                      </div>
                                      <div>
                                        <span className="font-sans text-on-surface-variant">降落：</span>
                                        <span>
                                          {f.arrivalAirport || '—'} {schedArrText}
                                        </span>
                                        {actArrText && actArrText !== '—' && (
                                          <span
                                            className={
                                              arrDelayed || (f.status === '延誤' && inboundTaiwan)
                                                ? 'text-warning font-semibold'
                                                : 'text-on-surface-variant'
                                            }
                                          >
                                            {' '}
                                            → 實際 {actArrText}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`查看 ${f.flightCode} 資料說明`}
                                  onClick={() => setInfoFlight(f)}
                                  className="w-7 h-7 rounded-full border border-outline-variant bg-surface text-on-surface-variant hover:text-primary hover:border-primary/50 flex items-center justify-center"
                                >
                                  <Icon name="info" className="text-[16px]" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`刪除航班 ${f.flightCode}`}
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteFlightClick(f)}
                                  className="px-2 py-1 rounded-md border border-outline-variant bg-surface text-on-surface-variant hover:text-emergency hover:border-emergency/50 font-label text-[11px] font-medium disabled:opacity-50"
                                >
                                  {isDeleting ? '刪除中…' : '刪除'}
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              {isTaiwanFlight ? (
                                <button
                                  type="button"
                                  disabled={!inTdxRange || isRefreshing}
                                  onClick={() => void handleManualRefreshFlight(f.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[11px] font-semibold hover:bg-secondary-container disabled:opacity-50"
                                >
                                  <Icon
                                    name="refresh"
                                    className={`text-[14px] ${isRefreshing ? 'animate-spin' : ''}`}
                                    aria-hidden="true"
                                  />
                                  <span>{isRefreshing ? '查詢中…' : '更新航班狀態'}</span>
                                </button>
                              ) : (
                                <div className="flex items-center justify-between gap-2 w-full">
                                  <span className="text-[11px] text-on-surface-variant">
                                    這班無法自動查詢
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openReportFlightModal(f)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[11px] font-semibold hover:bg-secondary-container"
                                  >
                                    <Icon name="edit_note" className="text-[15px]" aria-hidden="true" />
                                    <span>回報延誤</span>
                                  </button>
                                </div>
                              )}
                              {isTaiwanFlight && !inTdxRange && (
                                <span className="text-[11px] text-on-surface-variant">
                                  起飛前一天才查得到即時狀態
                                </span>
                              )}
                            </div>

                            {showInboundLargeDelayPrompt && (
                              <div className="rounded-md p-2.5 text-[12px] flex items-center justify-between gap-2 flex-wrap border bg-surface border-outline-variant">
                                <span className="text-on-surface font-medium">
                                  起飛延誤很久的話，可能可以理賠
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openManualDepDelayModal(f)}
                                  className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95 shrink-0"
                                >
                                  我有延誤證明，填入時數
                                </button>
                              </div>
                            )}

                            {bestAlert &&
                              (bestAlert.meetsThreshold ? (
                                <div className="rounded-md p-3 text-[12px] flex flex-col gap-2 border bg-secondary-container/70 border-secondary/40 text-on-secondary-container">
                                  <div className="flex flex-col gap-0.5">
                                    <p className="font-semibold leading-snug">
                                      {f.status === '取消'
                                        ? `航班已取消，可以申請理賠（${bestAlert.policyShortName}）`
                                        : isEstimatedDelay
                                          ? `預計延誤 ${
                                              formatDelayDuration(bestAlert.delayMinutes) || '0 分鐘'
                                            }（起飛後會更新），可能可以申請理賠（${
                                              bestAlert.policyShortName
                                            }）`
                                          : `已延誤 ${
                                              formatDelayDuration(bestAlert.delayMinutes) || '0 分鐘'
                                            }，可以申請理賠（${bestAlert.policyShortName}）`}
                                    </p>
                                    <p className="text-[11px] opacity-90">
                                      記得現在就到航空公司櫃台索取延誤證明
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onCreateClaimFromFlight({
                                          userPolicyId: bestAlert.userPolicyId,
                                          item: '班機延誤',
                                          flightId: f.id,
                                          delayHours: bestAlert.delayHours,
                                          occurredAt:
                                            (f.scheduledDeparture || '').slice(0, 10) ||
                                            f.flightDate,
                                        })
                                      }
                                      className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-95"
                                    >
                                      建立理賠
                                    </button>
                                    {inboundTaiwan && depDelayMinutes !== null && (
                                      <button
                                        type="button"
                                        onClick={() => openManualDepDelayModal(f)}
                                        className="px-2.5 py-1.5 rounded-md border border-outline-variant bg-surface text-on-surface font-label text-[11px] font-medium hover:bg-surface-container"
                                      >
                                        修改延誤時數
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                bestAlert.thresholdMinutes !== null &&
                                bestAlert.delayMinutes !== null && (
                                  <div className="flex flex-col gap-1.5 pt-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-[11px] text-on-surface-variant">
                                        {bestAlert.policyShortName}要延誤{' '}
                                        {formatDelayDuration(bestAlert.thresholdMinutes)} 才賠，還差{' '}
                                        {formatDelayDuration(
                                          Math.max(
                                            1,
                                            bestAlert.thresholdMinutes - bestAlert.delayMinutes
                                          )
                                        )}
                                      </p>
                                      {inboundTaiwan && depDelayMinutes !== null && (
                                        <button
                                          type="button"
                                          onClick={() => openManualDepDelayModal(f)}
                                          className="text-[11px] font-medium text-primary hover:underline shrink-0"
                                        >
                                          修改時數
                                        </button>
                                      )}
                                    </div>
                                    <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-warning transition-all duration-300"
                                        style={{
                                          width: `${Math.min(
                                            100,
                                            Math.max(
                                              4,
                                              Math.round(
                                                (bestAlert.delayMinutes /
                                                  bestAlert.thresholdMinutes) *
                                                  100
                                              )
                                            )
                                          )}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                )
                              ))}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('luggage-check')}
                  className="w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-md bg-surface-container-low border border-outline-variant hover:bg-surface-container transition-colors duration-150 text-left"
                >
                  <div className="flex items-center gap-2">
                    <Icon name="luggage" className="text-[18px] text-primary" aria-hidden="true" />
                    <span className="font-label text-[12px] font-medium text-on-surface">
                      抵達後快速行李檢查
                    </span>
                  </div>
                  <Icon name="chevron_right" className="text-[18px] text-on-surface-variant" aria-hidden="true" />
                </button>
              </article>
            )}
          </section>

          {/* 今日提醒區塊 */}
          <section aria-label="今日提醒" className="flex flex-col gap-3">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">今日提醒</h2>
            <div className="grid grid-cols-1 gap-3">
              {urgentNoticeIncidents.map(({ inc, info }) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onOpenIncident(inc.id)}
                  className="w-full text-left bg-surface rounded-lg p-4 border border-emergency/40 shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-emergency transition-colors duration-150 min-h-[68px]"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-md bg-emergency-container text-emergency flex items-center justify-center shrink-0">
                      <Icon name="schedule" className="text-[20px]" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-[15px] font-semibold text-on-surface">
                        理賠通知提醒：{inc.item}
                      </h3>
                      <p
                        className={`font-body text-[12px] font-medium ${
                          info.isUrgent ? 'text-emergency' : 'text-on-surface-variant'
                        }`}
                      >
                        {info.label}（點擊前往準備）
                      </p>
                    </div>
                  </div>
                  <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可查看與管理你的信用卡旅遊保障。', () =>
                    onNavigate('credit-cards')
                  )
                }
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                    <Icon name="credit_card" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      出發前確認你的信用卡保障
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      避免重複加保行李延誤與班機延誤
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可查看與下載含保單號碼的離線緊急救助卡。', () =>
                    setShowOfflineCardModal(true)
                  )
                }
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Icon name="notifications_active" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      下載離線緊急救助卡
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      沒網路時也能查看保單號與附近醫院
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('daily-checkin')}
                className="w-full text-left bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3 hover:border-secondary transition-colors duration-150 min-h-[68px]"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                    <Icon name="health_and_safety" className="text-[20px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      每日平安關懷回報
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {latestCheckin
                        ? `最近回報：${latestCheckin.date} · ${latestCheckin.status === 'safe' ? '平安順利' : latestCheckin.status === 'unwell' ? '身體不適' : '需要協助'}`
                        : '回報今日狀況並同步給同行旅伴'}
                    </p>
                  </div>
                </div>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>

        {/* Right Column (Companions + Coverage Summary) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* 同行者區塊 */}
          <section aria-label="同行者" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">同行者</h2>
              <span className="font-body text-[12px] text-on-surface-variant">
                共享保單與緊急聯絡
              </span>
            </div>
            <div className="bg-surface rounded-lg p-4 border border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center -space-x-2.5 shrink-0">
                  {companions.slice(0, 3).map((comp) => (
                    <AvatarImg
                      key={comp.id}
                      src={comp.avatarUrl}
                      alt={`同行者${comp.name}`}
                      initials={comp.initials}
                      className="w-11 h-11 rounded-full object-cover border-2 border-surface"
                    />
                  ))}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {companions.length} 位旅伴
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {companions.map((c) => c.name).join('、')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  requireAuth('登入後即可邀請同行旅伴並共享保單資訊。', () =>
                    setShowInviteModal(true)
                  )
                }
                className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-full bg-primary-container text-on-primary-container font-label text-[12px] font-medium hover:bg-secondary-container transition-colors duration-150 shrink-0 whitespace-nowrap"
              >
                <span>＋邀請</span>
              </button>
            </div>
          </section>

          {/* 我的保障摘要 */}
          <section aria-label="我的保障摘要" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                我的保障摘要
              </h2>
              <span className="font-label text-[12px] font-medium text-primary tabular-nums">
                已涵蓋 {coveredCount}/{coverageItems.length} 項
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {coverageItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    requireAuth('登入後即可查看你的個人保障明細與理賠條件。', () =>
                      onNavigate('coverage')
                    )
                  }
                  className={`text-left rounded-lg p-4 border transition-colors duration-150 flex items-center justify-between gap-2 min-h-[68px] ${
                    item.covered
                      ? 'bg-surface border-outline-variant shadow-[0_1px_2px_rgba(31,45,34,0.04)] hover:border-secondary'
                      : 'bg-surface-container border-outline-variant hover:border-outline'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${
                        item.covered
                          ? 'bg-primary-container text-primary'
                          : 'bg-surface text-on-surface-variant'
                      }`}
                    >
                      <Icon name={item.icon} className="text-[20px]" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-title text-[15px] font-semibold truncate ${
                        item.covered ? 'text-on-surface' : 'text-on-surface-variant'
                      }`}
                    >
                      {COVERAGE_CATEGORY_LABELS[item.category]}
                    </span>
                  </div>
                  <Icon name={item.covered ? 'check_circle' : 'radio_button_unchecked'} className={`text-[20px] shrink-0 ${
                      item.covered ? 'filled text-primary' : 'text-on-surface-variant'
                    }`} aria-label={item.covered ? '已涵蓋' : '未涵蓋'} />
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Notifications Modal */}
      {showNotifModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="通知中心"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">通知中心</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[12px] font-medium text-primary hover:underline px-2 py-1"
                  >
                    全部標為已讀
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotifModal(false)}
                  aria-label="關閉通知中心"
                  className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
                >
                  <Icon name="close" className="text-[20px]" />
                </button>
              </div>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant max-h-[60vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-on-surface-variant">
                  目前沒有通知
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={n.onClick}
                    className="py-3 flex flex-col gap-1 text-left hover:bg-surface-container-low px-2 rounded-md transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="font-title text-[14px] font-semibold text-on-surface flex items-center gap-1.5">
                        {n.unread && <span className="w-2 h-2 rounded-full bg-warning shrink-0" />}
                        {n.title}
                      </span>
                      <span className="text-[11px] text-on-surface-variant shrink-0">{n.time}</span>
                    </div>
                    <p className="text-[13px] text-on-surface-variant leading-relaxed">{n.body}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invite / Join Trip Modal */}
      {showInviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="分享邀請碼或加入旅程"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                邀請旅伴／加入旅程
              </h2>
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setShowInviteModal(false);
                }}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {trip && (
              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-2">
                <span className="text-[12px] text-on-surface-variant">
                  分享此邀請碼給旅伴，對方登入後即可加入「{trip.destination}」旅程：
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[16px] font-semibold text-primary tabular-nums">
                    {trip.inviteCode || '尚未產生'}
                  </span>
                  <button
                    type="button"
                    disabled={!trip.inviteCode}
                    onClick={() => {
                      navigator.clipboard?.writeText(trip.inviteCode);
                      onShowToast(`已複製旅程邀請碼：${trip.inviteCode}`);
                    }}
                    className="px-3 py-1.5 rounded-md bg-primary-container text-on-primary-container font-label text-[12px] font-semibold hover:bg-secondary-container transition-colors disabled:opacity-50"
                  >
                    複製邀請碼
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleJoinSubmit(e)} className="flex flex-col gap-3 pt-1 border-t border-outline-variant">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  輸入別人的邀請碼加入旅程
                </label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="輸入旅程邀請碼"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              {joinError && <p className="text-[12px] text-emergency">{joinError}</p>}
              <button
                type="submit"
                disabled={joiningTrip || !joinCode.trim()}
                className="w-full py-2.5 px-3 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
              >
                {joiningTrip ? '加入中…' : '加入旅程'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Emergency Rescue Card */}
      {showOfflineCardModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="緊急救助卡"
          className="fixed inset-0 z-50 bg-page-bg overflow-y-auto flex flex-col justify-between p-4 sm:p-8"
        >
          <div className="max-w-xl w-full mx-auto flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-label text-[12px] font-semibold text-emergency">
                  旅保通 TravelCare
                </span>
                <h2 className="font-headline text-[24px] font-bold text-on-surface">
                  緊急救助卡
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowOfflineCardModal(false)}
                aria-label="關閉緊急救助卡"
                className="w-11 h-11 rounded-full bg-surface border border-outline-variant hover:bg-surface-container flex items-center justify-center text-on-surface"
              >
                <Icon name="close" className="text-[22px]" />
              </button>
            </div>

            <div className="rounded-lg bg-surface border border-outline-variant shadow-[0_2px_8px_rgba(31,45,34,0.06)] p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">姓名</span>
                <span className="font-headline text-[22px] font-bold text-on-surface">
                  {authUser?.nickname?.trim() || authUser?.email || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">保單公司</span>
                <span className="font-title text-[19px] font-semibold text-on-surface">
                  {userPolicy?.insurerDisplay || userPolicy?.insurerName || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">保單號碼</span>
                <span className="font-mono text-[22px] font-bold text-primary tabular-nums break-all">
                  {userPolicy?.policyNumber || '未填寫'}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">
                  24 小時救援電話
                </span>
                {userPolicy?.emergencyHotline ? (
                  <a
                    href={`tel:${userPolicy.emergencyHotline.replace(/\s+/g, '')}`}
                    className="font-mono text-[22px] font-bold text-emergency tabular-nums hover:underline"
                  >
                    {userPolicy.emergencyHotline}
                  </a>
                ) : (
                  <span className="font-title text-[16px] font-semibold text-on-surface-variant">
                    請查看保單上的 24 小時救援專線
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-4 border-t border-outline-variant">
                <span className="font-label text-[12px] text-on-surface-variant">緊急聯絡人</span>
                {emergencyContacts.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {emergencyContacts.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between gap-2 bg-surface-container-low rounded-md px-3.5 py-2.5"
                      >
                        <span className="font-title text-[16px] font-semibold text-on-surface">
                          {c.name}
                          {c.relation ? `（${c.relation}）` : ''}
                        </span>
                        <a
                          href={`tel:${c.phone.replace(/\s+/g, '')}`}
                          className="font-mono text-[16px] font-semibold text-primary tabular-nums hover:underline"
                        >
                          {c.phone}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="font-title text-[18px] font-semibold text-on-surface-variant">
                    未填寫
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pb-4">
              <button
                type="button"
                onClick={() => void handleShareOfflineCard()}
                className="py-3.5 px-4 min-h-[48px] rounded-lg bg-primary text-on-primary font-label text-[15px] font-semibold hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
              >
                <Icon name="ios_share" className="text-[20px]" aria-hidden="true" />
                <span>分享／儲存</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadOfflineCard}
                className="py-3.5 px-4 min-h-[48px] rounded-lg bg-surface border border-outline-variant text-on-surface font-label text-[15px] font-semibold hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-2"
              >
                <Icon name="download" className="text-[20px]" aria-hidden="true" />
                <span>下載</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Trip Modal */}
      {showAddTripModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增旅程"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增旅程</h2>
              <button
                type="button"
                onClick={() => setShowAddTripModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleTripSubmit(e)} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">目的地</label>
                <input
                  type="text"
                  required
                  value={tripDestination}
                  onChange={(e) => {
                    const nextDest = e.target.value;
                    setTripDestination(nextDest);
                    const matchedTz = inferTimezoneFromDestination(nextDest);
                    if (matchedTz) {
                      setTripTimezone(matchedTz);
                    }
                  }}
                  placeholder="例如：日本東京、韓國首爾、泰國曼谷"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">出發日期</label>
                  <input
                    type="date"
                    required
                    value={tripStartDate}
                    onChange={(e) => setTripStartDate(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">回程日期</label>
                  <input
                    type="date"
                    required
                    value={tripEndDate}
                    onChange={(e) => setTripEndDate(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  時區（依目的地自動帶入，可自行選擇）
                </label>
                <input
                  type="text"
                  list="trip-timezone-options"
                  required
                  value={tripTimezone}
                  onChange={(e) => setTripTimezone(e.target.value)}
                  placeholder="請選擇或輸入時區，例如 Asia/Tokyo"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
                <datalist id="trip-timezone-options">
                  {COMMON_TRIP_TIMEZONES.map((opt) => (
                    <option key={opt.tz} value={opt.tz}>
                      {opt.label}
                    </option>
                  ))}
                </datalist>
              </div>
              {tripFormError && (
                <p className="text-[12px] text-emergency">{tripFormError}</p>
              )}
              <button
                type="submit"
                disabled={tripSubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
              >
                {tripSubmitting ? '儲存中…' : '建立旅程'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Flight Modal */}
      {showAddFlightModal && trip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="新增航班"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)] max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">新增航班</h2>
              <button
                type="button"
                onClick={() => setShowAddFlightModal(false)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {flightInputMode === 'search' ? (
              <div className="flex flex-col gap-3">
                <p className="text-[11px] text-on-surface-variant bg-surface-container-low rounded-md px-3 py-2 border border-outline-variant">
                  班表資料來自交通部 TDX，只包含台灣機場起降的定期航班。
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {(['去程', '回程'] as const).map((legOption) => (
                    <button
                      key={legOption}
                      type="button"
                      onClick={() => applyFlightSearchDefaultsForLeg(legOption)}
                      className={`py-2 px-3 rounded-md text-[13px] font-semibold border transition-colors ${
                        flightLeg === legOption
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low text-on-surface border-outline-variant hover:bg-surface-container'
                      }`}
                    >
                      {legOption}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => void handleSearchSchedules(e)}
                  className="flex flex-col gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">
                      出發日期
                    </label>
                    <input
                      type="date"
                      required
                      value={flightDate}
                      onChange={(e) => {
                        setFlightDate(e.target.value);
                        setSelectedSchedule(null);
                      }}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-medium text-on-surface-variant">
                        出發機場
                      </label>
                      <input
                        type="text"
                        value={departureAirport}
                        onChange={(e) => {
                          setDepartureAirport(e.target.value);
                          setSelectedSchedule(null);
                        }}
                        placeholder="TPE"
                        className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] font-mono text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[12px] font-medium text-on-surface-variant">
                        目的地城市／機場
                      </label>
                      <input
                        type="text"
                        list="common-airports-list"
                        value={arrivalAirport}
                        onChange={(e) => {
                          setArrivalAirport(e.target.value);
                          setSelectedSchedule(null);
                        }}
                        placeholder="NRT 或 東京"
                        className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                      />
                      <datalist id="common-airports-list">
                        {COMMON_AIRPORT_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_AIRPORT_OPTIONS.slice(0, 6).map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => {
                          if (flightLeg === '回程') {
                            setDepartureAirport(opt.code);
                          } else {
                            setArrivalAirport(opt.code);
                          }
                          setSelectedSchedule(null);
                        }}
                        className="px-2 py-1 rounded bg-surface-container-low border border-outline-variant text-[11px] font-medium text-on-surface-variant hover:bg-surface-container"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">
                      航班號碼（選填）
                    </label>
                    <input
                      type="text"
                      value={searchFlightNo}
                      onChange={(e) => setSearchFlightNo(e.target.value)}
                      placeholder="例如：BR198、CI100"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 text-[13px] font-mono text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>

                  {searchScheduleError && (
                    <p className="text-[12px] text-emergency">{searchScheduleError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={searchingSchedules}
                    className="w-full py-2.5 px-4 rounded-md bg-primary-container text-on-primary-container font-label text-[13px] font-semibold hover:bg-secondary-container disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                  >
                    <Icon name="search" className="text-[18px]" aria-hidden="true" />
                    <span>{searchingSchedules ? '搜尋班表中…' : '搜尋航班'}</span>
                  </button>
                </form>

                {hasSearchedSchedules && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                    {searchResults.length === 0 ? (
                      <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 text-center flex flex-col gap-1.5">
                        <p className="text-[13px] font-medium text-on-surface">找不到這班航班</p>
                        <p className="text-[11px] text-on-surface-variant">
                          如果是包機或國外轉機航段，可改用手動填寫。
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setScheduledDeparture('');
                            setScheduledArrival('');
                            setFlightInputMode('manual');
                          }}
                          className="text-[12px] font-semibold text-primary hover:underline mt-0.5"
                        >
                          手動輸入
                        </button>
                      </div>
                    ) : (
                      <ul className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                        {searchResults.map((item) => {
                          const isSelected =
                            selectedSchedule?.flightNo === item.flightNo &&
                            selectedSchedule?.departureTime === item.departureTime;
                          return (
                            <li key={`${item.flightNo}-${item.departureTime}`}>
                              <button
                                type="button"
                                onClick={() => handleSelectSchedule(item)}
                                className={`w-full text-left rounded-md border px-3 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'border-primary bg-primary-container/60'
                                    : 'border-outline-variant bg-surface-container-low hover:bg-surface-container'
                                }`}
                              >
                                <div className="flex flex-col gap-0.5 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-[13px] font-bold text-on-surface">
                                      {item.flightNo}
                                    </span>
                                    <span className="text-[12px] text-on-surface-variant truncate">
                                      {item.airlineName}
                                    </span>
                                  </div>
                                  <span className="font-mono text-[11px] text-on-surface-variant">
                                    {item.departureAirport} → {item.arrivalAirport}
                                  </span>
                                </div>
                                <div className="text-right shrink-0 font-mono text-[12px] font-semibold text-on-surface tabular-nums">
                                  {item.departureTime} – {item.arrivalTime}
                                  {item.isNextDay && (
                                    <span className="ml-1 px-1 py-0.5 rounded bg-warning-container text-on-warning-container text-[10px]">
                                      +1
                                    </span>
                                  )}
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {selectedSchedule && (
                  <form
                    onSubmit={(e) => void handleFlightSubmit(e)}
                    className="flex flex-col gap-2 pt-2 border-t border-outline-variant"
                  >
                    <div className="rounded-md bg-secondary-container/40 border border-secondary/30 px-3 py-2 text-[12px] text-on-surface flex items-center justify-between gap-2">
                      <span>
                        已選擇：<strong className="font-mono">{selectedSchedule.flightNo}</strong>（
                        {selectedSchedule.departureAirport} → {selectedSchedule.arrivalAirport}，
                        {selectedSchedule.departureTime}–{selectedSchedule.arrivalTime}
                        {selectedSchedule.isNextDay ? ' +1' : ''}）
                      </span>
                    </div>
                    {flightFormError && (
                      <p className="text-[12px] text-emergency">{flightFormError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={flightSubmitting}
                      className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60"
                    >
                      {flightSubmitting ? '儲存中…' : '新增'}
                    </button>
                  </form>
                )}

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduledDeparture('');
                      setScheduledArrival('');
                      setFlightInputMode('manual');
                    }}
                    className="text-[12px] text-on-surface-variant hover:text-primary underline"
                  >
                    找不到或想自行填寫？改用手動輸入
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleFlightSubmit(e)} className="flex flex-col gap-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setFlightInputMode('search')}
                    className="text-[12px] font-medium text-primary hover:underline"
                  >
                    改用 TDX 班表搜尋
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">班機號碼</label>
                    <input
                      type="text"
                      required
                      value={flightCode}
                      onChange={(e) => setFlightCode(e.target.value)}
                      placeholder="例如：CI100"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">航段</label>
                    <select
                      value={flightLeg}
                      onChange={(e) => setFlightLeg(e.target.value)}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] text-on-surface focus:border-primary focus:outline-none"
                    >
                      {FLIGHT_LEG_OPTIONS.map((leg) => (
                        <option key={leg} value={leg}>
                          {leg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">日期</label>
                  <input
                    type="date"
                    required
                    value={flightDate}
                    onChange={(e) => setFlightDate(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">出發機場</label>
                    <input
                      type="text"
                      value={departureAirport}
                      onChange={(e) => setDepartureAirport(e.target.value)}
                      placeholder="TPE"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">抵達機場</label>
                    <input
                      type="text"
                      value={arrivalAirport}
                      onChange={(e) => setArrivalAirport(e.target.value)}
                      placeholder="NRT"
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">預定出發時間</label>
                    <input
                      type="time"
                      value={scheduledDeparture.includes('T') ? '' : scheduledDeparture}
                      onChange={(e) => setScheduledDeparture(e.target.value)}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-medium text-on-surface-variant">預定抵達時間</label>
                    <input
                      type="time"
                      value={scheduledArrival.includes('T') ? '' : scheduledArrival}
                      onChange={(e) => setScheduledArrival(e.target.value)}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  新增後狀態為「尚未更新」，台灣機場起降航班可透過 TDX 查詢即時狀態。
                </p>
                {flightFormError && (
                  <p className="text-[12px] text-emergency">{flightFormError}</p>
                )}
                <button
                  type="submit"
                  disabled={flightSubmitting}
                  className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
                >
                  {flightSubmitting ? '儲存中…' : '新增航班'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Report Non-Taiwan Flight Delay/Cancellation Modal */}
      {reportingFlight && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="回報延誤／取消"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                回報延誤／取消（{reportingFlight.flightCode}）
              </h2>
              <button
                type="button"
                onClick={() => setReportingFlight(null)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <form onSubmit={(e) => void handleReportFlightSubmit(e)} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                {(['延誤', '取消'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setReportStatus(opt);
                      setReportError(null);
                    }}
                    className={`py-2.5 px-3 rounded-md text-[13px] font-semibold border transition-colors ${
                      reportStatus === opt
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface border-outline-variant hover:bg-surface-container'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {reportStatus === '延誤' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-on-surface-variant">
                    延誤時數（小時）
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    inputMode="decimal"
                    required
                    value={reportDelayHours}
                    onChange={(e) => setReportDelayHours(e.target.value)}
                    placeholder="例如：4 或 2.5"
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
              )}
              {reportError && <p className="text-[12px] text-emergency">{reportError}</p>}
              <button
                type="submit"
                disabled={reportSubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
              >
                {reportSubmitting ? '儲存中…' : '儲存回報'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manual Departure Delay Modal for Inbound Taiwan Flights */}
      {manualDepDelayFlight && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="手動輸入起飛延誤時數"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                輸入起飛延誤時數（{manualDepDelayFlight.flightCode}）
              </h2>
              <button
                type="button"
                onClick={() => setManualDepDelayFlight(null)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <p className="text-[12px] text-on-surface-variant leading-relaxed">
              請依航空公司開立的延誤證明，填寫實際的「起飛延誤」小時數，系統將依此判斷保單理賠門檻。
            </p>
            <form
              onSubmit={(e) => void handleManualDepDelaySubmit(e)}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-on-surface-variant">
                  起飛延誤時數（小時）
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  inputMode="decimal"
                  required
                  value={manualDepDelayHours}
                  onChange={(e) => setManualDepDelayHours(e.target.value)}
                  placeholder="例如：4 或 2.5"
                  className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 text-[14px] font-mono text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              {manualDepDelayError && (
                <p className="text-[12px] text-emergency">{manualDepDelayError}</p>
              )}
              <button
                type="submit"
                disabled={manualDepDelaySubmitting}
                className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-60 mt-1"
              >
                {manualDepDelaySubmitting ? '儲存中…' : '儲存並比對門檻'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Flight Info Modal (ⓘ) */}
      {infoFlight && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="航班資料說明"
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface rounded-t-[10px] sm:rounded-[10px] border border-outline-variant p-5 flex flex-col gap-3 shadow-[0_6px_20px_rgba(31,45,34,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[17px] font-bold text-on-surface">
                航班資料說明（{infoFlight.flightCode}）
              </h2>
              <button
                type="button"
                onClick={() => setInfoFlight(null)}
                aria-label="關閉視窗"
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="flex flex-col gap-2.5 text-[13px] text-on-surface leading-relaxed">
              <div className="rounded-md bg-surface-container-low border border-outline-variant px-3 py-2 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">資料來源</span>
                  <span className="font-medium">
                    {infoFlight.source === 'user' ? '使用者回報' : '交通部 TDX'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">最後更新時間</span>
                  <span className="font-mono text-[12px] tabular-nums">
                    {infoFlight.updatedAt
                      ? formatEvidenceTimestamp(infoFlight.updatedAt)
                      : '尚未更新'}
                  </span>
                </div>
              </div>
              <p className="text-[12px] text-on-surface-variant">
                <strong className="text-on-surface">理賠計算方式：</strong>
                保險公司的班機延誤是以「起飛延誤」（表定起飛到實際起飛的時間）計算，而非抵達時間。
              </p>
              <p className="text-[12px] text-on-surface-variant">
                <strong className="text-on-surface">為什麼回程航班查不到起飛時間：</strong>
                交通部 TDX 僅提供台灣機場的起降即時資料，從國外飛回台灣的航班只查得到抵達台灣的時間，無法得知在國外機場起飛時的延誤。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInfoFlight(null)}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 mt-1"
            >
              我知道了
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
