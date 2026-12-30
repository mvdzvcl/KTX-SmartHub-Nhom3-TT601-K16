import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ACTIVE_PORTAL_MODE,
  ALLOW_ADMIN_PORTAL,
  ALLOW_STUDENT_PORTAL,
  PORTAL_STORAGE_KEY,
} from '../config/portalConfig';
import { INITIAL_MOCK_DATA } from '../data/mockData';
import {
  clearRuntimeSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  registerStudentWithSupabase,
  requestPasswordResetWithSupabase,
  saveRuntimeSupabaseConfig,
  signInAdminWithSupabase,
  signInUnifiedWithSupabase,
  signOutAdminSession,
  testSupabaseConnection,
  updatePasswordWithSupabase,
  verifyAdminSession,
  type SupabaseConfigSource,
  type SupabaseConnectionResult,
} from '../lib/supabaseClient';
import {
  fetchAllFromSupabase,
  seedSupabaseDatabase,
  syncBundleDiffToSupabase,
} from '../services/dormRepository';
import type {
  Announcement,
  AppNotification,
  AuthUser,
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
  PassRequestStatus,
  RegistrationApplication,
  Room,
  RoomIotState,
  RoomNote,
  RoomStatus,
  Student,
  ToastMessage,
  UtilityReading,
  Violation,
} from '../types';

const STORAGE_KEY = PORTAL_STORAGE_KEY;

