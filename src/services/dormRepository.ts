import type { SupabaseClient } from '@supabase/supabase-js';
import schemaSqlRaw from '../../supabase/schema.sql?raw';
import type {
  Announcement,
  AppNotification,
  Building,
  Contract,
  FacilityBooking,
  GateCheckIn,
  Invoice,
  LaundryMachine,
  MaintenanceRequest,
  MarketPost,
  MockDataBundle,
  MonthlyRevenuePoint,
  PageId,
  PassRequest,
  RegistrationApplication,
  Room,
  RoomIotState,
  RoomNote,
  RoomType,
  Student,
  UtilityReading,
  Violation,
} from '../types';

export const SUPABASE_SCHEMA_SQL: string = schemaSqlRaw;

export const SUPABASE_TABLES = [
  'buildings',
  'rooms',
  'students',
  'registrations',
  'contracts',
  'utility_readings',
  'invoices',
  'maintenance_requests',
  'violations',
  'announcements',
  'notifications',
  'revenue_history',
  'gate_checkins',
  'pass_requests',
  'laundry_machines',
  'facility_bookings',
  'market_posts',
  'room_notes',
  'room_iot_states',
] as const;

type RowRecord = Record<string, unknown>;

function toFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toNonNegativeNumber(value: unknown, fallback = 0): number {
  return Math.max(0, toFiniteNumber(value, fallback));
}

function sanitizeDbError(rawMessage: string | undefined, fallback: string): string {
  if (!rawMessage) return fallback;
  const firstLine = rawMessage.split(/\r?\n/)[0]?.trim() ?? '';
  if (!firstLine) return fallback;
  const redacted = firstLine
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-token]')
    .replace(/\b(sb_secret_|sbp_)[A-Za-z0-9_-]+/g, '[redacted-key]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/\b\d{12}\b/g, '[redacted-id]')
    .replace(/\s+at\s+\S+.*/g, '');
  if (!redacted) return fallback;
  return redacted.length > 180 ? `${redacted.slice(0, 177)}...` : redacted;
}

function isMissingTableDbError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message ?? '').toLowerCase();
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

/* ======================== MAPPERS: TS -> DB ======================== */

const mapBuildingToDb = (b: Building): RowRecord => ({
  id: b.id,
  code: b.code,
  name: b.name,
  gender: b.gender,
  floors: b.floors,
  description: b.description,
  manager_name: b.managerName,
});

const mapRoomToDb = (r: Room): RowRecord => ({
  id: r.id,
  building_id: r.buildingId,
  code: r.code,
  floor: r.floor,
  type: r.type,
  capacity: r.capacity,
  price_per_month: r.pricePerMonth,
  status: r.status,
  amenities: r.amenities,
  note: r.note ?? null,
});

const mapStudentToDb = (s: Student): RowRecord => ({
  id: s.id,
  student_code: s.studentCode,
  full_name: s.fullName,
  gender: s.gender,
  date_of_birth: s.dateOfBirth,
  class_name: s.className,
  faculty: s.faculty,
  cccd: s.cccd,
  phone: s.phone,
  email: s.email,
  hometown: s.hometown,
  room_id: s.roomId,
  status: s.status,
  created_at: s.createdAt,
});

export const mapRegistrationToDb = (r: RegistrationApplication): RowRecord => ({
  id: r.id,
  student_code: r.studentCode,
  full_name: r.fullName,
  gender: r.gender,
  class_name: r.className,
  faculty: r.faculty,
  cccd: r.cccd,
  phone: r.phone,
  email: r.email,
  hometown: r.hometown,
  preferred_building_id: r.preferredBuildingId,
  preferred_room_type: r.preferredRoomType,
  submitted_at: r.submittedAt,
  status: r.status,
  note: r.note ?? null,
  reject_reason: r.rejectReason ?? null,
  assigned_room_id: r.assignedRoomId ?? null,
});

const mapContractToDb = (c: Contract): RowRecord => ({
  id: c.id,
  contract_code: c.contractCode,
  student_id: c.studentId,
  room_id: c.roomId,
  start_date: c.startDate,
  end_date: c.endDate,
  monthly_rent: c.monthlyRent,
  deposit: c.deposit,
  status: c.status,
  created_at: c.createdAt,
  termination_note: c.terminationNote ?? null,
  transfers: c.transfers ?? [],
});

const mapUtilityToDb = (u: UtilityReading): RowRecord => ({
  id: u.id,
  room_id: u.roomId,
  month: u.month,
  prev_electricity: u.prevElectricity,
  curr_electricity: u.currElectricity,
  electricity_rate: u.electricityRate,
  prev_water: u.prevWater,
  curr_water: u.currWater,
  water_rate: u.waterRate,
  service_fee: u.serviceFee,
  recorded_at: u.recordedAt,
  billed: u.billed,
});

