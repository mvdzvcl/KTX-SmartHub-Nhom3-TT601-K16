export type PageId =
  | 'dashboard'
  | 'rooms'
  | 'students'
  | 'billing'
  | 'operations'
  | 'reports'
  | 'campus'
  | 'about';

export type UserRole = 'admin' | 'student';

export interface AuthUser {
  role: UserRole;
  name: string;
  email: string;
  title: string;
  studentId?: string;
  avatarInitials: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  isLeader?: boolean;
  module: string;
  responsibilities: string[];
  initials: string;
  color: string;
}

export interface Building {
  id: string;
  code: string;
  name: string;
  gender: 'Nam' | 'Nữ' | 'Hỗn hợp';
  floors: number;
  description: string;
  managerName: string;
}

export type RoomType = 4 | 6 | 8 | 10;

export type RoomStatus = 'available' | 'almost_full' | 'full' | 'maintenance';

export interface Room {
  occupiedCount?: number;
  id: string;
  buildingId: string;
  code: string;
  floor: number;
  type: RoomType;
  capacity: number;
  pricePerMonth: number;
  status: RoomStatus;
  amenities: string[];
  note?: string;
}

export type StudentStatus = 'active' | 'pending' | 'checked_out' | 'suspended';

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  gender: 'Nam' | 'Nữ';
  dateOfBirth: string;
  className: string;
  faculty: string;
  cccd: string;
  phone: string;
  email: string;
  hometown: string;
  roomId: string | null;
  status: StudentStatus;
  createdAt: string;
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected';

export interface RegistrationApplication {
  id: string;
  studentCode: string;
  fullName: string;
  gender: 'Nam' | 'Nữ';
  className: string;
  faculty: string;
  cccd: string;
  phone: string;
  email: string;
  hometown: string;
  preferredBuildingId: string;
  preferredRoomType: RoomType;
  submittedAt: string;
  status: RegistrationStatus;
  note?: string;
  rejectReason?: string;
  assignedRoomId?: string;
}

export type ContractStatus = 'active' | 'expiring_soon' | 'terminated';

export interface Contract {
  id: string;
  contractCode: string;
  studentId: string;
  roomId: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  deposit: number;
  status: ContractStatus;
  createdAt: string;
  terminationNote?: string;
  transfers?: Array<{ from: string; to: string; date: string }>;
}

export interface UtilityReading {
  id: string;
  roomId: string;
  month: string;
  prevElectricity: number;
  currElectricity: number;
  electricityRate: number;
  prevWater: number;
  currWater: number;
  waterRate: number;
  serviceFee: number;
  recordedAt: string;
  billed: boolean;
}

export type InvoiceStatus = 'paid' | 'unpaid' | 'overdue';

export interface Invoice {
  id: string;
  invoiceCode: string;
  roomId: string;
  studentId?: string;
  month: string;
  roomFee: number;
  electricityUsage: number;
  electricityFee: number;
  waterUsage: number;
  waterFee: number;
  serviceFee: number;
  totalAmount: number;
  dueDate: string;
  status: InvoiceStatus;
  paidAt?: string;
  paymentMethod?: 'Chuyển khoản QR' | 'Tiền mặt';
}

export type MaintenanceCategory =
  | 'Điện'
  | 'Nước'
  | 'Điều hòa / Quạt'
  | 'Nội thất'
  | 'Internet / Wifi'
  | 'Khác';

export type MaintenancePriority = 'low' | 'medium' | 'high';

export type MaintenanceStatus = 'pending' | 'in_progress' | 'resolved';

export interface MaintenanceRequest {
  id: string;
  code: string;
  roomId: string;
  studentId: string;
  category: MaintenanceCategory;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  createdAt: string;
  updatedAt: string;
  assignee?: string;
  resolutionNote?: string;
}

export type ViolationSeverity = 'reminder' | 'warning' | 'disciplinary';

export interface Violation {
  id: string;
  studentId: string;
  roomId: string;
  date: string;
  type: string;
  description: string;
  severity: ViolationSeverity;
  fineAmount: number;
  resolved: boolean;
}

export type AnnouncementCategory =
  | 'Quan trọng'
  | 'Thu phí'
  | 'Bảo trì'
  | 'Sự kiện'
  | 'Nội quy';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  author: string;
  createdAt: string;
  pinned: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  createdAt: string;
  read: boolean;
  targetPage?: PageId;
}

export interface MonthlyRevenuePoint {
  month: string;
  revenue: number;
  unpaid: number;
  occupancyRate: number;
}

export interface GateCheckIn {
  id: string;
  studentId: string;
  roomId: string;
  direction: 'in' | 'out';
  timestamp: string;
  gateName: string;
  onTime: boolean;
}

export type PassRequestType = 'late_curfew' | 'visitor';
export type PassRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PassRequest {
  id: string;
  code: string;
  studentId: string;
  roomId: string;
  type: PassRequestType;
  date: string;
  expectedTime: string;
  visitorName?: string;
  visitorCccd?: string;
  reason: string;
  status: PassRequestStatus;
  createdAt: string;
  reviewNote?: string;
}

export interface LaundryMachine {
  id: string;
  name: string;
  zone: string;
  capacityKg: number;
  status: 'free' | 'running' | 'booked_by_me';
  remainingMin: number;
  mode?: string;
  bookedByStudentId?: string;
}

export interface FacilityBooking {
  id: string;
  facility: string;
  category: 'Thể thao' | 'Tự học';
  time: string;
  location: string;
  slotsLeft: number;
  booked: boolean;
  bookedByStudentId?: string;
}

export interface MarketPost {
  id: string;
  title: string;
  price: number;
  category: 'Học tập' | 'Đồ phòng' | 'Điện tử' | 'Tặng miễn phí';
  roomCode: string;
  sellerName: string;
  phone: string;
  condition: string;
  likes: number;
  liked?: boolean;
  createdAt: string;
}

export interface RoomNote {
  id: string;
  roomId: string;
  author: string;
  text: string;
  time: string;
  createdAt: string;
}

export interface RoomIotState {
  roomId: string;
  acOn: boolean;
  acTemp: number;
  deskLampOn: boolean;
  heaterOn: boolean;
  choreDoneToday: boolean;
  pomodoroSessions: number;
  updatedAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

export interface MockDataBundle {
  buildings: Building[];
  rooms: Room[];
  students: Student[];
  registrations: RegistrationApplication[];
  contracts: Contract[];
  utilityReadings: UtilityReading[];
  invoices: Invoice[];
  maintenanceRequests: MaintenanceRequest[];
  violations: Violation[];
  announcements: Announcement[];
  notifications: AppNotification[];
  revenueHistory: MonthlyRevenuePoint[];
  gateCheckIns: GateCheckIn[];
  passRequests: PassRequest[];
  laundryMachines: LaundryMachine[];
  facilityBookings: FacilityBooking[];
  marketPosts: MarketPost[];
  roomNotes: RoomNote[];
  roomIotStates: RoomIotState[];
}