interface PersistedState {
  data: MockDataBundle;
  theme: 'light' | 'dark';
  user: AuthUser | null;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsToDate(dateStr: string, months: number): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  const base = parts
    ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))
    : new Date();
  const targetMonth = base.getMonth() + months;
  const result = new Date(base.getFullYear(), targetMonth, base.getDate());
  const y = result.getFullYear();
  const m = String(result.getMonth() + 1).padStart(2, '0');
  const d = String(result.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDueDateForMonth(monthStr: string): string {
  const match = /^(\d{4})-(\d{1,2})$/.exec(monthStr.trim());
  if (!match) return addMonthsToDate(todayIsoDate(), 1);
  let year = Number(match[1]);
  let month = Number(match[2]) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}-10`;
}

function toHistoryMonthLabel(monthStr: string): string {
  const match = /^(\d{4})-(\d{1,2})$/.exec(monthStr.trim());
  if (!match) return monthStr;
  return `${String(Number(match[2])).padStart(2, '0')}/${match[1]}`;
}

function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'SV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[words.length - 2][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function computeRoomStatus(room: Room, occupantCount: number): RoomStatus {
  if (room.status === 'maintenance') return 'maintenance';
  if (occupantCount >= room.capacity) return 'full';
  if (
    occupantCount > 0 &&
    (occupantCount >= room.capacity - 1 || occupantCount / room.capacity >= 0.75)
  ) {
    return 'almost_full';
  }
  return 'available';
}

function syncRoomsWithStudents(rooms: Room[], students: Student[]): Room[] {
  const countMap = new Map<string, number>();
  for (const s of students) {
    if (s.roomId && s.status !== 'checked_out') {
      countMap.set(s.roomId, (countMap.get(s.roomId) ?? 0) + 1);
    }
  }
  return rooms.map((room) => {
    const nextStatus = computeRoomStatus(room, countMap.get(room.id) ?? 0);
    return room.status === nextStatus ? room : { ...room, status: nextStatus };
  });
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    data: {
      ...INITIAL_MOCK_DATA,
      rooms: syncRoomsWithStudents(INITIAL_MOCK_DATA.rooms, INITIAL_MOCK_DATA.students),
    },
    theme: 'light',
    user: null,
  };

  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      !parsed ||
      !parsed.data ||
      !Array.isArray(parsed.data.buildings) ||
      !Array.isArray(parsed.data.rooms) ||
      !Array.isArray(parsed.data.students)
    ) {
      return fallback;
    }

    const mergedData: MockDataBundle = {
      buildings: parsed.data.buildings ?? INITIAL_MOCK_DATA.buildings,
      rooms: syncRoomsWithStudents(
        parsed.data.rooms ?? INITIAL_MOCK_DATA.rooms,
        parsed.data.students ?? INITIAL_MOCK_DATA.students
      ),
      students: parsed.data.students ?? INITIAL_MOCK_DATA.students,
      registrations: parsed.data.registrations ?? INITIAL_MOCK_DATA.registrations,
      contracts: parsed.data.contracts ?? INITIAL_MOCK_DATA.contracts,
      utilityReadings: parsed.data.utilityReadings ?? INITIAL_MOCK_DATA.utilityReadings,
      invoices: parsed.data.invoices ?? INITIAL_MOCK_DATA.invoices,
      maintenanceRequests:
        parsed.data.maintenanceRequests ?? INITIAL_MOCK_DATA.maintenanceRequests,
      violations: parsed.data.violations ?? INITIAL_MOCK_DATA.violations,
      announcements: parsed.data.announcements ?? INITIAL_MOCK_DATA.announcements,
      notifications: parsed.data.notifications ?? INITIAL_MOCK_DATA.notifications,
      revenueHistory: parsed.data.revenueHistory ?? INITIAL_MOCK_DATA.revenueHistory,
      gateCheckIns: parsed.data.gateCheckIns ?? INITIAL_MOCK_DATA.gateCheckIns,
      passRequests: parsed.data.passRequests ?? INITIAL_MOCK_DATA.passRequests,
      laundryMachines: parsed.data.laundryMachines ?? INITIAL_MOCK_DATA.laundryMachines,
      facilityBookings: parsed.data.facilityBookings ?? INITIAL_MOCK_DATA.facilityBookings,
      marketPosts: parsed.data.marketPosts ?? INITIAL_MOCK_DATA.marketPosts,
      roomNotes: parsed.data.roomNotes ?? INITIAL_MOCK_DATA.roomNotes,
      roomIotStates: parsed.data.roomIotStates ?? INITIAL_MOCK_DATA.roomIotStates,
    };

    const rawUser = parsed.user ?? null;
    // Never trust a cached localStorage Admin role — only restore after verifying a real Supabase Auth session
    const sanitizedUser =
      rawUser &&
      (rawUser.role === 'admin' ||
        ACTIVE_PORTAL_MODE === 'admin' ||
        (ACTIVE_PORTAL_MODE === 'student' && rawUser.role !== 'student'))
        ? null
        : rawUser;

    return {
      data: mergedData,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      user: sanitizedUser,
    };
  } catch {
    return fallback;
  }
}

export type DbStatus = 'local' | 'connecting' | 'connected' | 'syncing' | 'error';

export interface DormContextValue {
  user: AuthUser | null;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  currentStudent: Student | null;

  dbStatus: DbStatus;
  dbMode: 'local' | 'supabase';
  dbSource: SupabaseConfigSource;
  dbUrl: string;
  dbError: string | null;
  lastSyncedAt: string | null;
  isDatabaseModalOpen: boolean;
  openDatabaseModal: () => void;
  closeDatabaseModal: () => void;
  connectSupabase: (url: string, anonKey: string) => Promise<SupabaseConnectionResult>;
  disconnectSupabase: () => void;
  pullFromSupabase: () => Promise<boolean>;
  seedToSupabase: (useFreshDemo?: boolean) => Promise<boolean>;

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
  toasts: ToastMessage[];

  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;

  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  loginUnified: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (payload: {
    fullName: string;
    studentCode?: string;
    className?: string;
    phone?: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; needsEmailConfirm?: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  loginAsAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  loginAsStudent: (studentId?: string) => void;
  switchRole: (role: 'student', studentId?: string) => void;
  logout: () => void;

  getRoomOccupants: (roomId: string) => Student[];
  getRoomEffectiveStatus: (room: Room) => RoomStatus;
  getBuildingById: (id: string) => Building | undefined;
  getRoomById: (id: string) => Room | undefined;
  getStudentById: (id: string) => Student | undefined;

  addBuilding: (data: Omit<Building, 'id'>) => Building;
  addRoom: (
    data: Omit<Room, 'id' | 'status' | 'amenities'> & {
      status?: RoomStatus;
      amenities?: string[];
    }
  ) => Room;
  updateRoomStatus: (roomId: string, status: RoomStatus, note?: string) => void;
  assignStudentToRoom: (studentId: string, roomId: string) => boolean;
  transferStudentRoom: (studentId: string, newRoomId: string) => boolean;

  addStudent: (
    data: Omit<Student, 'id' | 'createdAt' | 'roomId'> & {
      roomId?: string | null;
      createdAt?: string;
    }
  ) => Student;
  updateStudent: (id: string, data: Partial<Student>) => void;
  deleteStudent: (id: string) => void;

  submitRegistration: (
    data: Omit<RegistrationApplication, 'id' | 'submittedAt' | 'status'> & {
      submittedAt?: string;
    }
  ) => RegistrationApplication;
  approveRegistration: (appId: string, roomId: string, months?: number) => boolean;
  rejectRegistration: (appId: string, reason: string) => void;

  renewContract: (contractId: string, additionalMonths: number) => void;
  terminateContract: (contractId: string, note?: string) => void;

  saveUtilityReading: (
    reading: Omit<UtilityReading, 'id' | 'recordedAt' | 'billed'>
  ) => UtilityReading;
  generateInvoiceFromReading: (readingId: string) => Invoice | null;
  generateAllInvoicesForMonth: (month: string) => number;
  markInvoicePaid: (
    invoiceId: string,
    method?: 'Chuyển khoản QR' | 'Tiền mặt'
  ) => void;

  createMaintenanceRequest: (
    req: Omit<MaintenanceRequest, 'id' | 'code' | 'status' | 'createdAt' | 'updatedAt'>
  ) => MaintenanceRequest;
  updateMaintenanceRequest: (
    id: string,
    updates: Partial<
      Pick<MaintenanceRequest, 'status' | 'assignee' | 'resolutionNote' | 'priority'>
    >
  ) => void;

  addViolation: (v: Omit<Violation, 'id'>) => Violation;
  toggleViolationResolved: (id: string) => void;

  addAnnouncement: (a: Omit<Announcement, 'id' | 'createdAt'>) => Announcement;
  updateAnnouncement: (id: string, data: Partial<Announcement>) => void;
  deleteAnnouncement: (id: string) => void;

  recordGateCheckIn: (
    studentId: string,
    roomId: string,
    direction?: 'in' | 'out',
    gateName?: string
  ) => GateCheckIn;
  createPassRequest: (
    req: Omit<PassRequest, 'id' | 'code' | 'status' | 'createdAt'>
  ) => PassRequest;
  updatePassRequestStatus: (
    id: string,
    status: PassRequestStatus,
    reviewNote?: string
  ) => void;

  toggleLaundryMachine: (machineId: string, studentId?: string, roomCode?: string) => LaundryMachine | null;
  toggleFacilityBooking: (slotId: string, studentId?: string) => FacilityBooking | null;
  toggleMarketPostLike: (postId: string) => void;
  createMarketPost: (post: Omit<MarketPost, 'id' | 'likes' | 'liked' | 'createdAt'>) => MarketPost;
  addRoomNote: (roomId: string, author: string, text: string) => RoomNote;
  updateRoomIotState: (
    roomId: string,
    updates: Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>>
  ) => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const DormContext = createContext<DormContextValue | undefined>(undefined);

export const DormProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadInitialState());
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.includes('type=recovery');
  });
  const clearPasswordRecovery = useCallback(() => setIsPasswordRecovery(false), []);

  const initialDbCfg = useMemo(() => getSupabaseConfig(), []);
  const [dbStatus, setDbStatus] = useState<DbStatus>(
    initialDbCfg.source !== 'none' ? 'connecting' : 'local'
  );
  const [dbMode, setDbMode] = useState<'local' | 'supabase'>('local');
  const [dbSource, setDbSource] = useState<SupabaseConfigSource>(initialDbCfg.source);
  const [dbUrl, setDbUrl] = useState<string>(initialDbCfg.url);
  const [dbError, setDbError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isDatabaseModalOpen, setIsDatabaseModalOpen] = useState(false);

  const dbConnectedRef = useRef<boolean>(false);
  const skipNextSyncRef = useRef<boolean>(false);
  const lastSyncedDataRef = useRef<MockDataBundle>(persisted.data);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());

  const { data, theme, user } = persisted;

  const openDatabaseModal = useCallback(() => setIsDatabaseModalOpen(true), []);
  const closeDatabaseModal = useCallback(() => setIsDatabaseModalOpen(false), []);

  // Sync Tailwind dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist to localStorage (always active as offline cache)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [persisted]);

  // Listen for password recovery & verify any live Supabase Auth session for Admin access
  useEffect(() => {
    const client = getSupabaseClient();
    const { data: authSub } = client
      ? client.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            setIsPasswordRecovery(true);
            setPersisted((prev) => ({ ...prev, user: null }));
          }
        })
      : { data: { subscription: null } };

    if (!ALLOW_ADMIN_PORTAL || (typeof window !== 'undefined' && window.location.hash.includes('type=recovery'))) {
      return () => {
        authSub?.subscription?.unsubscribe();
      };
    }

    let cancelled = false;
    (async () => {
      const res = await verifyAdminSession();
      if (cancelled) return;
      if (res.ok && res.user) {
        const verifiedAdmin: AuthUser = {
          role: 'admin',
          name: res.user.fullName,
          email: res.user.email,
          title: 'Ban Quản lý KTX',
          avatarInitials: getInitials(res.user.fullName),
        };
        setPersisted((prev) =>
          prev.user?.role === 'admin' && prev.user.email === verifiedAdmin.email
            ? prev
            : { ...prev, user: verifiedAdmin }
        );
      } else {
        setPersisted((prev) =>
          prev.user?.role === 'admin' ? { ...prev, user: null } : prev
        );
      }
    })();
    return () => {
      cancelled = true;
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  // Auto-connect to Supabase on mount if configured via .env or runtime config
  useEffect(() => {
    const cfg = getSupabaseConfig();
    if (cfg.source === 'none') return;

    let cancelled = false;
    setDbStatus('connecting');
    setDbSource(cfg.source);
    setDbUrl(cfg.url);

    (async () => {
      const check = await testSupabaseConnection();
      if (cancelled) return;

      if (!check.ok) {
        dbConnectedRef.current = false;
        setDbMode('local');
        setDbStatus('error');
        setDbError(check.error ?? 'Không thể kết nối tới Supabase.');
        return;
      }

      const client = getSupabaseClient();
      if (!client) return;

      dbConnectedRef.current = true;
      setDbMode('supabase');
      setDbError(null);

      if (check.hasData) {
        try {
          const { bundle, isEmpty } = await fetchAllFromSupabase(client);
          if (cancelled) return;
          if (!isEmpty) {
            const normalized: MockDataBundle = {
              ...bundle,
              rooms: syncRoomsWithStudents(bundle.rooms, bundle.students),
              gateCheckIns:
                bundle.gateCheckIns.length > 0
                  ? bundle.gateCheckIns
                  : INITIAL_MOCK_DATA.gateCheckIns,
              passRequests:
                bundle.passRequests.length > 0
                  ? bundle.passRequests
                  : INITIAL_MOCK_DATA.passRequests,
              laundryMachines:
                bundle.laundryMachines.length > 0
                  ? bundle.laundryMachines
                  : INITIAL_MOCK_DATA.laundryMachines,
              facilityBookings:
                bundle.facilityBookings.length > 0
                  ? bundle.facilityBookings
                  : INITIAL_MOCK_DATA.facilityBookings,
              marketPosts:
                bundle.marketPosts.length > 0
                  ? bundle.marketPosts
                  : INITIAL_MOCK_DATA.marketPosts,
              roomNotes:
                bundle.roomNotes.length > 0
                  ? bundle.roomNotes
                  : INITIAL_MOCK_DATA.roomNotes,
              roomIotStates:
                bundle.roomIotStates.length > 0
                  ? bundle.roomIotStates
                  : INITIAL_MOCK_DATA.roomIotStates,
            };
            skipNextSyncRef.current = true;
            lastSyncedDataRef.current = normalized;
            setPersisted((prev) => ({ ...prev, data: normalized }));
          }
          setLastSyncedAt(new Date().toISOString());
          setDbStatus('connected');
        } catch (err) {
          if (cancelled) return;
          setDbStatus('error');
          setDbError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu từ Supabase.');
        }
      } else {
        // Fresh empty Supabase DB: automatically seed demo dataset so cloud DB is live immediately
        try {
          setDbStatus('syncing');
          const seedPayload = lastSyncedDataRef.current;
          await seedSupabaseDatabase(client, seedPayload);
          if (cancelled) return;
          lastSyncedDataRef.current = seedPayload;
          setLastSyncedAt(new Date().toISOString());
          setDbStatus('connected');
        } catch (err) {
          if (cancelled) return;
          setDbStatus('connected');
          setDbError(err instanceof Error ? err.message : null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Incremental sync to Supabase whenever data changes in Supabase mode
  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      lastSyncedDataRef.current = data;
      return;
    }

    if (!dbConnectedRef.current) {
      lastSyncedDataRef.current = data;
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      lastSyncedDataRef.current = data;
      return;
    }

    const prevSnapshot = lastSyncedDataRef.current;
    const nextSnapshot = data;
    lastSyncedDataRef.current = nextSnapshot;

    syncQueueRef.current = syncQueueRef.current.then(async () => {
      if (!dbConnectedRef.current) return;
      setDbStatus('syncing');
      const res = await syncBundleDiffToSupabase(client, prevSnapshot, nextSnapshot);
      if (!dbConnectedRef.current) return;
      if (res.ok) {
        setDbStatus('connected');
        setDbError(null);
        if (res.syncedOperations > 0) {
          setLastSyncedAt(new Date().toISOString());
        }
      } else {
        setDbStatus('error');
        setDbError(res.error ?? 'Đồng bộ lên Supabase thất bại.');
      }
    });
  }, [data]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const pushNotification = useCallback(
    (
      updater: (prev: MockDataBundle) => MockDataBundle,
      notification?: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
    ) => {
      setPersisted((prev) => {
        const nextData = updater(prev.data);
        const nextNotifications = notification
          ? [
              {
                ...notification,
                id: generateId('noti'),
                createdAt: new Date().toISOString(),
                read: false,
              },
              ...nextData.notifications,
            ].slice(0, 30)
          : nextData.notifications;

        return {
          ...prev,
          data: {
            ...nextData,
            notifications: nextNotifications,
          },
        };
      });
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const currentStudent = useMemo<Student | null>(() => {
    if (!user || user.role !== 'student') return null;
    if (user.studentId) {
      const found = data.students.find((s) => s.id === user.studentId);
      if (found) return found;
    }
    return data.students.find((s) => s.status === 'active') ?? data.students[0] ?? null;
  }, [user, data.students]);

  // Lookup helpers
  const getRoomOccupants = useCallback(
    (roomId: string): Student[] => {
      return data.students.filter(
        (s) => s.roomId === roomId && s.status !== 'checked_out'
      );
    },
    [data.students]
  );

  const getRoomEffectiveStatus = useCallback(
    (room: Room): RoomStatus => {
      const occupantCount = data.students.filter(
        (s) => s.roomId === room.id && s.status !== 'checked_out'
      ).length;
      return computeRoomStatus(room, occupantCount);
    },
    [data.students]
  );

  const getBuildingById = useCallback(
    (id: string) => data.buildings.find((b) => b.id === id),
    [data.buildings]
  );

  const getRoomById = useCallback(
    (id: string) => data.rooms.find((r) => r.id === id),
    [data.rooms]
  );

  const getStudentById = useCallback(
    (id: string) => data.students.find((s) => s.id === id),
    [data.students]
  );

  // Auth helpers
  const buildStudentAuthUser = useCallback((student: Student): AuthUser => {
    return {
      role: 'student',
      name: student.fullName,
      email: student.email,
      title: `Sinh viên · ${student.studentCode}`,
      studentId: student.id,
      avatarInitials: getInitials(student.fullName),
    };
  }, []);

  const loginUnified = useCallback(
    async (identifier: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        return {
          ok: false,
          error: 'Vui lòng nhập đầy đủ email/mã sinh viên và mật khẩu.',
        };
      }

      // 1. Real server-side authentication for any email (handles BOTH Admin & registered Students)
      if (trimmedId.includes('@')) {
        const authRes = await signInUnifiedWithSupabase(trimmedId, password);
        if (authRes.ok && authRes.user) {
          if (authRes.role === 'admin') {
            if (!ALLOW_ADMIN_PORTAL) {
              await signOutAdminSession();
              return {
                ok: false,
                error: 'Tài khoản Quản trị vui lòng đăng nhập trên ứng dụng KTX Admin.',
              };
            }
            const adminUser: AuthUser = {
              role: 'admin',
              name: authRes.user.fullName,
              email: authRes.user.email,
              title: 'Ban Quản lý KTX',
              avatarInitials: getInitials(authRes.user.fullName),
            };
            setPersisted((prev) => ({ ...prev, user: adminUser }));
            setActivePage('dashboard');
            setGlobalSearch('');
            addToast({
              type: 'success',
              title: 'Đăng nhập thành công',
              message: `Chào mừng ${adminUser.name} đến với KTX Admin.`,
            });
            return { ok: true };
          }

          if (!ALLOW_STUDENT_PORTAL) {
            await signOutAdminSession();
            return {
              ok: false,
              error: 'Tài khoản này chưa được cấp quyền Ban Quản lý KTX.',
            };
          }

          const matched = data.students.find(
            (s) => s.email.toLowerCase() === authRes.user!.email.toLowerCase()
          );
          const studentUser: AuthUser = matched
            ? buildStudentAuthUser(matched)
            : {
                role: 'student',
                name: authRes.user.fullName,
                email: authRes.user.email,
                title: authRes.user.studentCode
                  ? `Sinh viên · ${authRes.user.studentCode}`
                  : 'Sinh viên nội trú',
                studentId: undefined,
                avatarInitials: getInitials(authRes.user.fullName),
              };
          setPersisted((prev) => ({ ...prev, user: studentUser }));
          setActivePage('dashboard');
          setGlobalSearch('');
          addToast({
            type: 'success',
            title: 'Đăng nhập thành công',
            message: `Xin chào ${studentUser.name}.`,
          });
          return { ok: true };
        }

        // If the server explicitly rejected the password and it's NOT a demo student credential, return error
        if (!authRes.invalidCredentials) {
          return {
            ok: false,
            error: authRes.error ?? 'Không thể đăng nhập lúc này.',
          };
        }
      }

      // 2. Demo Student fallback ONLY (strictly NEVER grants Admin access)
      if (ALLOW_STUDENT_PORTAL && password === 'sv2026@demo') {
        const matchedStudent = data.students.find(
          (s) =>
            s.email.toLowerCase() === trimmedId.toLowerCase() ||
            s.studentCode.toLowerCase() === trimmedId.toLowerCase()
        );
        if (matchedStudent) {
          const studentUser = buildStudentAuthUser(matchedStudent);
          setPersisted((prev) => ({ ...prev, user: studentUser }));
          setActivePage('dashboard');
          setGlobalSearch('');
          addToast({
            type: 'success',
            title: 'Đăng nhập Cổng Sinh viên',
            message: `Xin chào ${matchedStudent.fullName} (${matchedStudent.studentCode}).`,
          });
          return { ok: true };
        }
      }

      return {
        ok: false,
        error: 'Email/mã sinh viên hoặc mật khẩu không chính xác.',
      };
    },
    [addToast, buildStudentAuthUser, data.students]
  );

  const registerAccount = useCallback(
    async (payload: {
      fullName: string;
      studentCode?: string;
      className?: string;
      phone?: string;
      email: string;
      password: string;
    }): Promise<{ ok: boolean; needsEmailConfirm?: boolean; error?: string }> => {
      if (!ALLOW_STUDENT_PORTAL) {
        return {
          ok: false,
          error: 'Chức năng tạo tài khoản chỉ dành cho Sinh viên.',
        };
      }
      const res = await registerStudentWithSupabase(payload);
      if (!res.ok || !res.user) {
        return { ok: false, error: res.error ?? 'Không thể tạo tài khoản.' };
      }

      if (!res.needsEmailConfirm) {
        const matched = data.students.find(
          (s) => s.email.toLowerCase() === res.user!.email.toLowerCase()
        );
        const studentUser: AuthUser = matched
          ? buildStudentAuthUser(matched)
          : {
              role: 'student',
              name: res.user.fullName,
              email: res.user.email,
              title: res.user.studentCode
                ? `Sinh viên · ${res.user.studentCode}`
                : 'Sinh viên nội trú',
              studentId: undefined,
              avatarInitials: getInitials(res.user.fullName),
            };
        setPersisted((prev) => ({ ...prev, user: studentUser }));
        setActivePage('dashboard');
        setGlobalSearch('');
        addToast({
          type: 'success',
          title: 'Tạo tài khoản thành công',
          message: `Chào mừng ${studentUser.name} đến với KTX SmartHub.`,
        });
      }
      return { ok: true, needsEmailConfirm: res.needsEmailConfirm };
    },
    [addToast, buildStudentAuthUser, data.students]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      return { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ.' };
    }
    return requestPasswordResetWithSupabase(trimmed);
  }, []);

  const updateUserPassword = useCallback(
    async (newPassword: string) => {
      if (newPassword.length < 6) {
        return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
      }
      const res = await updatePasswordWithSupabase(newPassword);
      if (!res.ok) return res;

      setIsPasswordRecovery(false);
      if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      // Check whether the recovered account is Admin or Student and sign right in
      const adminCheck = await verifyAdminSession();
      if (adminCheck.ok && adminCheck.user && ALLOW_ADMIN_PORTAL) {
        const adminUser: AuthUser = {
          role: 'admin',
          name: adminCheck.user.fullName,
          email: adminCheck.user.email,
          title: 'Ban Quản lý KTX',
          avatarInitials: getInitials(adminCheck.user.fullName),
        };
        setPersisted((prev) => ({ ...prev, user: adminUser }));
      }
      addToast({
        type: 'success',
        title: 'Đã cập nhật mật khẩu',
        message: 'Mật khẩu mới của bạn đã được lưu an toàn.',
      });
      return { ok: true };
    },
    [addToast]
  );

  const loginAsAdmin = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!ALLOW_ADMIN_PORTAL) {
        const msg =
          'Vui lòng sử dụng KTX Admin (hoặc đường dẫn /admin) để đăng nhập Ban Quản lý.';
        addToast({
          type: 'warning',
          title: 'Cổng Sinh viên độc lập',
          message: msg,
        });
        return { ok: false, error: msg };
      }

      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu Quản trị.' };
      }

      const authRes = await signInAdminWithSupabase(trimmedEmail, password);
      if (!authRes.ok || !authRes.user) {
        return {
          ok: false,
          error: authRes.error ?? 'Email hoặc mật khẩu Quản trị không chính xác.',
        };
      }

      const adminUser: AuthUser = {
        role: 'admin',
        name: authRes.user.fullName,
        email: authRes.user.email,
        title: 'Ban Quản lý KTX',
        avatarInitials: getInitials(authRes.user.fullName),
      };
      setPersisted((prev) => ({ ...prev, user: adminUser }));
      setActivePage('dashboard');
      setGlobalSearch('');
      addToast({
        type: 'success',
        title: 'Đăng nhập thành công',
        message: `Chào mừng ${adminUser.name} đến với KTX Admin.`,
      });
      return { ok: true };
    },
    [addToast]
  );

  const loginAsStudent = useCallback(
    (studentId?: string) => {
      if (!ALLOW_STUDENT_PORTAL) {
        addToast({
          type: 'warning',
          title: 'Cổng Ban Quản lý độc lập',
          message: 'Vui lòng sử dụng KTX SmartHub (hoặc đường dẫn /student) cho tài khoản Sinh viên.',
        });
        return;
      }
      const target =
        (studentId ? data.students.find((s) => s.id === studentId) : undefined) ??
        data.students.find((s) => s.id === 'st-01') ??
        data.students.find((s) => s.status === 'active') ??
        data.students[0];

      if (!target) {
        addToast({
          type: 'error',
          title: 'Không tìm thấy tài khoản sinh viên',
          message: 'Vui lòng khôi phục dữ liệu mẫu hoặc thử lại.',
        });
        return;
      }

      const studentUser = buildStudentAuthUser(target);
      setPersisted((prev) => ({ ...prev, user: studentUser }));
      setActivePage('dashboard');
      setGlobalSearch('');
      addToast({
        type: 'success',
        title: 'Đăng nhập Cổng Sinh viên',
        message: `Xin chào ${target.fullName} (${target.studentCode}).`,
      });
    },
    [addToast, buildStudentAuthUser, data.students]
  );

  const switchRole = useCallback(
    (role: 'student', studentId?: string) => {
      if (role !== 'student' || !ALLOW_STUDENT_PORTAL) return;
      const target =
        (studentId ? data.students.find((s) => s.id === studentId) : undefined) ??
        data.students.find((s) => s.id === 'st-01') ??
        data.students.find((s) => s.status === 'active') ??
        data.students[0];

      if (!target) return;
      const studentUser = buildStudentAuthUser(target);
      setPersisted((prev) => ({ ...prev, user: studentUser }));
      setActivePage('dashboard');
      setGlobalSearch('');
      addToast({
        type: 'info',
        title: 'Đã chuyển sang Cổng Sinh viên',
        message: `Đang xem dưới tài khoản ${target.fullName} (${target.studentCode}).`,
      });
    },
    [addToast, buildStudentAuthUser, data.students]
  );

  const logout = useCallback(() => {
    void signOutAdminSession();
    setPersisted((prev) => ({ ...prev, user: null }));
    setGlobalSearch('');
    setActivePage('dashboard');
    addToast({
      type: 'info',
      title: 'Đã đăng xuất',
      message: 'Hẹn gặp lại bạn tại KTX SmartHub.',
    });
  }, [addToast]);

  // Buildings & Rooms
  const addBuilding = useCallback(
    (input: Omit<Building, 'id'>): Building => {
      const created: Building = { ...input, id: generateId('b') };
      pushNotification(
        (prev) => ({ ...prev, buildings: [...prev.buildings, created] }),
        {
          title: 'Thêm tòa nhà mới',
          message: `Đã khởi tạo ${created.name} (${created.code}, ${created.floors} tầng).`,
          type: 'success',
          targetPage: 'rooms',
        }
      );
      addToast({
        type: 'success',
        title: 'Đã thêm tòa nhà mới',
        message: `${created.name} đã sẵn sàng quản lý phòng.`,
      });
      return created;
    },
    [addToast, pushNotification]
  );

  const addRoom = useCallback(
    (
      input: Omit<Room, 'id' | 'status' | 'amenities'> & {
        status?: RoomStatus;
        amenities?: string[];
      }
    ): Room => {
      const created: Room = {
        ...input,
        id: generateId('r'),
        status: input.status ?? 'available',
        amenities: input.amenities ?? ['Điều hòa', 'Wifi tốc độ cao', 'Tủ cá nhân', 'Bàn học'],
      };
      pushNotification(
        (prev) => ({
          ...prev,
          rooms: syncRoomsWithStudents([...prev.rooms, created], prev.students),
        }),
        {
          title: 'Thêm phòng mới',
          message: `Phòng ${created.code} (${created.capacity} giường) vừa được thêm vào hệ thống.`,
          type: 'success',
          targetPage: 'rooms',
        }
      );
      addToast({
        type: 'success',
        title: `Đã tạo phòng ${created.code}`,
        message: `Loại ${created.capacity} người · Tầng ${created.floor}.`,
      });
      return created;
    },
    [addToast, pushNotification]
  );

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus, note?: string) => {
      const targetRoom = data.rooms.find((r) => r.id === roomId);
      if (!targetRoom) return;

      pushNotification((prev) => {
        const occupants = prev.students.filter(
          (s) => s.roomId === roomId && s.status !== 'checked_out'
        ).length;
        const nextRooms = prev.rooms.map((r) => {
          if (r.id !== roomId) return r;
          const resolvedStatus =
            status === 'maintenance'
              ? 'maintenance'
              : computeRoomStatus({ ...r, status }, occupants);
          return {
            ...r,
            status: resolvedStatus,
            note: note !== undefined ? note : r.note,
          };
        });
        return { ...prev, rooms: nextRooms };
      });

      addToast({
        type: 'success',
        title: `Đã cập nhật phòng ${targetRoom.code}`,
        message:
          status === 'maintenance'
            ? 'Phòng đã chuyển sang trạng thái bảo trì.'
            : 'Trạng thái phòng đã được cập nhật.',
      });
    },
    [addToast, data.rooms, pushNotification]
  );

  const assignStudentToRoom = useCallback(
    (studentId: string, roomId: string): boolean => {
      const student = data.students.find((s) => s.id === studentId);
      const room = data.rooms.find((r) => r.id === roomId);

      if (!student || !room) {
        addToast({
          type: 'error',
          title: 'Không thể xếp phòng',
          message: 'Thông tin sinh viên hoặc phòng không tồn tại.',
        });
        return false;
      }

      if (room.status === 'maintenance') {
        addToast({
          type: 'error',
          title: `Phòng ${room.code} đang bảo trì`,
          message: 'Vui lòng chọn phòng khác đang hoạt động.',
        });
        return false;
      }

      const occupants = data.students.filter(
        (s) => s.roomId === roomId && s.status !== 'checked_out' && s.id !== studentId
      );
      if (occupants.length >= room.capacity) {
        addToast({
          type: 'error',
          title: `Phòng ${room.code} đã đủ người`,
          message: `Phòng đã đạt sức chứa tối đa ${room.capacity}/${room.capacity} giường.`,
        });
        return false;
      }

      const today = todayIsoDate();
      pushNotification(
        (prev) => {
          const nextStudents = prev.students.map((s) =>
            s.id === studentId ? { ...s, roomId, status: 'active' as const } : s
          );

          const hasOpenContract = prev.contracts.some(
            (c) => c.studentId === studentId && c.status !== 'terminated'
          );

          const nextContracts: Contract[] = hasOpenContract
            ? prev.contracts.map((c) =>
                c.studentId === studentId && c.status !== 'terminated'
                  ? { ...c, roomId, monthlyRent: room.pricePerMonth }
                  : c
              )
            : [
                {
                  id: generateId('ct'),
                  contractCode: `HD-KTX-${new Date().getFullYear()}-${String(
                    prev.contracts.length + 1
                  ).padStart(3, '0')}`,
                  studentId,
                  roomId,
                  startDate: today,
                  endDate: addMonthsToDate(today, 6),
                  monthlyRent: room.pricePerMonth,
                  deposit: room.pricePerMonth,
                  status: 'active',
                  createdAt: today,
                },
                ...prev.contracts,
              ];

          return {
            ...prev,
            students: nextStudents,
            contracts: nextContracts,
            rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
          };
        },
        {
          title: 'Xếp phòng thành công',
          message: `Sinh viên ${student.fullName} (${student.studentCode}) đã được xếp vào phòng ${room.code}.`,
          type: 'success',
          targetPage: 'rooms',
        }
      );

      addToast({
        type: 'success',
        title: 'Xếp phòng thành công',
        message: `${student.fullName} đã được xếp vào phòng ${room.code}.`,
      });
      return true;
    },
    [addToast, data.rooms, data.students, pushNotification]
  );

  const transferStudentRoom = useCallback(
    (studentId: string, newRoomId: string): boolean => {
      const student = data.students.find((s) => s.id === studentId);
      const targetRoom = data.rooms.find((r) => r.id === newRoomId);

      if (!student || !targetRoom) {
        addToast({
          type: 'error',
          title: 'Không thể chuyển phòng',
          message: 'Không tìm thấy thông tin sinh viên hoặc phòng đích.',
        });
        return false;
      }

      if (student.roomId === newRoomId) {
        addToast({
          type: 'warning',
          title: 'Trùng phòng hiện tại',
          message: `${student.fullName} hiện đang ở phòng ${targetRoom.code}.`,
        });
        return false;
      }

      if (targetRoom.status === 'maintenance') {
        addToast({
          type: 'error',
          title: `Phòng ${targetRoom.code} đang bảo trì`,
          message: 'Không thể chuyển sinh viên sang phòng đang sửa chữa.',
        });
        return false;
      }

      const targetOccupants = data.students.filter(
        (s) => s.roomId === newRoomId && s.status !== 'checked_out'
      );
      if (targetOccupants.length >= targetRoom.capacity) {
        addToast({
          type: 'error',
          title: `Phòng ${targetRoom.code} đã đầy`,
          message: 'Vui lòng chọn phòng khác còn giường trống.',
        });
        return false;
      }

      const oldRoom = student.roomId
        ? data.rooms.find((r) => r.id === student.roomId)
        : undefined;

      pushNotification(
        (prev) => {
          const nextStudents = prev.students.map((s) =>
            s.id === studentId ? { ...s, roomId: newRoomId, status: 'active' as const } : s
          );
          const nextContracts = prev.contracts.map((c) =>
            c.studentId === studentId && c.status !== 'terminated'
              ? { ...c, roomId: newRoomId, monthlyRent: targetRoom.pricePerMonth }
              : c
          );

          return {
            ...prev,
            students: nextStudents,
            contracts: nextContracts,
            rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
          };
        },
        {
          title: 'Chuyển phòng nội trú',
          message: `${student.fullName} đã chuyển từ phòng ${oldRoom?.code ?? 'Chưa xếp'} sang phòng ${targetRoom.code}.`,
          type: 'info',
          targetPage: 'rooms',
        }
      );

      addToast({
        type: 'success',
        title: 'Chuyển phòng thành công',
        message: `${student.fullName} → Phòng ${targetRoom.code}. Hợp đồng đã được đồng bộ.`,
      });
      return true;
    },
    [addToast, data.rooms, data.students, pushNotification]
  );

  // Students
  const addStudent = useCallback(
    (
      input: Omit<Student, 'id' | 'createdAt' | 'roomId'> & {
        roomId?: string | null;
        createdAt?: string;
      }
    ): Student => {
      const created: Student = {
        ...input,
        id: generateId('st'),
        roomId: input.roomId ?? null,
        createdAt: input.createdAt ?? todayIsoDate(),
      };
      pushNotification(
        (prev) => {
          const nextStudents = [created, ...prev.students];
          return {
            ...prev,
            students: nextStudents,
            rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
          };
        },
        {
          title: 'Thêm hồ sơ sinh viên',
          message: `Đã thêm sinh viên ${created.fullName} (${created.studentCode}).`,
          type: 'success',
          targetPage: 'students',
        }
      );
      addToast({
        type: 'success',
        title: 'Đã thêm sinh viên',
        message: `${created.fullName} (${created.studentCode}) đã được lưu.`,
      });
      return created;
    },
    [addToast, pushNotification]
  );

  const updateStudent = useCallback(
    (id: string, updates: Partial<Student>) => {
      const target = data.students.find((s) => s.id === id);
      if (!target) return;

      pushNotification((prev) => {
        const isCheckingOut = updates.status === 'checked_out';
        const nextStudents = prev.students.map((s) => {
          if (s.id !== id) return s;
          return {
            ...s,
            ...updates,
            id: s.id,
            roomId: isCheckingOut ? null : updates.roomId !== undefined ? updates.roomId : s.roomId,
          };
        });

        const nextContracts = isCheckingOut
          ? prev.contracts.map((c) =>
              c.studentId === id && c.status !== 'terminated'
                ? {
                    ...c,
                    status: 'terminated' as const,
                    terminationNote: 'Sinh viên đã trả phòng / chuyển trạng thái rời KTX',
                  }
                : c
            )
          : prev.contracts;

        return {
          ...prev,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
        };
      });

      // Keep logged-in student auth header synced if editing self
      setPersisted((prev) => {
        if (prev.user?.role === 'student' && prev.user.studentId === id) {
          const nextName = updates.fullName ?? prev.user.name;
          const nextEmail = updates.email ?? prev.user.email;
          const nextCode = updates.studentCode ?? target.studentCode;
          return {
            ...prev,
            user: {
              ...prev.user,
              name: nextName,
              email: nextEmail,
              title: `Sinh viên · ${nextCode}`,
              avatarInitials: getInitials(nextName),
            },
          };
        }
        return prev;
      });

      addToast({
        type: 'success',
        title: 'Đã cập nhật hồ sơ',
        message: `Thông tin sinh viên ${updates.fullName ?? target.fullName} đã được lưu.`,
      });
    },
    [addToast, data.students, pushNotification]
  );

  const deleteStudent = useCallback(
    (id: string) => {
      const target = data.students.find((s) => s.id === id);
      if (!target) return;

      pushNotification((prev) => {
        const nextStudents = prev.students.filter((s) => s.id !== id);
        const nextContracts = prev.contracts.map((c) =>
          c.studentId === id && c.status !== 'terminated'
            ? {
                ...c,
                status: 'terminated' as const,
                terminationNote: 'Hồ sơ sinh viên đã bị xóa khỏi hệ thống',
              }
            : c
        );
        return {
          ...prev,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
        };
      });

      addToast({
        type: 'info',
        title: 'Đã xóa hồ sơ sinh viên',
        message: `${target.fullName} (${target.studentCode}) đã được gỡ khỏi danh sách.`,
      });
    },
    [addToast, data.students, pushNotification]
  );

  // Registrations & Contracts
  const submitRegistration = useCallback(
    (
      input: Omit<RegistrationApplication, 'id' | 'submittedAt' | 'status'> & {
        submittedAt?: string;
      }
    ): RegistrationApplication => {
      const created: RegistrationApplication = {
        ...input,
        id: generateId('reg'),
        submittedAt: input.submittedAt ?? todayIsoDate(),
        status: 'pending',
      };
      pushNotification(
        (prev) => ({
          ...prev,
          registrations: [created, ...prev.registrations],
        }),
        {
          title: 'Đơn đăng ký nội trú mới',
          message: `${created.fullName} (${created.studentCode}) vừa gửi đơn đăng ký KTX.`,
          type: 'info',
          targetPage: 'students',
        }
      );
      addToast({
        type: 'success',
        title: 'Gửi đơn đăng ký thành công',
        message: 'Đơn đã được chuyển tới Ban Quản lý KTX để xét duyệt.',
      });
      return created;
    },
    [addToast, pushNotification]
  );

  const approveRegistration = useCallback(
    (appId: string, roomId: string, months = 6): boolean => {
      const app = data.registrations.find((r) => r.id === appId);
      const room = data.rooms.find((r) => r.id === roomId);

      if (!app || !room) {
        addToast({
          type: 'error',
          title: 'Không thể duyệt đơn',
          message: 'Đơn đăng ký hoặc phòng được chọn không tồn tại.',
        });
        return false;
      }

      if (room.status === 'maintenance') {
        addToast({
          type: 'error',
          title: `Phòng ${room.code} đang bảo trì`,
          message: 'Vui lòng chọn một phòng đang hoạt động.',
        });
        return false;
      }

      const occupants = data.students.filter(
        (s) => s.roomId === roomId && s.status !== 'checked_out'
      );
      if (occupants.length >= room.capacity) {
        addToast({
          type: 'error',
          title: `Phòng ${room.code} đã hết chỗ`,
          message: 'Vui lòng chọn phòng khác còn giường trống.',
        });
        return false;
      }

      const today = todayIsoDate();
      pushNotification(
        (prev) => {
          const existingStudent = prev.students.find(
            (s) =>
              s.studentCode.toLowerCase() === app.studentCode.toLowerCase() ||
              s.email.toLowerCase() === app.email.toLowerCase()
          );

          let studentId: string;
          let nextStudents: Student[];

          if (existingStudent) {
            studentId = existingStudent.id;
            nextStudents = prev.students.map((s) =>
              s.id === existingStudent.id
                ? { ...s, roomId, status: 'active' as const }
                : s
            );
          } else {
            studentId = generateId('st');
            const newStudent: Student = {
              id: studentId,
              studentCode: app.studentCode,
              fullName: app.fullName,
              gender: app.gender,
              dateOfBirth: '2006-08-15',
              className: app.className,
              faculty: app.faculty,
              cccd: app.cccd,
              phone: app.phone,
              email: app.email,
              hometown: app.hometown,
              roomId,
              status: 'active',
              createdAt: today,
            };
            nextStudents = [newStudent, ...prev.students];
          }

          const nextRegistrations = prev.registrations.map((r) =>
            r.id === appId
              ? {
                  ...r,
                  status: 'approved' as const,
                  assignedRoomId: roomId,
                  rejectReason: undefined,
                }
              : r
          );

          // Terminate any old active contract for same student before creating new one
          const updatedOldContracts = prev.contracts.map((c) =>
            c.studentId === studentId && c.status !== 'terminated'
              ? {
                  ...c,
                  status: 'terminated' as const,
                  terminationNote: 'Thay thế bởi hợp đồng đăng ký mới',
                }
              : c
          );

          const newContract: Contract = {
            id: generateId('ct'),
            contractCode: `HD-KTX-${new Date().getFullYear()}-${String(
              prev.contracts.length + 1
            ).padStart(3, '0')}`,
            studentId,
            roomId,
            startDate: today,
            endDate: addMonthsToDate(today, months),
            monthlyRent: room.pricePerMonth,
            deposit: room.pricePerMonth,
            status: 'active',
            createdAt: today,
          };

          return {
            ...prev,
            students: nextStudents,
            registrations: nextRegistrations,
            contracts: [newContract, ...updatedOldContracts],
            rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
          };
        },
        {
          title: 'Đã duyệt đơn đăng ký',
          message: `Đơn của ${app.fullName} đã được duyệt, xếp phòng ${room.code} và khởi tạo hợp đồng ${months} tháng.`,
          type: 'success',
          targetPage: 'students',
        }
      );

      addToast({
        type: 'success',
        title: 'Duyệt đơn & xếp phòng thành công',
        message: `${app.fullName} → Phòng ${room.code} (Hợp đồng ${months} tháng).`,
      });
      return true;
    },
    [addToast, data.registrations, data.rooms, data.students, pushNotification]
  );

  const rejectRegistration = useCallback(
    (appId: string, reason: string) => {
      const app = data.registrations.find((r) => r.id === appId);
      if (!app) return;

      pushNotification(
        (prev) => ({
          ...prev,
          registrations: prev.registrations.map((r) =>
            r.id === appId
              ? {
                  ...r,
                  status: 'rejected' as const,
                  rejectReason: reason.trim() || 'Không đáp ứng tiêu chí xếp phòng hiện tại.',
                }
              : r
          ),
        }),
        {
          title: 'Đã từ chối đơn đăng ký',
          message: `Đơn của ${app.fullName} (${app.studentCode}) đã bị từ chối.`,
          type: 'warning',
          targetPage: 'students',
        }
      );

      addToast({
        type: 'warning',
        title: 'Đã từ chối đơn đăng ký',
        message: `Đã lưu lý do từ chối cho ${app.fullName}.`,
      });
    },
    [addToast, data.registrations, pushNotification]
  );

  const renewContract = useCallback(
    (contractId: string, additionalMonths: number) => {
      const contract = data.contracts.find((c) => c.id === contractId);
      if (!contract) return;
      const newEndDate = addMonthsToDate(contract.endDate, additionalMonths);

      pushNotification(
        (prev) => ({
          ...prev,
          contracts: prev.contracts.map((c) =>
            c.id === contractId
              ? { ...c, endDate: newEndDate, status: 'active' as const }
              : c
          ),
        }),
        {
          title: 'Gia hạn hợp đồng nội trú',
          message: `Hợp đồng ${contract.contractCode} đã được gia hạn thêm ${additionalMonths} tháng.`,
          type: 'success',
          targetPage: 'students',
        }
      );

      addToast({
        type: 'success',
        title: `Đã gia hạn ${contract.contractCode}`,
        message: `Thời hạn mới đến ngày ${newEndDate.split('-').reverse().join('/')}.`,
      });
    },
    [addToast, data.contracts, pushNotification]
  );

  const terminateContract = useCallback(
    (contractId: string, note?: string) => {
      const contract = data.contracts.find((c) => c.id === contractId);
      if (!contract) return;
      const student = data.students.find((s) => s.id === contract.studentId);
      const room = data.rooms.find((r) => r.id === contract.roomId);

      pushNotification(
        (prev) => {
          const nextContracts = prev.contracts.map((c) =>
            c.id === contractId
              ? {
                  ...c,
                  status: 'terminated' as const,
                  terminationNote:
                    note?.trim() || 'Thanh lý hợp đồng và bàn giao tài sản phòng đầy đủ.',
                }
              : c
          );

          const nextStudents = prev.students.map((s) => {
            if (s.id !== contract.studentId) return s;
            if (s.roomId === contract.roomId) {
              return { ...s, roomId: null, status: 'checked_out' as const };
            }
            return s;
          });

          return {
            ...prev,
            contracts: nextContracts,
            students: nextStudents,
            rooms: syncRoomsWithStudents(prev.rooms, nextStudents),
          };
        },
        {
          title: 'Thanh lý hợp đồng KTX',
          message: `Hợp đồng ${contract.contractCode} (${student?.fullName ?? 'Sinh viên'}) đã thanh lý. Giường phòng ${room?.code ?? ''} đã được giải phóng.`,
          type: 'warning',
          targetPage: 'students',
        }
      );

      addToast({
        type: 'info',
        title: `Đã thanh lý ${contract.contractCode}`,
        message: `Đã trả giường tại phòng ${room?.code ?? ''} và cập nhật trạng thái sinh viên.`,
      });
    },
    [addToast, data.contracts, data.rooms, data.students, pushNotification]
  );

  // Utilities & Billing
  const saveUtilityReading = useCallback(
    (reading: Omit<UtilityReading, 'id' | 'recordedAt' | 'billed'>): UtilityReading => {
      const existing = data.utilityReadings.find(
        (r) => r.roomId === reading.roomId && r.month === reading.month
      );
      const room = data.rooms.find((r) => r.id === reading.roomId);

      const saved: UtilityReading = existing
        ? {
            ...existing,
            ...reading,
            recordedAt: new Date().toISOString(),
          }
        : {
            ...reading,
            id: generateId('util'),
            recordedAt: new Date().toISOString(),
            billed: false,
          };

      pushNotification((prev) => {
        const existsInPrev = prev.utilityReadings.some((r) => r.id === saved.id);
        return {
          ...prev,
          utilityReadings: existsInPrev
            ? prev.utilityReadings.map((r) => (r.id === saved.id ? saved : r))
            : [saved, ...prev.utilityReadings],
        };
      });

      addToast({
        type: 'success',
        title: existing ? 'Đã cập nhật chỉ số điện nước' : 'Đã ghi chỉ số điện nước',
        message: `Phòng ${room?.code ?? reading.roomId} · Kỳ ${reading.month}.`,
      });
      return saved;
    },
    [addToast, data.rooms, data.utilityReadings, pushNotification]
  );

  const buildInvoiceForReading = useCallback(
    (
      reading: UtilityReading,
      roomsList: Room[],
      studentsList: Student[],
      existingCount: number
    ): Invoice => {
      const room = roomsList.find((r) => r.id === reading.roomId);
      const repStudent = studentsList.find(
        (s) => s.roomId === reading.roomId && s.status !== 'checked_out'
      );

      const electricityUsage = Math.max(0, reading.currElectricity - reading.prevElectricity);
      const electricityFee = electricityUsage * reading.electricityRate;
      const waterUsage = Math.max(0, reading.currWater - reading.prevWater);
      const waterFee = waterUsage * reading.waterRate;
      const roomFee = room ? room.pricePerMonth : 0;
      const serviceFee = reading.serviceFee;
      const totalAmount = roomFee + electricityFee + waterFee + serviceFee;

      const monthCompact = reading.month.replace('-', '');
      const roomCode = room?.code ?? 'KTX';

      return {
        id: generateId('inv'),
        invoiceCode: `HD${monthCompact}-${roomCode}-${String(existingCount + 1).padStart(2, '0')}`,
        roomId: reading.roomId,
        studentId: repStudent?.id,
        month: reading.month,
        roomFee,
        electricityUsage,
        electricityFee,
        waterUsage,
        waterFee,
        serviceFee,
        totalAmount,
        dueDate: getDueDateForMonth(reading.month),
        status: 'unpaid',
      };
    },
    []
  );

  const generateInvoiceFromReading = useCallback(
    (readingId: string): Invoice | null => {
      const reading = data.utilityReadings.find((r) => r.id === readingId);
      if (!reading) return null;
      if (reading.billed) {
        addToast({
          type: 'warning',
          title: 'Chỉ số đã được lập hóa đơn',
          message: 'Phòng này đã có hóa đơn cho kỳ thanh toán này.',
        });
        return null;
      }

      const room = data.rooms.find((r) => r.id === reading.roomId);
      const createdInvoice = buildInvoiceForReading(
        reading,
        data.rooms,
        data.students,
        data.invoices.length
      );
      const historyMonth = toHistoryMonthLabel(reading.month);

      pushNotification(
        (prev) => {
          const nextRevenueHistory = prev.revenueHistory.map((pt) =>
            pt.month === historyMonth
              ? { ...pt, unpaid: pt.unpaid + createdInvoice.totalAmount }
              : pt
          );

          return {
            ...prev,
            utilityReadings: prev.utilityReadings.map((r) =>
              r.id === readingId ? { ...r, billed: true } : r
            ),
            invoices: [createdInvoice, ...prev.invoices],
            revenueHistory: nextRevenueHistory,
          };
        },
        {
          title: 'Phát hành hóa đơn mới',
          message: `Hóa đơn ${createdInvoice.invoiceCode} cho phòng ${room?.code ?? ''} đã được phát hành.`,
          type: 'info',
          targetPage: 'billing',
        }
      );

      addToast({
        type: 'success',
        title: `Đã lập hóa đơn ${createdInvoice.invoiceCode}`,
        message: `Phòng ${room?.code ?? ''} · Kỳ ${reading.month}.`,
      });
      return createdInvoice;
    },
    [
      addToast,
      buildInvoiceForReading,
      data.invoices.length,
      data.rooms,
      data.students,
      data.utilityReadings,
      pushNotification,
    ]
  );

  const generateAllInvoicesForMonth = useCallback(
    (month: string): number => {
      const pendingReadings = data.utilityReadings.filter(
        (r) => r.month === month && !r.billed
      );

      if (pendingReadings.length === 0) {
        addToast({
          type: 'info',
          title: 'Không có phòng cần lập hóa đơn',
          message: `Tất cả chỉ số điện nước kỳ ${month} đều đã được lập hóa đơn.`,
        });
        return 0;
      }

      const historyMonth = toHistoryMonthLabel(month);
      let createdCount = 0;

      pushNotification(
        (prev) => {
          const targetReadings = prev.utilityReadings.filter(
            (r) => r.month === month && !r.billed
          );
          const newInvoices: Invoice[] = targetReadings.map((reading, idx) =>
            buildInvoiceForReading(
              reading,
              prev.rooms,
              prev.students,
              prev.invoices.length + idx
            )
          );
          createdCount = newInvoices.length;
          const addedUnpaid = newInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
          const billedIds = new Set(targetReadings.map((r) => r.id));

          return {
            ...prev,
            utilityReadings: prev.utilityReadings.map((r) =>
              billedIds.has(r.id) ? { ...r, billed: true } : r
            ),
            invoices: [...newInvoices, ...prev.invoices],
            revenueHistory: prev.revenueHistory.map((pt) =>
              pt.month === historyMonth ? { ...pt, unpaid: pt.unpaid + addedUnpaid } : pt
            ),
          };
        },
        {
          title: `Lập hóa đơn hàng loạt kỳ ${month}`,
          message: `Hệ thống đã tự động phát hành ${pendingReadings.length} hóa đơn tiền phòng & điện nước.`,
          type: 'success',
          targetPage: 'billing',
        }
      );

      const finalCount = createdCount || pendingReadings.length;
      addToast({
        type: 'success',
        title: `Đã lập ${finalCount} hóa đơn mới`,
        message: `Toàn bộ chỉ số kỳ ${month} đã chuyển thành hóa đơn công nợ.`,
      });
      return finalCount;
    },
    [addToast, buildInvoiceForReading, data.utilityReadings, pushNotification]
  );

  const markInvoicePaid = useCallback(
    (invoiceId: string, method: 'Chuyển khoản QR' | 'Tiền mặt' = 'Chuyển khoản QR') => {
      const target = data.invoices.find((inv) => inv.id === invoiceId);
      if (!target || target.status === 'paid') return;

      const room = data.rooms.find((r) => r.id === target.roomId);
      const historyMonth = toHistoryMonthLabel(target.month);

      pushNotification(
        (prev) => ({
          ...prev,
          invoices: prev.invoices.map((inv) =>
            inv.id === invoiceId
              ? {
                  ...inv,
                  status: 'paid' as const,
                  paidAt: new Date().toISOString(),
                  paymentMethod: method,
                }
              : inv
          ),
          revenueHistory: prev.revenueHistory.map((pt) =>
            pt.month === historyMonth
              ? {
                  ...pt,
                  revenue: pt.revenue + target.totalAmount,
                  unpaid: Math.max(0, pt.unpaid - target.totalAmount),
                }
              : pt
          ),
        }),
        {
          title: 'Xác nhận thanh toán hóa đơn',
          message: `Hóa đơn ${target.invoiceCode} (Phòng ${room?.code ?? ''}) đã thanh toán qua ${method}.`,
          type: 'success',
          targetPage: 'billing',
        }
      );

      addToast({
        type: 'success',
        title: 'Thanh toán thành công',
        message: `Hóa đơn ${target.invoiceCode} đã được gạch nợ (${method}).`,
      });
    },
    [addToast, data.invoices, data.rooms, pushNotification]
  );

  // Operations: Maintenance, Violations, Announcements
  const createMaintenanceRequest = useCallback(
    (
      req: Omit<MaintenanceRequest, 'id' | 'code' | 'status' | 'createdAt' | 'updatedAt'>
    ): MaintenanceRequest => {
      const nowIso = new Date().toISOString();
      const created: MaintenanceRequest = {
        ...req,
        id: generateId('mt'),
        code: `SC-${new Date().getFullYear()}-${String(
          data.maintenanceRequests.length + 1
        ).padStart(3, '0')}`,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const room = data.rooms.find((r) => r.id === req.roomId);

      pushNotification(
        (prev) => ({
          ...prev,
          maintenanceRequests: [created, ...prev.maintenanceRequests],
        }),
        {
          title: `Yêu cầu sửa chữa ${created.code}`,
          message: `Phòng ${room?.code ?? ''}: ${created.title} (${created.category}).`,
          type: created.priority === 'high' ? 'warning' : 'info',
          targetPage: 'operations',
        }
      );

      addToast({
        type: 'success',
        title: `Đã gửi yêu cầu ${created.code}`,
        message: 'Bộ phận kỹ thuật KTX sẽ sớm tiếp nhận và xử lý.',
      });
      return created;
    },
    [addToast, data.maintenanceRequests.length, data.rooms, pushNotification]
  );

  const updateMaintenanceRequest = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<MaintenanceRequest, 'status' | 'assignee' | 'resolutionNote' | 'priority'>
      >
    ) => {
      const target = data.maintenanceRequests.find((m) => m.id === id);
      if (!target) return;

      pushNotification(
        (prev) => ({
          ...prev,
          maintenanceRequests: prev.maintenanceRequests.map((m) =>
            m.id === id
              ? { ...m, ...updates, updatedAt: new Date().toISOString() }
              : m
          ),
        }),
        updates.status === 'resolved'
          ? {
              title: `Hoàn thành sửa chữa ${target.code}`,
              message: `Sự cố "${target.title}" đã được xử lý xong.`,
              type: 'success',
              targetPage: 'operations',
            }
          : undefined
      );

      addToast({
        type: 'success',
        title: `Đã cập nhật phiếu ${target.code}`,
        message: 'Tiến độ xử lý sự cố đã được lưu.',
      });
    },
    [addToast, data.maintenanceRequests, pushNotification]
  );

  const addViolation = useCallback(
    (v: Omit<Violation, 'id'>): Violation => {
      const created: Violation = { ...v, id: generateId('vio') };
      const student = data.students.find((s) => s.id === v.studentId);

      pushNotification(
        (prev) => ({
          ...prev,
          violations: [created, ...prev.violations],
        }),
        {
          title: 'Ghi nhận vi phạm nội quy',
          message: `${student?.fullName ?? 'Sinh viên'}: ${created.type}.`,
          type: created.severity === 'disciplinary' ? 'error' : 'warning',
          targetPage: 'operations',
        }
      );

      addToast({
        type: 'warning',
        title: 'Đã lập biên bản vi phạm',
        message: `Đã ghi nhận vi phạm cho ${student?.fullName ?? 'sinh viên'}.`,
      });
      return created;
    },
    [addToast, data.students, pushNotification]
  );

  const toggleViolationResolved = useCallback(
    (id: string) => {
      const target = data.violations.find((v) => v.id === id);
      if (!target) return;

      pushNotification((prev) => ({
        ...prev,
        violations: prev.violations.map((v) =>
          v.id === id ? { ...v, resolved: !v.resolved } : v
        ),
      }));

      addToast({
        type: 'success',
        title: target.resolved ? 'Đã mở lại biên bản' : 'Đã xác nhận khắc phục',
        message: target.type,
      });
    },
    [addToast, data.violations, pushNotification]
  );

  const addAnnouncement = useCallback(
    (a: Omit<Announcement, 'id' | 'createdAt'>): Announcement => {
      const created: Announcement = {
        ...a,
        id: generateId('ann'),
        createdAt: new Date().toISOString(),
      };
      pushNotification(
        (prev) => ({
          ...prev,
          announcements: [created, ...prev.announcements],
        }),
        {
          title: `Thông báo mới: ${created.category}`,
          message: created.title,
          type: created.category === 'Quan trọng' ? 'warning' : 'info',
          targetPage: 'operations',
        }
      );
      addToast({
        type: 'success',
        title: 'Đã đăng thông báo chung',
        message: created.title,
      });
      return created;
    },
    [addToast, pushNotification]
  );

  const updateAnnouncement = useCallback(
    (id: string, updates: Partial<Announcement>) => {
      pushNotification((prev) => ({
        ...prev,
        announcements: prev.announcements.map((a) =>
          a.id === id ? { ...a, ...updates, id: a.id } : a
        ),
      }));
      addToast({
        type: 'success',
        title: 'Đã cập nhật thông báo',
        message: updates.title ?? 'Nội dung thông báo đã được lưu.',
      });
    },
    [addToast, pushNotification]
  );

  const deleteAnnouncement = useCallback(
    (id: string) => {
      pushNotification((prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
      }));
      addToast({
        type: 'info',
        title: 'Đã xóa thông báo',
      });
    },
    [addToast, pushNotification]
  );

  // Smart Gate Check-In & Curfew/Visitor Passes
  const recordGateCheckIn = useCallback(
    (
      studentId: string,
      roomId: string,
      direction: 'in' | 'out' = 'in',
      gateName = 'Cổng chính Tòa A1 · QR/NFC'
    ): GateCheckIn => {
      const now = new Date();
      const timestamp = `${todayIsoDate()} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const onTime = now.getHours() < 23;
      const entry: GateCheckIn = {
        id: generateId('gc'),
        studentId,
        roomId,
        direction,
        timestamp,
        gateName,
        onTime,
      };
      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          gateCheckIns: [entry, ...(prev.data.gateCheckIns ?? [])],
        },
      }));
      addToast({
        type: 'success',
        title:
          direction === 'in'
            ? 'Điểm danh vào cổng KTX thành công'
            : 'Đã ghi nhận rời cổng KTX',
        message: `${gateName} · ${timestamp}${onTime ? ' · Đúng giờ nội quy' : ' · Sau 23:00'}`,
      });
      return entry;
    },
    [addToast]
  );

  const createPassRequest = useCallback(
    (req: Omit<PassRequest, 'id' | 'code' | 'status' | 'createdAt'>): PassRequest => {
      const now = new Date();
      const createdAt = `${todayIsoDate()} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const seq = String((data.passRequests?.length ?? 0) + 1).padStart(2, '0');
      const created: PassRequest = {
        ...req,
        id: generateId('pr'),
        code: `GP-2612-${seq}`,
        status: 'pending',
        createdAt,
      };
      const student = data.students.find((s) => s.id === req.studentId);
      const room = data.rooms.find((r) => r.id === req.roomId);
      pushNotification(
        (prev) => ({
          ...prev,
          passRequests: [created, ...(prev.passRequests ?? [])],
        }),
        {
          title:
            req.type === 'visitor'
              ? `Đơn đăng ký khách thăm mới (${room?.code ?? 'KTX'})`
              : `Đơn xin về muộn mới (${room?.code ?? 'KTX'})`,
          message: `${student?.fullName ?? 'Sinh viên'} vừa gửi phiếu ${created.code} — ${req.reason}`,
          type: 'info',
          targetPage: 'operations',
        }
      );
      addToast({
        type: 'success',
        title: `Đã gửi phiếu ${created.code}`,
        message:
          req.type === 'visitor'
            ? 'Đơn đăng ký khách thăm đã gửi tới Ban Quản lý KTX.'
            : 'Đơn xin về muộn đã gửi tới Ban Quản lý xét duyệt.',
      });
      return created;
    },
    [addToast, data.passRequests?.length, data.rooms, data.students, pushNotification]
  );

  const updatePassRequestStatus = useCallback(
    (id: string, status: PassRequestStatus, reviewNote?: string) => {
      const existing = (data.passRequests ?? []).find((p) => p.id === id);
      pushNotification(
        (prev) => ({
          ...prev,
          passRequests: (prev.passRequests ?? []).map((p) =>
            p.id === id
              ? {
                  ...p,
                  status,
                  reviewNote:
                    reviewNote?.trim() ||
                    (status === 'approved'
                      ? 'Đã duyệt bởi Ban Quản lý KTX. Xuất trình mã QR khi qua cổng.'
                      : 'Ban Quản lý không thể duyệt yêu cầu này.'),
                }
              : p
          ),
        }),
        existing
          ? {
              title:
                status === 'approved'
                  ? `Phiếu ${existing.code} đã được duyệt`
                  : `Phiếu ${existing.code} bị từ chối`,
              message:
                reviewNote?.trim() ||
                (status === 'approved'
                  ? 'Bạn có thể xuất trình mã QR phiếu tại cổng bảo vệ.'
                  : 'Vui lòng liên hệ Ban Quản lý để biết thêm chi tiết.'),
              type: status === 'approved' ? 'success' : 'warning',
              targetPage: 'operations',
            }
          : undefined
      );
      addToast({
        type: status === 'approved' ? 'success' : 'warning',
        title: status === 'approved' ? 'Đã duyệt phiếu ra vào' : 'Đã từ chối phiếu',
        message: existing ? `Mã phiếu ${existing.code}` : undefined,
      });
    },
    [addToast, data.passRequests, pushNotification]
  );

  // Student Campus IoT, Facility Bookings, Exchange Market, Room Notes & Room IoT State (Synced to Supabase!)
  const toggleLaundryMachine = useCallback(
    (machineId: string, studentId?: string, roomCode?: string): LaundryMachine | null => {
      const target = (data.laundryMachines ?? []).find((m) => m.id === machineId);
      if (!target || target.status === 'running') return null;

      let updated: LaundryMachine;
      if (target.status === 'free') {
        updated = {
          ...target,
          status: 'booked_by_me',
          remainingMin: 45,
          mode: `Đặt bởi ${roomCode ?? 'A1-101'}`,
          bookedByStudentId: studentId,
        };
      } else {
        updated = {
          ...target,
          status: 'free',
          remainingMin: 0,
          mode: undefined,
          bookedByStudentId: undefined,
        };
      }

      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          laundryMachines: (prev.data.laundryMachines ?? []).map((m) =>
            m.id === machineId ? updated : m
          ),
        },
      }));
      return updated;
    },
    [data.laundryMachines]
  );

  const toggleFacilityBooking = useCallback(
    (slotId: string, studentId?: string): FacilityBooking | null => {
      const target = (data.facilityBookings ?? []).find((s) => s.id === slotId);
      if (!target) return null;
      const willBook = !target.booked;
      const updated: FacilityBooking = {
        ...target,
        booked: willBook,
        slotsLeft: willBook ? Math.max(0, target.slotsLeft - 1) : target.slotsLeft + 1,
        bookedByStudentId: willBook ? studentId : undefined,
      };
      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          facilityBookings: (prev.data.facilityBookings ?? []).map((s) =>
            s.id === slotId ? updated : s
          ),
        },
      }));
      return updated;
    },
    [data.facilityBookings]
  );

  const toggleMarketPostLike = useCallback((postId: string) => {
    setPersisted((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        marketPosts: (prev.data.marketPosts ?? []).map((p) =>
          p.id === postId
            ? { ...p, liked: !p.liked, likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1 }
            : p
        ),
      },
    }));
  }, []);

  const createMarketPost = useCallback(
    (post: Omit<MarketPost, 'id' | 'likes' | 'liked' | 'createdAt'>): MarketPost => {
      const created: MarketPost = {
        ...post,
        id: generateId('mk'),
        likes: 1,
        liked: true,
        createdAt: 'Vừa xong',
      };
      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          marketPosts: [created, ...(prev.data.marketPosts ?? [])],
        },
      }));
      return created;
    },
    []
  );

  const addRoomNote = useCallback((roomId: string, author: string, text: string): RoomNote => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const created: RoomNote = {
      id: generateId('rn'),
      roomId,
      author,
      text: text.trim(),
      time,
      createdAt: todayIsoDate(),
    };
    setPersisted((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        roomNotes: [created, ...(prev.data.roomNotes ?? [])],
      },
    }));
    return created;
  }, []);

  const updateRoomIotState = useCallback(
    (roomId: string, updates: Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>>) => {
      setPersisted((prev) => {
        const list = prev.data.roomIotStates ?? [];
        const existing = list.find((s) => s.roomId === roomId);
        const nextRow: RoomIotState = existing
          ? { ...existing, ...updates, updatedAt: todayIsoDate() }
          : {
              roomId,
              acOn: true,
              acTemp: 26,
              deskLampOn: true,
              heaterOn: false,
              choreDoneToday: false,
              pomodoroSessions: 2,
              ...updates,
              updatedAt: todayIsoDate(),
            };
        const nextList = existing
          ? list.map((s) => (s.roomId === roomId ? nextRow : s))
          : [...list, nextRow];
        return {
          ...prev,
          data: {
            ...prev.data,
            roomIotStates: nextList,
          },
        };
      });
    },
    []
  );

  // Notifications & Reset
  const markNotificationRead = useCallback((id: string) => {
    setPersisted((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        notifications: prev.data.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n
        ),
      },
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        notifications: prev.data.notifications.map((n) => ({ ...n, read: true })),
      },
    }));
    addToast({
      type: 'info',
      title: 'Đã đọc tất cả thông báo',
    });
  }, [addToast]);

  const resetDemoData = useCallback(() => {
    const freshData: MockDataBundle = {
      ...INITIAL_MOCK_DATA,
      rooms: syncRoomsWithStudents(INITIAL_MOCK_DATA.rooms, INITIAL_MOCK_DATA.students),
    };
    setPersisted((prev) => ({
      ...prev,
      data: freshData,
    }));
    addToast({
      type: 'success',
      title: 'Đã khôi phục dữ liệu mẫu mặc định',
      message: 'Toàn bộ phòng, sinh viên, hóa đơn và lịch sử đã được đặt lại.',
    });
  }, [addToast]);

  // Supabase connection & sync actions
  const connectSupabase = useCallback(
    async (url: string, anonKey: string): Promise<SupabaseConnectionResult> => {
      setDbStatus('connecting');
      setDbError(null);

      const check = await testSupabaseConnection({ url, anonKey });
      if (!check.ok) {
        setDbStatus(dbConnectedRef.current ? 'connected' : 'error');
        setDbError(check.error ?? 'Không thể kết nối tới Supabase.');
        return check;
      }

      saveRuntimeSupabaseConfig(url, anonKey);
      const client = getSupabaseClient({ url, anonKey });
      if (!client) {
        setDbStatus('error');
        return { ok: false, error: 'Không thể khởi tạo Supabase Client.' };
      }

      const normalizedUrl = url.trim().replace(/\/+$/, '');
      dbConnectedRef.current = true;
      setDbMode('supabase');
      setDbSource('runtime');
      setDbUrl(normalizedUrl);
      setDbError(null);

      if (check.hasData) {
        try {
          const { bundle, isEmpty } = await fetchAllFromSupabase(client);
          if (!isEmpty) {
            const normalized: MockDataBundle = {
              ...bundle,
              rooms: syncRoomsWithStudents(bundle.rooms, bundle.students),
            };
            skipNextSyncRef.current = true;
            lastSyncedDataRef.current = normalized;
            setPersisted((prev) => ({ ...prev, data: normalized }));
          }
          setLastSyncedAt(new Date().toISOString());
          setDbStatus('connected');
          addToast({
            type: 'success',
            title: 'Kết nối Supabase thành công',
            message: 'Dữ liệu đã được đồng bộ trực tiếp từ PostgreSQL Cloud.',
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Lỗi đọc dữ liệu Supabase.';
          setDbStatus('error');
          setDbError(msg);
          return { ok: false, error: msg };
        }
      } else {
        setDbStatus('connected');
        addToast({
          type: 'info',
          title: 'Supabase đã sẵn sàng',
          message: 'Bảng đang trống — bấm "Đẩy dữ liệu mẫu lên Supabase" để khởi tạo.',
        });
      }

      return check;
    },
    [addToast]
  );

  const disconnectSupabase = useCallback(() => {
    clearRuntimeSupabaseConfig();
    dbConnectedRef.current = false;
    setDbMode('local');
    setDbStatus('local');
    setDbSource('none');
    setDbUrl('');
    setDbError(null);
    addToast({
      type: 'info',
      title: 'Đã chuyển về LocalStorage',
      message: 'Ứng dụng tiếp tục lưu dữ liệu cục bộ trên trình duyệt.',
    });
  }, [addToast]);

  const pullFromSupabase = useCallback(async (): Promise<boolean> => {
    const client = getSupabaseClient();
    if (!client) {
      addToast({
        type: 'error',
        title: 'Chưa cấu hình Supabase',
        message: 'Vui lòng nhập URL và Anon Key trước khi đồng bộ.',
      });
      return false;
    }

    setDbStatus('syncing');
    try {
      const { bundle, isEmpty } = await fetchAllFromSupabase(client);
      if (isEmpty) {
        setDbStatus('connected');
        addToast({
          type: 'warning',
          title: 'CSDL Supabase đang trống',
          message: 'Hãy bấm "Đẩy dữ liệu mẫu lên Supabase" để nạp dữ liệu ban đầu.',
        });
        return false;
      }

      const normalized: MockDataBundle = {
        ...bundle,
        rooms: syncRoomsWithStudents(bundle.rooms, bundle.students),
      };
      skipNextSyncRef.current = true;
      lastSyncedDataRef.current = normalized;
      setPersisted((prev) => ({ ...prev, data: normalized }));
      setLastSyncedAt(new Date().toISOString());
      setDbStatus('connected');
      setDbError(null);
      addToast({
        type: 'success',
        title: 'Đồng bộ từ Supabase thành công',
        message: 'Đã cập nhật dữ liệu mới nhất từ máy chủ PostgreSQL.',
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tải dữ liệu từ Supabase.';
      setDbStatus('error');
      setDbError(msg);
      addToast({
        type: 'error',
        title: 'Tải dữ liệu thất bại',
        message: msg,
      });
      return false;
    }
  }, [addToast]);

  const seedToSupabase = useCallback(
    async (useFreshDemo = false): Promise<boolean> => {
      const client = getSupabaseClient();
      if (!client) {
        addToast({
          type: 'error',
          title: 'Chưa cấu hình Supabase',
          message: 'Vui lòng kết nối Supabase trước khi đẩy dữ liệu mẫu.',
        });
        return false;
      }

      const payload: MockDataBundle = useFreshDemo
        ? {
            ...INITIAL_MOCK_DATA,
            rooms: syncRoomsWithStudents(INITIAL_MOCK_DATA.rooms, INITIAL_MOCK_DATA.students),
          }
        : data;

      setDbStatus('syncing');
      try {
        await seedSupabaseDatabase(client, payload);
        if (useFreshDemo) {
          skipNextSyncRef.current = true;
          setPersisted((prev) => ({ ...prev, data: payload }));
        }
        lastSyncedDataRef.current = payload;
        dbConnectedRef.current = true;
        setDbMode('supabase');
        setDbStatus('connected');
        setDbError(null);
        setLastSyncedAt(new Date().toISOString());
        addToast({
          type: 'success',
          title: 'Đã đẩy dữ liệu lên Supabase',
          message: 'Toàn bộ 19 bảng dữ liệu mẫu KTX SmartHub đã được lưu lên PostgreSQL.',
        });
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi đẩy dữ liệu lên Supabase.';
        setDbStatus('error');
        setDbError(msg);
        addToast({
          type: 'error',
          title: 'Đẩy dữ liệu thất bại',
          message: msg,
        });
        return false;
      }
    },
    [addToast, data]
  );

  const value = useMemo<DormContextValue>(
    () => ({
      user,
      activePage,
      setActivePage,
      theme,
      toggleTheme,
      globalSearch,
      setGlobalSearch,
      currentStudent,

      dbStatus,
      dbMode,
      dbSource,
      dbUrl,
      dbError,
      lastSyncedAt,
      isDatabaseModalOpen,
      openDatabaseModal,
      closeDatabaseModal,
      connectSupabase,
      disconnectSupabase,
      pullFromSupabase,
      seedToSupabase,

      buildings: data.buildings,
      rooms: data.rooms,
      students: data.students,
      registrations: data.registrations,
      contracts: data.contracts,
      utilityReadings: data.utilityReadings,
      invoices: data.invoices,
      maintenanceRequests: data.maintenanceRequests,
      violations: data.violations,
      announcements: data.announcements,
      notifications: data.notifications,
      revenueHistory: data.revenueHistory,
      gateCheckIns: data.gateCheckIns ?? [],
      passRequests: data.passRequests ?? [],
      laundryMachines: data.laundryMachines ?? [],
      facilityBookings: data.facilityBookings ?? [],
      marketPosts: data.marketPosts ?? [],
      roomNotes: data.roomNotes ?? [],
      roomIotStates: data.roomIotStates ?? [],
      toasts,

      addToast,
      removeToast,

      isPasswordRecovery,
      clearPasswordRecovery,
      loginUnified,
      registerAccount,
      requestPasswordReset,
      updateUserPassword,
      loginAsAdmin,
      loginAsStudent,
      switchRole,
      logout,

      getRoomOccupants,
      getRoomEffectiveStatus,
      getBuildingById,
      getRoomById,
      getStudentById,

      addBuilding,
      addRoom,
      updateRoomStatus,
      assignStudentToRoom,
      transferStudentRoom,

      addStudent,
      updateStudent,
      deleteStudent,

      submitRegistration,
      approveRegistration,
      rejectRegistration,

      renewContract,
      terminateContract,

      saveUtilityReading,
      generateInvoiceFromReading,
      generateAllInvoicesForMonth,
      markInvoicePaid,

      createMaintenanceRequest,
      updateMaintenanceRequest,

      addViolation,
      toggleViolationResolved,

      addAnnouncement,
      updateAnnouncement,
      deleteAnnouncement,

      recordGateCheckIn,
      createPassRequest,
      updatePassRequestStatus,

      toggleLaundryMachine,
      toggleFacilityBooking,
      toggleMarketPostLike,
      createMarketPost,
      addRoomNote,
      updateRoomIotState,

      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
    }),
    [
      user,
      activePage,
      theme,
      toggleTheme,
      globalSearch,
      currentStudent,
      dbStatus,
      dbMode,
      dbSource,
      dbUrl,
      dbError,
      lastSyncedAt,
      isDatabaseModalOpen,
      openDatabaseModal,
      closeDatabaseModal,
      connectSupabase,
      disconnectSupabase,
      pullFromSupabase,
      seedToSupabase,
      data,
      toasts,
      addToast,
      removeToast,
      isPasswordRecovery,
      clearPasswordRecovery,
      loginUnified,
      registerAccount,
      requestPasswordReset,
      updateUserPassword,
      loginAsAdmin,
      loginAsStudent,
      switchRole,
      logout,
      getRoomOccupants,
      getRoomEffectiveStatus,
      getBuildingById,
      getRoomById,
      getStudentById,
      addBuilding,
      addRoom,
      updateRoomStatus,
      assignStudentToRoom,
      transferStudentRoom,
      addStudent,
      updateStudent,
      deleteStudent,
      submitRegistration,
      approveRegistration,
      rejectRegistration,
      renewContract,
      terminateContract,
      saveUtilityReading,
      generateInvoiceFromReading,
      generateAllInvoicesForMonth,
      markInvoicePaid,
      createMaintenanceRequest,
      updateMaintenanceRequest,
      addViolation,
      toggleViolationResolved,
      addAnnouncement,
      updateAnnouncement,
      deleteAnnouncement,
      recordGateCheckIn,
      createPassRequest,
      updatePassRequestStatus,
      toggleLaundryMachine,
      toggleFacilityBooking,
      toggleMarketPostLike,
      createMarketPost,
      addRoomNote,
      updateRoomIotState,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
    ]
  );

  return <DormContext.Provider value={value}>{children}</DormContext.Provider>;
};

export function useDorm(): DormContextValue {
  const ctx = useContext(DormContext);
  if (!ctx) {
    throw new Error('useDorm must be used within a DormProvider');
  }
  return ctx;
}