const mapInvoiceToDb = (i: Invoice): RowRecord => ({
  id: i.id,
  invoice_code: i.invoiceCode,
  room_id: i.roomId,
  student_id: i.studentId ?? null,
  month: i.month,
  room_fee: i.roomFee,
  electricity_usage: i.electricityUsage,
  electricity_fee: i.electricityFee,
  water_usage: i.waterUsage,
  water_fee: i.waterFee,
  service_fee: i.serviceFee,
  total_amount: i.totalAmount,
  due_date: i.dueDate,
  status: i.status,
  paid_at: i.paidAt ?? null,
  payment_method: i.paymentMethod ?? null,
});

const mapMaintenanceToDb = (m: MaintenanceRequest): RowRecord => ({
  id: m.id,
  code: m.code,
  room_id: m.roomId,
  student_id: m.studentId,
  category: m.category,
  title: m.title,
  description: m.description,
  priority: m.priority,
  status: m.status,
  created_at: m.createdAt,
  updated_at: m.updatedAt,
  assignee: m.assignee ?? null,
  resolution_note: m.resolutionNote ?? null,
});

const mapViolationToDb = (v: Violation): RowRecord => ({
  id: v.id,
  student_id: v.studentId,
  room_id: v.roomId,
  date: v.date,
  type: v.type,
  description: v.description,
  severity: v.severity,
  fine_amount: v.fineAmount,
  resolved: v.resolved,
});

const mapAnnouncementToDb = (a: Announcement): RowRecord => ({
  id: a.id,
  title: a.title,
  content: a.content,
  category: a.category,
  author: a.author,
  created_at: a.createdAt,
  pinned: a.pinned,
});

const mapNotificationToDb = (n: AppNotification): RowRecord => ({
  id: n.id,
  title: n.title,
  message: n.message,
  type: n.type,
  created_at: n.createdAt,
  read: n.read,
  target_page: n.targetPage ?? null,
});

const mapRevenueToDb = (r: MonthlyRevenuePoint, index: number): RowRecord => ({
  month: r.month,
  revenue: r.revenue,
  unpaid: r.unpaid,
  occupancy_rate: r.occupancyRate,
  sort_order: index,
});

const mapGateCheckInToDb = (g: GateCheckIn): RowRecord => ({
  id: g.id,
  student_id: g.studentId,
  room_id: g.roomId,
  direction: g.direction,
  timestamp: g.timestamp,
  gate_name: g.gateName,
  on_time: g.onTime,
});

const mapPassRequestToDb = (p: PassRequest): RowRecord => ({
  id: p.id,
  code: p.code,
  student_id: p.studentId,
  room_id: p.roomId,
  type: p.type,
  date: p.date,
  expected_time: p.expectedTime,
  visitor_name: p.visitorName ?? null,
  visitor_cccd: p.visitorCccd ?? null,
  reason: p.reason,
  status: p.status,
  created_at: p.createdAt,
  review_note: p.reviewNote ?? null,
});

const mapLaundryMachineToDb = (m: LaundryMachine): RowRecord => ({
  id: m.id,
  name: m.name,
  zone: m.zone,
  capacity_kg: m.capacityKg,
  status: m.status,
  remaining_min: m.remainingMin,
  mode: m.mode ?? null,
  booked_by_student_id: m.bookedByStudentId ?? null,
});

const mapFacilityBookingToDb = (f: FacilityBooking): RowRecord => ({
  id: f.id,
  facility: f.facility,
  category: f.category,
  time: f.time,
  location: f.location,
  slots_left: f.slotsLeft,
  booked: f.booked,
  booked_by_student_id: f.bookedByStudentId ?? null,
});

const mapMarketPostToDb = (p: MarketPost): RowRecord => ({
  id: p.id,
  title: p.title,
  price: p.price,
  category: p.category,
  room_code: p.roomCode,
  seller_name: p.sellerName,
  phone: p.phone,
  condition: p.condition,
  likes: p.likes,
  liked: Boolean(p.liked),
  created_at: p.createdAt,
});

const mapRoomNoteToDb = (n: RoomNote): RowRecord => ({
  id: n.id,
  room_id: n.roomId,
  author: n.author,
  text: n.text,
  time: n.time,
  created_at: n.createdAt,
});

const mapRoomIotStateToDb = (s: RoomIotState): RowRecord => ({
  room_id: s.roomId,
  ac_on: s.acOn,
  ac_temp: s.acTemp,
  desk_lamp_on: s.deskLampOn,
  heater_on: s.heaterOn,
  chore_done_today: s.choreDoneToday,
  pomodoro_sessions: s.pomodoroSessions,
  updated_at: s.updatedAt,
});

/* ======================== MAPPERS: DB -> TS ======================== */

const mapBuildingFromDb = (row: RowRecord): Building => ({
  id: String(row.id),
  code: String(row.code),
  name: String(row.name),
  gender: row.gender as Building['gender'],
  floors: Math.max(1, toFiniteNumber(row.floors, 1)),
  description: String(row.description ?? ''),
  managerName: String(row.manager_name ?? ''),
});

