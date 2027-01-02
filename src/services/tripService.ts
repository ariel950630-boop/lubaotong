import { supabase } from '../lib/supabase';
import type {
  CreateFlightInput,
  CreateTripInput,
  Flight,
  FlightScheduleOption,
  FlightStatus,
  Trip,
} from '../types';

interface DbTripRow {
  id: string;
  owner_id: string;
  destination: string;
  timezone: string | null;
  start_date: string;
  end_date: string;
  invite_code: string | null;
  current_address: string | null;
  current_lat: number | null;
  current_lng: number | null;
}

interface DbTripFlightRow {
  id: string;
  trip_id: string;
  flight_no: string;
  flight_date: string;
  leg: string | null;
  departure_airport: string | null;
  arrival_airport: string | null;
  scheduled_departure: string | null;
  actual_departure: string | null;
  scheduled_arrival: string | null;
  landed_at: string | null;
  status: FlightStatus | null;
  source: string | null;
  updated_at: string | null;
}

const TRIP_COLUMNS =
  'id, owner_id, destination, timezone, start_date, end_date, invite_code, current_address, current_lat, current_lng';

const FLIGHT_COLUMNS =
  'id, trip_id, flight_no, flight_date, leg, departure_airport, arrival_airport, scheduled_departure, actual_departure, scheduled_arrival, landed_at, status, source, updated_at';

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function mapTripRow(row: DbTripRow): Trip {
  const hasCoords =
    row.current_lat !== null &&
    row.current_lat !== undefined &&
    row.current_lng !== null &&
    row.current_lng !== undefined;

  return {
    id: row.id,
    destination: row.destination,
    startDate: row.start_date,
    endDate: row.end_date,
    timezone: row.timezone || 'Asia/Tokyo',
    inviteCode: row.invite_code || '',
    currentAddress: row.current_address || '',
    coordinates: hasCoords ? `${row.current_lat}, ${row.current_lng}` : '',
  };
}

function mapFlightRow(row: DbTripFlightRow): Flight {
  return {
    id: row.id,
    tripId: row.trip_id,
    flightCode: row.flight_no,
    flightDate: row.flight_date,
    leg: row.leg ?? undefined,
    departureAirport: row.departure_airport || '',
    arrivalAirport: row.arrival_airport || '',
    scheduledDeparture: row.scheduled_departure || '',
    actualDeparture: row.actual_departure ?? undefined,
    scheduledArrival: row.scheduled_arrival || '',
    actualArrival: row.landed_at ?? undefined,
    status: (row.status as FlightStatus | null) ?? null,
    source: row.source ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  };
}

export async function fetchUpcomingTripWithFlights(): Promise<{
  trip: Trip | null;
  flights: Flight[];
}> {
  const today = getTodayDateString();

  const { data: tripData, error: tripError } = await supabase
    .from('trips')
    .select(TRIP_COLUMNS)
    .gte('end_date', today)
    .order('start_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (tripError) {
    throw new Error(`無法讀取旅程資料：${tripError.message}`);
  }

  if (!tripData) {
    return { trip: null, flights: [] };
  }

  const trip = mapTripRow(tripData as DbTripRow);

  const { data: flightData, error: flightError } = await supabase
    .from('trip_flights')
    .select(FLIGHT_COLUMNS)
    .eq('trip_id', trip.id)
    .order('flight_date', { ascending: true })
    .order('scheduled_departure', { ascending: true });

  if (flightError) {
    throw new Error(`無法讀取航班資料：${flightError.message}`);
  }

  const flights = ((flightData ?? []) as DbTripFlightRow[]).map(mapFlightRow);
  return { trip, flights };
}

export async function fetchUserTrips(): Promise<Trip[]> {
  const { data, error } = await supabase
    .from('trips')
    .select(TRIP_COLUMNS)
    .order('start_date', { ascending: false });

  if (error) {
    throw new Error(`無法讀取行程清單：${error.message}`);
  }

  return ((data ?? []) as DbTripRow[]).map(mapTripRow);
}

export async function createTrip(input: CreateTripInput): Promise<Trip> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.user) {
    throw new Error('請先登入後再新增旅程。');
  }

  const { data, error } = await supabase
    .from('trips')
    .insert({
      owner_id: session.user.id,
      destination: input.destination.trim(),
      start_date: input.startDate,
      end_date: input.endDate,
      timezone: input.timezone.trim() || 'Asia/Tokyo',
    })
    .select(TRIP_COLUMNS)
    .single();

  if (error) {
    throw new Error(`新增旅程失敗：${error.message}`);
  }

  return mapTripRow(data as DbTripRow);
}

export async function createFlight(input: CreateFlightInput): Promise<Flight> {
  const { data, error } = await supabase
    .from('trip_flights')
    .insert({
      trip_id: input.tripId,
      flight_no: input.flightCode.trim().toUpperCase(),
      flight_date: input.flightDate,
      leg: input.leg || '去程',
      departure_airport: input.departureAirport.trim().toUpperCase(),
      arrival_airport: input.arrivalAirport.trim().toUpperCase(),
      scheduled_departure: input.scheduledDeparture || null,
      scheduled_arrival: input.scheduledArrival || null,
      status: null,
    })
    .select(FLIGHT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`新增航班失敗：${error.message}`);
  }

  return mapFlightRow(data as DbTripFlightRow);
}

