import { supabase } from '../lib/supabase';
import type {
  CreateFlightInput,
  CreateTripInput,
  Flight,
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
}

const TRIP_COLUMNS =
  'id, owner_id, destination, timezone, start_date, end_date, invite_code, current_address, current_lat, current_lng';

const FLIGHT_COLUMNS =
  'id, trip_id, flight_no, flight_date, leg, departure_airport, arrival_airport, scheduled_departure, actual_departure, scheduled_arrival, landed_at, status';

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
    status: row.status || '正常',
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
      status: '正常',
    })
    .select(FLIGHT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`新增航班失敗：${error.message}`);
  }

  return mapFlightRow(data as DbTripFlightRow);
}

export async function updateFlightStatus(
  flightId: string,
  status: FlightStatus
): Promise<Flight> {
  const updates: { status: FlightStatus; landed_at?: string | null } = { status };
  if (status === '已落地') {
    updates.landed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('trip_flights')
    .update(updates)
    .eq('id', flightId)
    .select(FLIGHT_COLUMNS)
    .single();

  if (error) {
    throw new Error(`更新航班狀態失敗：${error.message}`);
  }

  return mapFlightRow(data as DbTripFlightRow);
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