const mapRoomFromDb = (row: RowRecord): Room => ({
  id: String(row.id),
  buildingId: String(row.building_id),
  code: String(row.code),
  floor: Math.max(1, toFiniteNumber(row.floor, 1)),
  type: toFiniteNumber(row.type, 4) as RoomType,
  capacity: Math.max(1, toFiniteNumber(row.capacity, 4)),
  pricePerMonth: toNonNegativeNumber(row.price_per_month, 0),
  status: row.status as Room['status'],
  amenities: Array.isArray(row.amenities) ? row.amenities.map(String) : [],
  note: row.note ? String(row.note) : undefined,
});

const catalogueCache = new WeakMap<SupabaseClient, {
  until: number;
  result: ReturnType<typeof readCatalogue>;
}>();

export function fetchCatalogue(client: SupabaseClient) {
  const cached = catalogueCache.get(client);
  if (cached && cached.until > Date.now()) return cached.result;
  const result = readCatalogue(client).catch(error => {
    if (catalogueCache.get(client)?.result === result) catalogueCache.delete(client);
    throw error;
  });
  catalogueCache.set(client, { until: Date.now() + 20000, result });
  return result;
}

async function readCatalogue(client: SupabaseClient) {
  const { data, error } = await client.rpc('dorm_catalogue');
  if (error || !Array.isArray(data?.rooms) || !Array.isArray(data?.buildings)) {
    throw new Error('Không tải được danh mục phòng. Kiểm tra cập nhật SQL 20261231.');
  }
  const buildings: Building[] = data.buildings.map(mapBuildingFromDb);
  const rooms: Room[] = data.rooms.map((row: RowRecord) => ({
    ...mapRoomFromDb(row), occupiedCount: toNonNegativeNumber(row.occupied),
  }));
  return { buildings, rooms };
}

const mapStudentFromDb = (row: RowRecord): Student => ({
  id: String(row.id),
  studentCode: String(row.student_code),
  fullName: String(row.full_name),
  gender: row.gender as Student['gender'],
  dateOfBirth: String(row.date_of_birth),
  className: String(row.class_name),
  faculty: String(row.faculty),
  cccd: String(row.cccd),
  phone: String(row.phone),
  email: String(row.email),
  hometown: String(row.hometown ?? ''),
  roomId: row.room_id ? String(row.room_id) : null,
  status: row.status as Student['status'],
  createdAt: String(row.created_at),
});

const mapRegistrationFromDb = (row: RowRecord): RegistrationApplication => ({
  id: String(row.id),
  studentCode: String(row.student_code),
  fullName: String(row.full_name),
  gender: row.gender as RegistrationApplication['gender'],
  className: String(row.class_name),
  faculty: String(row.faculty),
  cccd: String(row.cccd),
  phone: String(row.phone),
  email: String(row.email),
  hometown: String(row.hometown ?? ''),
  preferredBuildingId: String(row.preferred_building_id ?? ''),
  preferredRoomType: Number(row.preferred_room_type) as RoomType,
  submittedAt: String(row.submitted_at),
  status: row.status as RegistrationApplication['status'],
  note: row.note ? String(row.note) : undefined,
  rejectReason: row.reject_reason ? String(row.reject_reason) : undefined,
  assignedRoomId: row.assigned_room_id ? String(row.assigned_room_id) : undefined,
});

const mapContractFromDb = (row: RowRecord): Contract => ({
  id: String(row.id),
  contractCode: String(row.contract_code),
  studentId: String(row.student_id),
  roomId: String(row.room_id),
  startDate: String(row.start_date),
  endDate: String(row.end_date),
  monthlyRent: toNonNegativeNumber(row.monthly_rent, 0),
  deposit: toNonNegativeNumber(row.deposit, 0),
  status: row.status as Contract['status'],
  createdAt: String(row.created_at),
  transfers: Array.isArray(row.transfers) && row.transfers.length ? row.transfers : undefined,
  terminationNote: row.termination_note ? String(row.termination_note) : undefined,
});

const mapUtilityFromDb = (row: RowRecord): UtilityReading => ({
  id: String(row.id),
  roomId: String(row.room_id),
  month: String(row.month),
  prevElectricity: toNonNegativeNumber(row.prev_electricity, 0),
  currElectricity: toNonNegativeNumber(row.curr_electricity, 0),
  electricityRate: toNonNegativeNumber(row.electricity_rate, 0),
  prevWater: toNonNegativeNumber(row.prev_water, 0),
  currWater: toNonNegativeNumber(row.curr_water, 0),
  waterRate: toNonNegativeNumber(row.water_rate, 0),
  serviceFee: toNonNegativeNumber(row.service_fee, 0),
  recordedAt: String(row.recorded_at),
  billed: Boolean(row.billed),
});

const mapInvoiceFromDb = (row: RowRecord): Invoice => ({
  id: String(row.id),
  invoiceCode: String(row.invoice_code),
  roomId: String(row.room_id),
  studentId: row.student_id ? String(row.student_id) : undefined,
  month: String(row.month),
  roomFee: toNonNegativeNumber(row.room_fee, 0),
  electricityUsage: toNonNegativeNumber(row.electricity_usage, 0),
  electricityFee: toNonNegativeNumber(row.electricity_fee, 0),
  waterUsage: toNonNegativeNumber(row.water_usage, 0),
  waterFee: toNonNegativeNumber(row.water_fee, 0),
  serviceFee: toNonNegativeNumber(row.service_fee, 0),
  totalAmount: toNonNegativeNumber(row.total_amount, 0),
  dueDate: String(row.due_date),
  status: row.status as Invoice['status'],
  paidAt: row.paid_at ? String(row.paid_at) : undefined,
  paymentMethod: row.payment_method
    ? (String(row.payment_method) as Invoice['paymentMethod'])
    : undefined,
});