export async function reportFlightIssue(
  flight: Flight,
  issue: { status: '延誤' | '取消'; delayHours?: number }
): Promise<Flight> {
  const updates: {
    status: '延誤' | '取消';
    source: string;
    updated_at: string;
    scheduled_departure?: string;
    actual_departure?: string;
  } = {
    status: issue.status,
    source: 'user',
    updated_at: new Date().toISOString(),
  };

  if (issue.status === '延誤' && typeof issue.delayHours === 'number' && issue.delayHours > 0) {
    const parsedSched = flight.scheduledDeparture
      ? new Date(flight.scheduledDeparture).getTime()
      : NaN;
    const baseMs = !Number.isNaN(parsedSched)
      ? parsedSched
      : new Date(`${flight.flightDate}T00:00:00`).getTime();
    if (!flight.scheduledDeparture || Number.isNaN(parsedSched)) {
      updates.scheduled_departure = new Date(baseMs).toISOString();
    }
    updates.actual_departure = new Date(baseMs + issue.delayHours * 3600000).toISOString();
  }

  const { data, error } = await supabase
    .from('trip_flights')
    .update(updates)
    .eq('id', flight.id)
    .select(FLIGHT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`回報航班狀態失敗：${error.message}`);
  }

  return mapFlightRow(data as DbTripFlightRow);
}

export async function saveManualDepartureDelay(
  flight: Flight,
  delayHours: number
): Promise<Flight> {
  const parsedSched = flight.scheduledDeparture
    ? new Date(flight.scheduledDeparture).getTime()
    : NaN;
  const baseMs = !Number.isNaN(parsedSched)
    ? parsedSched
    : new Date(`${flight.flightDate}T00:00:00`).getTime();

  const updates: {
    scheduled_departure?: string;
    actual_departure: string;
    updated_at: string;
  } = {
    actual_departure: new Date(baseMs + delayHours * 3600000).toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (!flight.scheduledDeparture || Number.isNaN(parsedSched)) {
    updates.scheduled_departure = new Date(baseMs).toISOString();
  }

  const { data, error } = await supabase
    .from('trip_flights')
    .update(updates)
    .eq('id', flight.id)
    .select(FLIGHT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`儲存起飛延誤時數失敗：${error.message}`);
  }

  return mapFlightRow(data as DbTripFlightRow);
}

export async function deleteFlight(flightId: string): Promise<void> {
  const { error } = await supabase.from('trip_flights').delete().eq('id', flightId);
  if (error) {
    throw new Error(`刪除航班失敗：${error.message}`);
  }
}

export async function joinTripByCode(code: string): Promise<void> {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error('請輸入邀請碼');
  }

  const { error } = await supabase.rpc('join_trip', { code: trimmed });
  if (error) {
    throw new Error(`加入旅程失敗：${error.message}`);
  }
}

export async function refreshFlightStatus(flightId: string): Promise<{
  flight: Flight;
  delayHours: number | null;
  delayMinutes: number | null;
  isEstimatedDelay: boolean;
}> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.access_token) {
    throw new Error('請先登入後再更新航班狀態');
  }

  const res = await fetch(`/api/flights/${encodeURIComponent(flightId)}/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  const data = (await res.json()) as {
    flight?: DbTripFlightRow;
    delayHours?: number | null;
    delayMinutes?: number | null;
    isEstimatedDelay?: boolean;
    error?: string;
  };

  if (res.status === 429) {
    throw new Error('使用太頻繁，請稍後再試');
  }
  if (!res.ok || !data.flight) {
    throw new Error(data.error || '無法更新航班即時狀態，請稍後再試');
  }

  return {
    flight: mapFlightRow(data.flight),
    delayHours: data.delayHours ?? null,
    delayMinutes: data.delayMinutes ?? null,
    isEstimatedDelay: Boolean(data.isEstimatedDelay),
  };
}

export async function searchFlightSchedules(params: {
  date: string;
  from?: string;
  to?: string;
  flightNo?: string;
}): Promise<FlightScheduleOption[]> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error(`無法取得登入狀態：${sessionError.message}`);
  }
  if (!session?.access_token) {
    throw new Error('請先登入後再搜尋航班班表');
  }

  const qs = new URLSearchParams();
  qs.set('date', params.date);
  if (params.from?.trim()) qs.set('from', params.from.trim().toUpperCase());
  if (params.to?.trim()) qs.set('to', params.to.trim().toUpperCase());
  if (params.flightNo?.trim()) qs.set('flightNo', params.flightNo.trim().toUpperCase());

  const res = await fetch(`/api/flights/search?${qs.toString()}`, {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });
  const data = (await res.json()) as {
    schedules?: FlightScheduleOption[];
    error?: string;
  };

  if (res.status === 429) {
    throw new Error('使用太頻繁，請稍後再試');
  }
  if (!res.ok) {
    throw new Error(data.error || '無法搜尋定期航班班表，請稍後再試');
  }

  return data.schedules ?? [];
}