const mapMaintenanceFromDb = (row: RowRecord): MaintenanceRequest => ({
  id: String(row.id),
  code: String(row.code),
  roomId: String(row.room_id),
  studentId: String(row.student_id),
  category: row.category as MaintenanceRequest['category'],
  title: String(row.title),
  description: String(row.description ?? ''),
  priority: row.priority as MaintenanceRequest['priority'],
  status: row.status as MaintenanceRequest['status'],
  createdAt: String(row.created_at),
  updatedAt: String(row.updated_at),
  assignee: row.assignee ? String(row.assignee) : undefined,
  resolutionNote: row.resolution_note ? String(row.resolution_note) : undefined,
});

const mapViolationFromDb = (row: RowRecord): Violation => ({
  id: String(row.id),
  studentId: String(row.student_id),
  roomId: String(row.room_id),
  date: String(row.date),
  type: String(row.type),
  description: String(row.description ?? ''),
  severity: row.severity as Violation['severity'],
  fineAmount: toNonNegativeNumber(row.fine_amount, 0),
  resolved: Boolean(row.resolved),
});

const mapAnnouncementFromDb = (row: RowRecord): Announcement => ({
  id: String(row.id),
  title: String(row.title),
  content: String(row.content),
  category: row.category as Announcement['category'],
  author: String(row.author),
  createdAt: String(row.created_at),
  pinned: Boolean(row.pinned),
});

const mapNotificationFromDb = (row: RowRecord): AppNotification => ({
  id: String(row.id),
  title: String(row.title),
  message: String(row.message),
  type: row.type as AppNotification['type'],
  createdAt: String(row.created_at),
  read: Boolean(row.read),
  targetPage: row.target_page ? (String(row.target_page) as PageId) : undefined,
});

const mapRevenueFromDb = (row: RowRecord): MonthlyRevenuePoint => ({
  month: String(row.month),
  revenue: toNonNegativeNumber(row.revenue, 0),
  unpaid: toNonNegativeNumber(row.unpaid, 0),
  occupancyRate: Math.min(100, toNonNegativeNumber(row.occupancy_rate, 0)),
});

const mapGateCheckInFromDb = (row: RowRecord): GateCheckIn => ({
  id: String(row.id),
  studentId: String(row.student_id),
  roomId: String(row.room_id),
  direction: row.direction === 'out' ? 'out' : 'in',
  timestamp: String(row.timestamp),
  gateName: String(row.gate_name ?? 'Cổng chính KTX'),
  onTime: Boolean(row.on_time),
});

const mapPassRequestFromDb = (row: RowRecord): PassRequest => ({
  id: String(row.id),
  code: String(row.code),
  studentId: String(row.student_id),
  roomId: String(row.room_id),
  type: row.type === 'visitor' ? 'visitor' : 'late_curfew',
  date: String(row.date),
  expectedTime: String(row.expected_time),
  visitorName: row.visitor_name ? String(row.visitor_name) : undefined,
  visitorCccd: row.visitor_cccd ? String(row.visitor_cccd) : undefined,
  reason: String(row.reason ?? ''),
  status: (row.status as PassRequest['status']) ?? 'pending',
  createdAt: String(row.created_at),
  reviewNote: row.review_note ? String(row.review_note) : undefined,
});

const mapLaundryMachineFromDb = (row: RowRecord): LaundryMachine => ({
  id: String(row.id),
  name: String(row.name),
  zone: String(row.zone),
  capacityKg: Math.max(1, toFiniteNumber(row.capacity_kg, 9)),
  status: (row.status as LaundryMachine['status']) ?? 'free',
  remainingMin: toNonNegativeNumber(row.remaining_min, 0),
  mode: row.mode ? String(row.mode) : undefined,
  bookedByStudentId: row.booked_by_student_id ? String(row.booked_by_student_id) : undefined,
});

const mapFacilityBookingFromDb = (row: RowRecord): FacilityBooking => ({
  id: String(row.id),
  facility: String(row.facility),
  category: row.category === 'Thể thao' ? 'Thể thao' : 'Tự học',
  time: String(row.time),
  location: String(row.location),
  slotsLeft: toNonNegativeNumber(row.slots_left, 0),
  booked: Boolean(row.booked),
  bookedByStudentId: row.booked_by_student_id ? String(row.booked_by_student_id) : undefined,
});

const mapMarketPostFromDb = (row: RowRecord): MarketPost => ({
  id: String(row.id),
  title: String(row.title),
  price: toNonNegativeNumber(row.price, 0),
  category: (row.category as MarketPost['category']) ?? 'Học tập',
  roomCode: String(row.room_code),
  sellerName: String(row.seller_name),
  phone: String(row.phone),
  condition: String(row.condition),
  likes: toNonNegativeNumber(row.likes, 0),
  liked: Boolean(row.liked),
  createdAt: String(row.created_at),
});

const mapRoomNoteFromDb = (row: RowRecord): RoomNote => ({
  id: String(row.id),
  roomId: String(row.room_id),
  author: String(row.author),
  text: String(row.text),
  time: String(row.time),
  createdAt: String(row.created_at),
});

const mapRoomIotStateFromDb = (row: RowRecord): RoomIotState => ({
  roomId: String(row.room_id),
  acOn: Boolean(row.ac_on),
  acTemp: Math.min(32, Math.max(16, toFiniteNumber(row.ac_temp, 26))),
  deskLampOn: Boolean(row.desk_lamp_on),
  heaterOn: Boolean(row.heater_on),
  choreDoneToday: Boolean(row.chore_done_today),
  pomodoroSessions: toNonNegativeNumber(row.pomodoro_sessions, 2),
  updatedAt: String(row.updated_at ?? ''),
});

/* ======================== FETCH ALL ======================== */

async function readPages(client: SupabaseClient, table: string, column: string, ascending: boolean) {
  const rows: RowRecord[] = [];
  const primary = table === 'revenue_history' ? 'month' : table === 'room_iot_states' ? 'room_id' : 'id';
  const size = 500;
  for (;;) {
    const query = client.from(table).select('*').order(column, { ascending });
    if (primary !== column) query.order(primary, { ascending: true });
    const { data, error } = await query.range(rows.length, rows.length + size - 1);
    if (error) return { data: null, error };
    rows.push(...data);
    if (data.length < size) return { data: rows, error: null };
  }
}

async function readTables(tasks: Array<() => ReturnType<typeof readPages>>) {
  const results: Awaited<ReturnType<typeof readPages>>[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]();
    }
  }));
  return results;
}

export async function fetchAllFromSupabase(client: SupabaseClient): Promise<{
  bundle: MockDataBundle;
  isEmpty: boolean;
}> {
  const [
    buildingsRes,
    roomsRes,
    studentsRes,
    registrationsRes,
    contractsRes,
    utilitiesRes,
    invoicesRes,
    maintenanceRes,
    violationsRes,
    announcementsRes,
    notificationsRes,
    revenueRes,
    gateCheckInsRes,
    passRequestsRes,
    laundryRes,
    facilityRes,
    marketRes,
    roomNotesRes,
    roomIotRes,
  ] = await readTables([
    () => readPages(client, 'buildings', 'code', true),
    () => readPages(client, 'rooms', 'code', true),
    () => readPages(client, 'students', 'created_at', false),
    () => readPages(client, 'registrations', 'submitted_at', false),
    () => readPages(client, 'contracts', 'created_at', false),
    () => readPages(client, 'utility_readings', 'recorded_at', false),
    () => readPages(client, 'invoices', 'month', false),
    () => readPages(client, 'maintenance_requests', 'created_at', false),
    () => readPages(client, 'violations', 'date', false),
    () => readPages(client, 'announcements', 'created_at', false),
    () => readPages(client, 'notifications', 'created_at', false),
    () => readPages(client, 'revenue_history', 'sort_order', true),
    () => readPages(client, 'gate_checkins', 'timestamp', false),
    () => readPages(client, 'pass_requests', 'created_at', false),
    () => readPages(client, 'laundry_machines', 'id', true),
    () => readPages(client, 'facility_bookings', 'id', true),
    () => readPages(client, 'market_posts', 'id', false),
    () => readPages(client, 'room_notes', 'created_at', false),
    () => readPages(client, 'room_iot_states', 'room_id', true),
  ]);

  const errors = [
    buildingsRes.error,
    roomsRes.error,
    studentsRes.error,
    registrationsRes.error,
    contractsRes.error,
    utilitiesRes.error,
    invoicesRes.error,
    maintenanceRes.error,
    violationsRes.error,
    announcementsRes.error,
    notificationsRes.error,
    revenueRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(sanitizeDbError(errors[0]?.message, 'Không thể tải dữ liệu từ Supabase.'));
  }

  const readOptionalTable = <T,>(
    table: string,
    res: { data: RowRecord[] | null; error: { code?: string; message?: string } | null },
    mapper: (row: RowRecord) => T
  ): T[] => {
    if (res.error) {
      if (!isMissingTableDbError(res.error)) {
        console.warn(`[dormRepository] Failed to read optional table "${table}".`);
      }
      return [];
    }
    return (res.data ?? []).map(mapper);
  };

  const buildings = (buildingsRes.data ?? []).map(mapBuildingFromDb);
  const rooms = (roomsRes.data ?? []).map(mapRoomFromDb);
  const students = (studentsRes.data ?? []).map(mapStudentFromDb);
  const registrations = (registrationsRes.data ?? []).map(mapRegistrationFromDb);
  const contracts = (contractsRes.data ?? []).map(mapContractFromDb);
  const utilityReadings = (utilitiesRes.data ?? []).map(mapUtilityFromDb);
  const invoices = (invoicesRes.data ?? []).map(mapInvoiceFromDb);
  const maintenanceRequests = (maintenanceRes.data ?? []).map(mapMaintenanceFromDb);
  const violations = (violationsRes.data ?? []).map(mapViolationFromDb);
  const announcements = (announcementsRes.data ?? []).map(mapAnnouncementFromDb);
  const notifications = (notificationsRes.data ?? []).map(mapNotificationFromDb);
  const revenueHistory = (revenueRes.data ?? []).map(mapRevenueFromDb);
  const gateCheckIns = readOptionalTable('gate_checkins', gateCheckInsRes, mapGateCheckInFromDb);
  const passRequests = readOptionalTable('pass_requests', passRequestsRes, mapPassRequestFromDb);
  const laundryMachines = readOptionalTable('laundry_machines', laundryRes, mapLaundryMachineFromDb);
  const facilityBookings = readOptionalTable('facility_bookings', facilityRes, mapFacilityBookingFromDb);
  const marketPosts = readOptionalTable('market_posts', marketRes, mapMarketPostFromDb);
  const roomNotes = readOptionalTable('room_notes', roomNotesRes, mapRoomNoteFromDb);
  const roomIotStates = readOptionalTable('room_iot_states', roomIotRes, mapRoomIotStateFromDb);

  const isEmpty = buildings.length === 0 && rooms.length === 0 && students.length === 0;

  return {
    bundle: {
      buildings,
      rooms,
      students,
      registrations,
      contracts,
      utilityReadings,
      invoices,
      maintenanceRequests,
      violations,
      announcements,
      notifications,
      revenueHistory,
      gateCheckIns,
      passRequests,
      laundryMachines,
      facilityBookings,
      marketPosts,
      roomNotes,
      roomIotStates,
    },
    isEmpty,
  };
}

/* ======================== SEED FULL DATABASE ======================== */

async function upsertRows(
  client: SupabaseClient,
  table: string,
  rows: RowRecord[],
  onConflict = 'id'
): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await client.from(table).upsert(rows, { onConflict });
  if (error) {
    throw new Error(
      `Lỗi ghi bảng ${table}: ${sanitizeDbError(error.message, 'Không đủ quyền hoặc dữ liệu không hợp lệ.')}`
    );
  }
}

export async function seedSupabaseDatabase(
  client: SupabaseClient,
  bundle: MockDataBundle
): Promise<void> {
  // Ordered by foreign-key dependency: buildings -> rooms -> students -> children
  await upsertRows(client, 'buildings', bundle.buildings.map(mapBuildingToDb));
  await upsertRows(client, 'rooms', bundle.rooms.map(mapRoomToDb));
  await upsertRows(client, 'students', bundle.students.map(mapStudentToDb));

  await Promise.all([
    upsertRows(client, 'registrations', bundle.registrations.map(mapRegistrationToDb)),
    upsertRows(client, 'contracts', bundle.contracts.map(mapContractToDb)),
    upsertRows(client, 'utility_readings', bundle.utilityReadings.map(mapUtilityToDb)),
    upsertRows(client, 'invoices', bundle.invoices.map(mapInvoiceToDb)),
    upsertRows(client, 'maintenance_requests', bundle.maintenanceRequests.map(mapMaintenanceToDb)),
    upsertRows(client, 'violations', bundle.violations.map(mapViolationToDb)),
    upsertRows(client, 'announcements', bundle.announcements.map(mapAnnouncementToDb)),
    upsertRows(client, 'notifications', bundle.notifications.map(mapNotificationToDb)),
    upsertRows(
      client,
      'revenue_history',
      bundle.revenueHistory.map((pt, idx) => mapRevenueToDb(pt, idx)),
      'month'
    ),
    upsertRows(client, 'gate_checkins', (bundle.gateCheckIns ?? []).map(mapGateCheckInToDb)),
    upsertRows(client, 'pass_requests', (bundle.passRequests ?? []).map(mapPassRequestToDb)),
    upsertRows(client, 'laundry_machines', (bundle.laundryMachines ?? []).map(mapLaundryMachineToDb)),
    upsertRows(client, 'facility_bookings', (bundle.facilityBookings ?? []).map(mapFacilityBookingToDb)),
    upsertRows(client, 'market_posts', (bundle.marketPosts ?? []).map(mapMarketPostToDb)),
    upsertRows(client, 'room_notes', (bundle.roomNotes ?? []).map(mapRoomNoteToDb)),
    upsertRows(
      client,
      'room_iot_states',
      (bundle.roomIotStates ?? []).map(mapRoomIotStateToDb),
      'room_id'
    ),
  ]);
}

/* ======================== INCREMENTAL DIFF SYNC ======================== */

function diffByKey<T>(
  prevItems: T[],
  nextItems: T[],
  getKey: (item: T) => string
): { toUpsert: T[]; toDelete: string[] } {
  const prevMap = new Map<string, string>();
  for (const item of prevItems) {
    prevMap.set(getKey(item), JSON.stringify(item));
  }

  const nextKeys = new Set<string>();
  const toUpsert: T[] = [];
  for (const item of nextItems) {
    const key = getKey(item);
    nextKeys.add(key);
    if (prevMap.get(key) !== JSON.stringify(item)) {
      toUpsert.push(item);
    }
  }

  const toDelete: string[] = [];
  for (const key of prevMap.keys()) {
    if (!nextKeys.has(key)) {
      toDelete.push(key);
    }
  }

  return { toUpsert, toDelete };
}

async function deleteByIds(
  client: SupabaseClient,
  table: string,
  ids: string[],
  keyColumn = 'id'
): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await client.from(table).delete().in(keyColumn, ids);
  if (error) {
    throw new Error(
      `Lỗi xóa bản ghi bảng ${table}: ${sanitizeDbError(error.message, 'Không đủ quyền thực hiện thao tác.')}`
    );
  }
}

export async function syncBundleDiffToSupabase(
  client: SupabaseClient,
  prev: MockDataBundle,
  next: MockDataBundle,
  student = false
): Promise<{ ok: boolean; error?: string; syncedOperations: number }> {
  try {
    let ops = 0;

    if (student) {
      // Student operations never write audit events, notifications or financial data.
      const createRows = async (table: string, rows: RowRecord[]) => {
        if (!rows.length) return;
        const { error } = await client.from(table).insert(rows);
        if (error) throw error;
        ops++;
      };
      await createRows('maintenance_requests', diffByKey(prev.maintenanceRequests, next.maintenanceRequests, x => x.id).toUpsert.map(mapMaintenanceToDb));
      await createRows('pass_requests', diffByKey(prev.passRequests, next.passRequests, x => x.id).toUpsert.map(mapPassRequestToDb));
      await createRows('room_notes', diffByKey(prev.roomNotes, next.roomNotes, x => x.id).toUpsert.map(mapRoomNoteToDb));
      await createRows('market_posts', next.marketPosts.filter(p => !prev.marketPosts.some(old => old.id === p.id)).map(mapMarketPostToDb));
      for (const [table, rows] of [
        ['laundry_machines', diffByKey(prev.laundryMachines, next.laundryMachines, x => x.id).toUpsert.map(mapLaundryMachineToDb)],
        ['facility_bookings', diffByKey(prev.facilityBookings, next.facilityBookings, x => x.id).toUpsert.map(mapFacilityBookingToDb)],
      ] as const) {
        for (const { id, ...fields } of rows) {
          const { error } = await client.from(table).update(fields).eq('id', id).select('id').single();
          if (error) throw error;
          ops++;
        }
      }
      const iot = diffByKey(prev.roomIotStates, next.roomIotStates, x => x.roomId).toUpsert;
      if (iot.length) {
        await upsertRows(client, 'room_iot_states', iot.map(mapRoomIotStateToDb), 'room_id');
        ops++;
      }
      return { ok: true, syncedOperations: ops };
    }
    const dBuildings = diffByKey(prev.buildings, next.buildings, (x) => x.id);
    const dRooms = diffByKey(prev.rooms, next.rooms, (x) => x.id);
    const dStudents = diffByKey(prev.students, next.students, (x) => x.id);
    const dRegs = diffByKey(prev.registrations, next.registrations, (x) => x.id);
    const dContracts = diffByKey(prev.contracts, next.contracts, (x) => x.id);
    const dUtilities = diffByKey(prev.utilityReadings, next.utilityReadings, (x) => x.id);
    const dInvoices = diffByKey(prev.invoices, next.invoices, (x) => x.id);
    const dMaint = diffByKey(prev.maintenanceRequests, next.maintenanceRequests, (x) => x.id);
    const dViolations = diffByKey(prev.violations, next.violations, (x) => x.id);
    const dAnns = diffByKey(prev.announcements, next.announcements, (x) => x.id);
    const dNotis = diffByKey(prev.notifications, next.notifications, (x) => x.id);
    const dRev = diffByKey(prev.revenueHistory, next.revenueHistory, (x) => x.month);
    const dCheckIns = diffByKey(prev.gateCheckIns ?? [], next.gateCheckIns ?? [], (x) => x.id);
    const dPasses = diffByKey(prev.passRequests ?? [], next.passRequests ?? [], (x) => x.id);
    const dLaundry = diffByKey(prev.laundryMachines ?? [], next.laundryMachines ?? [], (x) => x.id);
    const dFacility = diffByKey(prev.facilityBookings ?? [], next.facilityBookings ?? [], (x) => x.id);
    const dMarket = diffByKey(prev.marketPosts ?? [], next.marketPosts ?? [], (x) => x.id);
    const dNotes = diffByKey(prev.roomNotes ?? [], next.roomNotes ?? [], (x) => x.id);
    const dIot = diffByKey(prev.roomIotStates ?? [], next.roomIotStates ?? [], (x) => x.roomId);

    // 1. Upserts in topological FK order
    if (dBuildings.toUpsert.length > 0) {
      await upsertRows(client, 'buildings', dBuildings.toUpsert.map(mapBuildingToDb));
      ops += 1;
    }
    if (dRooms.toUpsert.length > 0) {
      await upsertRows(client, 'rooms', dRooms.toUpsert.map(mapRoomToDb));
      ops += 1;
    }
    if (dStudents.toUpsert.length > 0) {
      await upsertRows(client, 'students', dStudents.toUpsert.map(mapStudentToDb));
      ops += 1;
    }

    const childUpserts: Promise<void>[] = [];
    if (dRegs.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'registrations', dRegs.toUpsert.map(mapRegistrationToDb)));
    }
    if (dContracts.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'contracts', dContracts.toUpsert.map(mapContractToDb)));
    }
    if (dUtilities.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'utility_readings', dUtilities.toUpsert.map(mapUtilityToDb)));
    }
    if (dInvoices.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'invoices', dInvoices.toUpsert.map(mapInvoiceToDb)));
    }
    if (dMaint.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'maintenance_requests', dMaint.toUpsert.map(mapMaintenanceToDb))
      );
    }
    if (dViolations.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'violations', dViolations.toUpsert.map(mapViolationToDb)));
    }
    if (dAnns.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'announcements', dAnns.toUpsert.map(mapAnnouncementToDb)));
    }
    if (dNotis.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(upsertRows(client, 'notifications', dNotis.toUpsert.map(mapNotificationToDb)));
    }
    if (dRev.toUpsert.length > 0) {
      ops += 1;
      const revRows = dRev.toUpsert.map((pt) => {
        const idx = next.revenueHistory.findIndex((r) => r.month === pt.month);
        return mapRevenueToDb(pt, idx >= 0 ? idx : 0);
      });
      childUpserts.push(upsertRows(client, 'revenue_history', revRows, 'month'));
    }
    if (dCheckIns.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'gate_checkins', dCheckIns.toUpsert.map(mapGateCheckInToDb))
      );
    }
    if (dPasses.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'pass_requests', dPasses.toUpsert.map(mapPassRequestToDb))
      );
    }
    if (dLaundry.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'laundry_machines', dLaundry.toUpsert.map(mapLaundryMachineToDb))
      );
    }
    if (dFacility.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'facility_bookings', dFacility.toUpsert.map(mapFacilityBookingToDb))
      );
    }
    if (dMarket.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'market_posts', dMarket.toUpsert.map(mapMarketPostToDb))
      );
    }
    if (dNotes.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'room_notes', dNotes.toUpsert.map(mapRoomNoteToDb))
      );
    }
    if (dIot.toUpsert.length > 0) {
      ops += 1;
      childUpserts.push(
        upsertRows(client, 'room_iot_states', dIot.toUpsert.map(mapRoomIotStateToDb), 'room_id')
      );
    }
    if (childUpserts.length > 0) {
      await Promise.all(childUpserts);
    }

    // 2. Deletes in reverse FK order
    const childDeletes: Promise<void>[] = [];
    if (dRegs.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'registrations', dRegs.toDelete));
    }
    if (dContracts.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'contracts', dContracts.toDelete));
    }
    if (dUtilities.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'utility_readings', dUtilities.toDelete));
    }
    if (dInvoices.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'invoices', dInvoices.toDelete));
    }
    if (dMaint.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'maintenance_requests', dMaint.toDelete));
    }
    if (dViolations.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'violations', dViolations.toDelete));
    }
    if (dAnns.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'announcements', dAnns.toDelete));
    }
    if (dNotis.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'notifications', dNotis.toDelete));
    }
    if (dRev.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'revenue_history', dRev.toDelete, 'month'));
    }
    if (dCheckIns.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'gate_checkins', dCheckIns.toDelete));
    }
    if (dPasses.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'pass_requests', dPasses.toDelete));
    }
    if (dLaundry.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'laundry_machines', dLaundry.toDelete));
    }
    if (dFacility.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'facility_bookings', dFacility.toDelete));
    }
    if (dMarket.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'market_posts', dMarket.toDelete));
    }
    if (dNotes.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'room_notes', dNotes.toDelete));
    }
    if (dIot.toDelete.length > 0) {
      ops += 1;
      childDeletes.push(deleteByIds(client, 'room_iot_states', dIot.toDelete, 'room_id'));
    }
    if (childDeletes.length > 0) {
      await Promise.all(childDeletes);
    }

    if (dStudents.toDelete.length > 0) {
      ops += 1;
      await deleteByIds(client, 'students', dStudents.toDelete);
    }
    if (dRooms.toDelete.length > 0) {
      ops += 1;
      await deleteByIds(client, 'rooms', dRooms.toDelete);
    }
    if (dBuildings.toDelete.length > 0) {
      ops += 1;
      await deleteByIds(client, 'buildings', dBuildings.toDelete);
    }

    return { ok: true, syncedOperations: ops };
  } catch (err) {
    const message =
      err instanceof Error
        ? sanitizeDbError(err.message, 'Lỗi đồng bộ dữ liệu lên Supabase.')
        : 'Lỗi đồng bộ dữ liệu lên Supabase.';
    return { ok: false, error: message, syncedOperations: 0 };
  }
}
