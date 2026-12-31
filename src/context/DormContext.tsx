import { todayVN } from '../utils/calendar';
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
  fetchAllFromSupabase, fetchCatalogue,
  mapRegistrationToDb,
  seedSupabaseDatabase,
  syncBundleDiffToSupabase,
} from '../services/dormRepository';
import {
  addMonthsClamped,
  calculateInvoiceBreakdown,
  canApproveRegistration,
  canMarkInvoicePaid,
  canRenewContract,
  canToggleFacilityBooking,
  canToggleLaundryMachine,
  clampRoomIotState,
  computeRoomStatus,
  generateUniqueCode,
  getDueDateForMonth,
  hasDuplicateInvoiceForRoomMonth,
  isValidEmail,
  isValidVietnamPhone,
  safeFiniteNumber,
  sanitizeUserRole,
  validateBuildingInput,
  validateRoomAssignment,
  validateRoomInput,
  validateStudentInput,
  validateUtilityReadingInput,
  validateViolationInput,
} from '../utils/dormValidation';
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
  return todayVN();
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

function safeArray<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

function relocateContract(contract: Contract, room: Room): Contract {
  const transfers = contract.transfers ?? [];
  return {
    ...contract, roomId: room.id, monthlyRent: room.pricePerMonth,
    transfers: contract.roomId === room.id ? transfers : [
      ...transfers, { from: contract.roomId, to: room.id, date: todayIsoDate() },
    ],
  };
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

function emptyBundle(): MockDataBundle {
  return Object.fromEntries(Object.keys(INITIAL_MOCK_DATA).map(key => [key, []])) as unknown as MockDataBundle;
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

  if (getSupabaseConfig().source !== 'none') return { ...fallback, data: emptyBundle() };
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.data ||
      typeof parsed.data !== 'object' ||
      !Array.isArray(parsed.data.buildings) ||
      !Array.isArray(parsed.data.rooms) ||
      !Array.isArray(parsed.data.students)
    ) {
      return fallback;
    }

    const students = safeArray(parsed.data.students, INITIAL_MOCK_DATA.students);
    const rooms = syncRoomsWithStudents(
      safeArray(parsed.data.rooms, INITIAL_MOCK_DATA.rooms),
      students
    );

    const mergedData: MockDataBundle = {
      buildings: safeArray(parsed.data.buildings, INITIAL_MOCK_DATA.buildings),
      rooms,
      students,
      registrations: safeArray(parsed.data.registrations, INITIAL_MOCK_DATA.registrations),
      contracts: safeArray(parsed.data.contracts, INITIAL_MOCK_DATA.contracts),
      utilityReadings: safeArray(
        parsed.data.utilityReadings,
        INITIAL_MOCK_DATA.utilityReadings
      ),
      invoices: safeArray(parsed.data.invoices, INITIAL_MOCK_DATA.invoices),
      maintenanceRequests: safeArray(
        parsed.data.maintenanceRequests,
        INITIAL_MOCK_DATA.maintenanceRequests
      ),
      violations: safeArray(parsed.data.violations, INITIAL_MOCK_DATA.violations),
      announcements: safeArray(parsed.data.announcements, INITIAL_MOCK_DATA.announcements),
      notifications: safeArray(parsed.data.notifications, INITIAL_MOCK_DATA.notifications),
      revenueHistory: safeArray(
        parsed.data.revenueHistory,
        INITIAL_MOCK_DATA.revenueHistory
      ),
      gateCheckIns: safeArray(parsed.data.gateCheckIns, INITIAL_MOCK_DATA.gateCheckIns),
      passRequests: safeArray(parsed.data.passRequests, INITIAL_MOCK_DATA.passRequests),
      laundryMachines: safeArray(
        parsed.data.laundryMachines,
        INITIAL_MOCK_DATA.laundryMachines
      ),
      facilityBookings: safeArray(
        parsed.data.facilityBookings,
        INITIAL_MOCK_DATA.facilityBookings
      ),
      marketPosts: safeArray(parsed.data.marketPosts, INITIAL_MOCK_DATA.marketPosts),
      roomNotes: safeArray(parsed.data.roomNotes, INITIAL_MOCK_DATA.roomNotes),
      roomIotStates: safeArray(parsed.data.roomIotStates, INITIAL_MOCK_DATA.roomIotStates),
    };

    // Never trust a cached localStorage Admin role or malformed/spoofed role
    const sanitizedUser = sanitizeUserRole(parsed.user, ACTIVE_PORTAL_MODE);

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
    password: string, captchaToken?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  registerAccount: (payload: {
    captchaToken?: string;
    fullName: string;
    studentCode?: string;
    className?: string;
    phone?: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; needsEmailConfirm?: boolean; error?: string }>;
  requestPasswordReset: (email: string, captchaToken?: string) => Promise<{ ok: boolean; error?: string }>;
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
  ) => Promise<RegistrationApplication | null>;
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
  const dataRef = useRef<MockDataBundle>(persisted.data);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const sessionEpoch = useRef(0);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());

  const { data, theme, user } = persisted;

  // Keep latest data ref synced for atomic same-tick validation
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Clear pending toast timers on unmount to prevent memory leaks
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const openDatabaseModal = useCallback(() => setIsDatabaseModalOpen(true), []);
  const closeDatabaseModal = useCallback(() => setIsDatabaseModalOpen(false), []);

  // Sync Tailwind dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist to localStorage (always active as offline cache)
  useEffect(() => {
    try {
      if (getSupabaseConfig().source === 'none') {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [persisted]);

  // Listen for password recovery & verify any live Supabase Auth session for Admin access
  useEffect(() => {
    const client = getSupabaseClient();
    const { data: authSub } = client
      ? client.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') {
            dbConnectedRef.current = false;
            setPersisted(prev => prev.user ? { ...prev, data: emptyBundle(), user: null } : prev);
          }
          if (event === 'PASSWORD_RECOVERY') {
            setIsPasswordRecovery(true);
            setPersisted((prev) => ({ ...prev, user: null }));
          }
        })
      : { data: { subscription: null } };

    if (!client || (typeof window !== 'undefined' && window.location.hash.includes('type=recovery'))) {
      return () => {
        authSub?.subscription?.unsubscribe();
      };
    }

    let cancelled = false;
    (async () => {
      const res = await verifyAdminSession(ALLOW_STUDENT_PORTAL);
      if (cancelled || (res.ok && !ALLOW_ADMIN_PORTAL)) return;
      if (!res.ok && ALLOW_STUDENT_PORTAL) {
        const { data: session } = await client.auth.getSession();
        const account = session.session?.user;
        if (cancelled || !account?.email) return;
        const email = account.email;
        const name = account.user_metadata?.full_name || email;
        setPersisted(prev => prev.user ? prev : { ...prev, user: {
          role: 'student', email, name, title: 'Sinh viên', avatarInitials: getInitials(name),
        } });
        return;
      }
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
    sessionEpoch.current++;
    dbConnectedRef.current = false;
    setDbStatus('connecting');
    setDbSource(cfg.source);
    setDbUrl(cfg.url);
    setDbMode('supabase');
    const client = getSupabaseClient();
    if (!client) {
      setDbStatus('error');
      return;
    }
    (async () => {
      try {
        const catalogue = user?.role === 'admin' ? null : await fetchCatalogue(client);
        const { bundle } = user ? await fetchAllFromSupabase(client) : { bundle: emptyBundle() };
        if (catalogue) Object.assign(bundle, catalogue);
        if (cancelled) return;
        const loaded = { ...bundle, rooms: catalogue?.rooms ?? syncRoomsWithStudents(bundle.rooms, bundle.students) };
        skipNextSyncRef.current = true;
        lastSyncedDataRef.current = loaded;
        dataRef.current = loaded;
        dbConnectedRef.current = true;
        setPersisted(prev => ({ ...prev, data: loaded }));
        setDbError(null);
        setDbStatus('connected');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (cancelled) return;
        setDbStatus('error');
        setDbError(err instanceof Error ? err.message : 'Không tải được dữ liệu.');
      }
    })();
    return () => { cancelled = true; dbConnectedRef.current = false; };
  }, [user?.email, user?.role]);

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

    const epoch = sessionEpoch.current;
    const nextSnapshot = data;
    syncQueueRef.current = syncQueueRef.current.then(async () => {
      if (!dbConnectedRef.current || sessionEpoch.current !== epoch || !user) return;
      setDbStatus('syncing');
      const res = await syncBundleDiffToSupabase(client, lastSyncedDataRef.current, nextSnapshot, user.role === 'student');
      if (!dbConnectedRef.current || sessionEpoch.current !== epoch) return;
      if (res.ok) {
        lastSyncedDataRef.current = nextSnapshot;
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
  }, [data, user]);

  const removeToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
    const timerId = window.setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
    toastTimersRef.current.set(id, timerId);
  }, []);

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
    if (dbSource !== 'none' && data.students.length === 1) return data.students[0];
    if (user.studentId) {
      const found = data.students.find((s) => s.id === user.studentId);
      if (found) return found;
    }
    const emailMatch = data.students.find(
      (s) => s.email.trim().toLowerCase() === user.email.trim().toLowerCase()
    );
    return emailMatch ?? null;
  }, [user, data.students, dbSource]);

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
      return computeRoomStatus(room, room.occupiedCount ?? occupantCount);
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
    async (identifier: string, password: string, captchaToken?: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        return {
          ok: false,
          error: 'Vui lòng nhập đầy đủ email/mã sinh viên và mật khẩu.',
        };
      }

      // 1. Real server-side authentication for any email (handles BOTH Admin & registered Students)
      if (trimmedId.includes('@')) {
        const authRes = await signInUnifiedWithSupabase(trimmedId, password, captchaToken);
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
      if (getSupabaseConfig().source === 'none' && ALLOW_STUDENT_PORTAL && password === 'sv2026@demo') {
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
      captchaToken?: string;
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
      if (!payload.fullName.trim()) {
        return { ok: false, error: 'Vui lòng nhập họ và tên.' };
      }
      if (!isValidEmail(payload.email)) {
        return { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ.' };
      }
      if (!payload.password || payload.password.length < 6) {
        return { ok: false, error: 'Mật khẩu cần tối thiểu 6 ký tự.' };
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

  const requestPasswordReset = useCallback(async (email: string, captchaToken?: string) => {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      return { ok: false, error: 'Vui lòng nhập địa chỉ email hợp lệ.' };
    }
    return requestPasswordResetWithSupabase(trimmed, captchaToken);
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
      if (!isValidEmail(trimmedEmail)) {
        return { ok: false, error: 'Địa chỉ email Quản trị không hợp lệ.' };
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
      if (getSupabaseConfig().source !== 'none') return;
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
      if (getSupabaseConfig().source !== 'none' || role !== 'student' || !ALLOW_STUDENT_PORTAL) return;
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
    dbConnectedRef.current = false;
    void signOutAdminSession();
    setPersisted(prev => ({ ...prev, user: null, data: getSupabaseConfig().source === 'none' ? prev.data : emptyBundle() }));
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
      const normalized: Omit<Building, 'id'> = {
        ...input,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        managerName: input.managerName.trim(),
        description: input.description.trim(),
      };
      const check = validateBuildingInput(normalized, dataRef.current.buildings);
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể thêm tòa nhà',
          message: check.error,
        });
        return { ...normalized, id: '' };
      }

      const created: Building = { ...normalized, id: generateId('b') };
      dataRef.current = {
        ...dataRef.current,
        buildings: [...dataRef.current.buildings, created],
      };
      setPersisted((prev) => {
        if (!validateBuildingInput(normalized, prev.data.buildings).ok) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            buildings: [...prev.data.buildings, created],
            notifications: [
              {
                id: generateId('noti'),
                title: 'Thêm tòa nhà mới',
                message: `Đã khởi tạo ${created.name} (${created.code}, ${created.floors} tầng).`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'rooms' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });
      addToast({
        type: 'success',
        title: 'Đã thêm tòa nhà mới',
        message: `${created.name} đã sẵn sàng quản lý phòng.`,
      });
      return created;
    },
    [addToast]
  );

  const addRoom = useCallback(
    (
      input: Omit<Room, 'id' | 'status' | 'amenities'> & {
        status?: RoomStatus;
        amenities?: string[];
      }
    ): Room => {
      const normalizedCode = input.code.trim().toUpperCase();
      const check = validateRoomInput(
        { ...input, code: normalizedCode },
        dataRef.current.rooms,
        dataRef.current.buildings
      );
      const created: Room = {
        ...input,
        code: normalizedCode,
        id: check.ok ? generateId('r') : '',
        status: input.status ?? 'available',
        amenities: input.amenities ?? ['Điều hòa', 'Wifi tốc độ cao', 'Tủ cá nhân', 'Bàn học'],
      };
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể tạo phòng mới',
          message: check.error,
        });
        return created;
      }

      dataRef.current = {
        ...dataRef.current,
        rooms: syncRoomsWithStudents(
          [...dataRef.current.rooms, created],
          dataRef.current.students
        ),
      };
      setPersisted((prev) => {
        if (!validateRoomInput(created, prev.data.rooms, prev.data.buildings).ok) {
          return prev;
        }
        return {
          ...prev,
          data: {
            ...prev.data,
            rooms: syncRoomsWithStudents([...prev.data.rooms, created], prev.data.students),
            notifications: [
              {
                id: generateId('noti'),
                title: 'Thêm phòng mới',
                message: `Phòng ${created.code} (${created.capacity} giường) vừa được thêm vào hệ thống.`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'rooms' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });
      addToast({
        type: 'success',
        title: `Đã tạo phòng ${created.code}`,
        message: `Loại ${created.capacity} người · Tầng ${created.floor}.`,
      });
      return created;
    },
    [addToast]
  );

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus, note?: string) => {
      const targetRoom = dataRef.current.rooms.find((r) => r.id === roomId);
      if (!targetRoom) return;
      const currentOccupants = dataRef.current.students.filter(
        (s) => s.roomId === roomId && s.status !== 'checked_out'
      ).length;

      const applyRoomStatus = (prevData: MockDataBundle): MockDataBundle => {
        const occupants = prevData.students.filter(
          (s) => s.roomId === roomId && s.status !== 'checked_out'
        ).length;
        const nextRooms = prevData.rooms.map((r) => {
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
        return { ...prevData, rooms: nextRooms };
      };

      dataRef.current = applyRoomStatus(dataRef.current);
      setPersisted((prev) => ({ ...prev, data: applyRoomStatus(prev.data) }));

      addToast({
        type: status === 'maintenance' && currentOccupants > 0 ? 'warning' : 'success',
        title: `Đã cập nhật phòng ${targetRoom.code}`,
        message:
          status === 'maintenance'
            ? currentOccupants > 0
              ? `Phòng chuyển sang bảo trì (lưu ý đang có ${currentOccupants} sinh viên).`
              : 'Phòng đã chuyển sang trạng thái bảo trì.'
            : 'Trạng thái phòng đã được cập nhật.',
      });
    },
    [addToast]
  );

  const assignStudentToRoom = useCallback(
    (studentId: string, roomId: string): boolean => {
      const current = dataRef.current;
      const student = current.students.find((s) => s.id === studentId);
      const room = current.rooms.find((r) => r.id === roomId);
      const check = validateRoomAssignment(student, room, current.students);
      if (!check.ok || !student || !room) {
        addToast({
          type: 'error',
          title: room?.status === 'maintenance' ? `Phòng ${room.code} đang bảo trì` : 'Không thể xếp phòng',
          message: check.error,
        });
        return false;
      }

      if (student.roomId === roomId && student.status === 'active') {
        addToast({
          type: 'info',
          title: 'Sinh viên đã ở phòng này',
          message: `${student.fullName} hiện đang lưu trú tại phòng ${room.code}.`,
        });
        return true;
      }

      const today = todayIsoDate();
      const applyAssignment = (prevData: MockDataBundle): MockDataBundle | null => {
        const sTarget = prevData.students.find((s) => s.id === studentId);
        const rTarget = prevData.rooms.find((r) => r.id === roomId);
        if (!validateRoomAssignment(sTarget, rTarget, prevData.students).ok || !rTarget) {
          return null;
        }
        const nextStudents = prevData.students.map((s) =>
          s.id === studentId ? { ...s, roomId, status: 'active' as const } : s
        );
        const hasOpenContract = prevData.contracts.some(
          (c) => c.studentId === studentId && c.status !== 'terminated'
        );
        const nextContracts: Contract[] = hasOpenContract
          ? prevData.contracts.map((c) =>
              c.studentId === studentId && c.status !== 'terminated'
                ? relocateContract(c, rTarget)
                : c
            )
          : [
              {
                id: generateId('ct'),
                contractCode: generateUniqueCode(
                  `HD-KTX-${new Date().getFullYear()}-`,
                  prevData.contracts.map((c) => c.contractCode),
                  3,
                  1
                ),
                studentId,
                roomId,
                startDate: today,
                endDate: addMonthsClamped(today, 6),
                monthlyRent: rTarget.pricePerMonth,
                deposit: rTarget.pricePerMonth,
                status: 'active',
                createdAt: today,
              },
              ...prevData.contracts,
            ];
        return {
          ...prevData,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const nextSnapshot = applyAssignment(current);
      if (!nextSnapshot) return false;
      dataRef.current = nextSnapshot;

      setPersisted((prev) => {
        const applied = applyAssignment(prev.data);
        if (!applied) return prev;
        return {
          ...prev,
          data: {
            ...applied,
            notifications: [
              {
                id: generateId('noti'),
                title: 'Xếp phòng thành công',
                message: `Sinh viên ${student.fullName} (${student.studentCode}) đã được xếp vào phòng ${room.code}.`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'rooms' as const,
              },
              ...applied.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: 'Xếp phòng thành công',
        message: `${student.fullName} đã được xếp vào phòng ${room.code}.`,
      });
      return true;
    },
    [addToast]
  );

  const transferStudentRoom = useCallback(
    (studentId: string, newRoomId: string): boolean => {
      const current = dataRef.current;
      const student = current.students.find((s) => s.id === studentId);
      const targetRoom = current.rooms.find((r) => r.id === newRoomId);
      const check = validateRoomAssignment(student, targetRoom, current.students, {
        requireDifferentRoom: true,
      });
      if (!check.ok || !student || !targetRoom) {
        addToast({
          type: student && targetRoom && student.roomId === newRoomId ? 'warning' : 'error',
          title:
            student && targetRoom && student.roomId === newRoomId
              ? 'Trùng phòng hiện tại'
              : targetRoom?.status === 'maintenance'
                ? `Phòng ${targetRoom.code} đang bảo trì`
                : 'Không thể chuyển phòng',
          message: check.error,
        });
        return false;
      }

      const oldRoom = student.roomId
        ? current.rooms.find((r) => r.id === student.roomId)
        : undefined;

      const applyTransfer = (prevData: MockDataBundle): MockDataBundle | null => {
        const sTarget = prevData.students.find((s) => s.id === studentId);
        const rTarget = prevData.rooms.find((r) => r.id === newRoomId);
        if (
          !validateRoomAssignment(sTarget, rTarget, prevData.students, {
            requireDifferentRoom: true,
          }).ok ||
          !rTarget
        ) {
          return null;
        }
        const nextStudents = prevData.students.map((s) =>
          s.id === studentId ? { ...s, roomId: newRoomId, status: 'active' as const } : s
        );
        const nextContracts = prevData.contracts.map((c) =>
          c.studentId === studentId && c.status !== 'terminated'
            ? relocateContract(c, rTarget)
            : c
        );
        return {
          ...prevData,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const nextSnapshot = applyTransfer(current);
      if (!nextSnapshot) return false;
      dataRef.current = nextSnapshot;

      setPersisted((prev) => {
        const applied = applyTransfer(prev.data);
        if (!applied) return prev;
        return {
          ...prev,
          data: {
            ...applied,
            notifications: [
              {
                id: generateId('noti'),
                title: 'Chuyển phòng nội trú',
                message: `${student.fullName} đã chuyển từ phòng ${oldRoom?.code ?? 'Chưa xếp'} sang phòng ${targetRoom.code}.`,
                type: 'info' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'rooms' as const,
              },
              ...applied.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: 'Chuyển phòng thành công',
        message: `${student.fullName} → Phòng ${targetRoom.code}. Hợp đồng đã được đồng bộ.`,
      });
      return true;
    },
    [addToast]
  );

  // Students
  const addStudent = useCallback(
    (
      input: Omit<Student, 'id' | 'createdAt' | 'roomId'> & {
        roomId?: string | null;
        createdAt?: string;
      }
    ): Student => {
      const normalized: Omit<Student, 'id' | 'createdAt' | 'roomId'> & {
        roomId: string | null;
        createdAt: string;
      } = {
        ...input,
        studentCode: input.studentCode.trim().toUpperCase(),
        fullName: input.fullName.trim(),
        cccd: input.cccd.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        className: input.className.trim(),
        faculty: input.faculty.trim(),
        hometown: input.hometown.trim(),
        roomId: input.status === 'checked_out' ? null : (input.roomId ?? null),
        createdAt: input.createdAt ?? todayIsoDate(),
      };

      const check = validateStudentInput(normalized, dataRef.current.students, {
        isUpdate: false,
        rooms: dataRef.current.rooms,
      });
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể thêm sinh viên',
          message: check.error,
        });
        return { ...normalized, id: '' };
      }

      const created: Student = { ...normalized, id: generateId('st') };
      dataRef.current = {
        ...dataRef.current,
        students: [created, ...dataRef.current.students],
        rooms: syncRoomsWithStudents(dataRef.current.rooms, [
          created,
          ...dataRef.current.students,
        ]),
      };
      setPersisted((prev) => {
        if (
          !validateStudentInput(created, prev.data.students, {
            isUpdate: false,
            rooms: prev.data.rooms,
          }).ok
        ) {
          return prev;
        }
        const nextStudents = [created, ...prev.data.students];
        return {
          ...prev,
          data: {
            ...prev.data,
            students: nextStudents,
            rooms: syncRoomsWithStudents(prev.data.rooms, nextStudents),
            notifications: [
              {
                id: generateId('noti'),
                title: 'Thêm hồ sơ sinh viên',
                message: `Đã thêm sinh viên ${created.fullName} (${created.studentCode}).`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'students' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });
      addToast({
        type: 'success',
        title: 'Đã thêm sinh viên',
        message: `${created.fullName} (${created.studentCode}) đã được lưu.`,
      });
      return created;
    },
    [addToast]
  );

  const updateStudent = useCallback(
    (id: string, updates: Partial<Student>) => {
      const current = dataRef.current;
      const target = current.students.find((s) => s.id === id);
      if (!target) return;

      const sanitizedUpdates: Partial<Student> = { ...updates };
      if (sanitizedUpdates.studentCode !== undefined) {
        sanitizedUpdates.studentCode = sanitizedUpdates.studentCode.trim().toUpperCase();
      }
      if (sanitizedUpdates.fullName !== undefined) {
        sanitizedUpdates.fullName = sanitizedUpdates.fullName.trim();
      }
      if (sanitizedUpdates.cccd !== undefined) {
        sanitizedUpdates.cccd = sanitizedUpdates.cccd.trim();
      }
      if (sanitizedUpdates.phone !== undefined) {
        sanitizedUpdates.phone = sanitizedUpdates.phone.trim();
      }
      if (sanitizedUpdates.email !== undefined) {
        sanitizedUpdates.email = sanitizedUpdates.email.trim();
      }
      if (sanitizedUpdates.status === 'checked_out') {
        sanitizedUpdates.roomId = null;
      }

      const check = validateStudentInput(sanitizedUpdates, current.students, {
        isUpdate: true,
        excludeId: id,
        rooms: current.rooms,
      });
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể cập nhật hồ sơ',
          message: check.error,
        });
        return;
      }

      const applyUpdateStudent = (prevData: MockDataBundle): MockDataBundle | null => {
        if (
          !validateStudentInput(sanitizedUpdates, prevData.students, {
            isUpdate: true,
            excludeId: id,
            rooms: prevData.rooms,
          }).ok
        ) {
          return null;
        }
        const isCheckingOut = sanitizedUpdates.status === 'checked_out';
        const nextStudents = prevData.students.map((s) => {
          if (s.id !== id) return s;
          return {
            ...s,
            ...sanitizedUpdates,
            id: s.id,
            roomId: isCheckingOut
              ? null
              : sanitizedUpdates.roomId !== undefined
                ? sanitizedUpdates.roomId
                : s.roomId,
          };
        });

        const nextContracts = isCheckingOut
          ? prevData.contracts.map((c) =>
              c.studentId === id && c.status !== 'terminated'
                ? {
                    ...c,
                    status: 'terminated' as const,
                    terminationNote: 'Sinh viên đã trả phòng / chuyển trạng thái rời KTX',
                  }
                : c
            )
          : prevData.contracts;

        return {
          ...prevData,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const updatedSnapshot = applyUpdateStudent(current);
      if (updatedSnapshot) {
        dataRef.current = updatedSnapshot;
      }

      setPersisted((prev) => {
        const applied = applyUpdateStudent(prev.data);
        if (!applied) return prev;
        const nextUser =
          prev.user?.role === 'student' && prev.user.studentId === id
            ? {
                ...prev.user,
                name: sanitizedUpdates.fullName ?? prev.user.name,
                email: sanitizedUpdates.email ?? prev.user.email,
                title: `Sinh viên · ${sanitizedUpdates.studentCode ?? target.studentCode}`,
                avatarInitials: getInitials(sanitizedUpdates.fullName ?? prev.user.name),
              }
            : prev.user;

        return {
          ...prev,
          user: nextUser,
          data: applied,
        };
      });

      addToast({
        type: 'success',
        title: 'Đã cập nhật hồ sơ',
        message: `Thông tin sinh viên ${sanitizedUpdates.fullName ?? target.fullName} đã được lưu.`,
      });
    },
    [addToast]
  );

  const deleteStudent = useCallback(
    (id: string) => {
      const target = dataRef.current.students.find((s) => s.id === id);
      if (!target) return;

      const applyDeleteStudent = (prevData: MockDataBundle): MockDataBundle | null => {
        if (!prevData.students.some((s) => s.id === id)) return null;
        const nextStudents = prevData.students.filter((s) => s.id !== id);
        const nextContracts = prevData.contracts.map((c) =>
          c.studentId === id && c.status !== 'terminated'
            ? {
                ...c,
                status: 'terminated' as const,
                terminationNote: 'Hồ sơ sinh viên đã bị xóa khỏi hệ thống',
              }
            : c
        );
        return {
          ...prevData,
          students: nextStudents,
          contracts: nextContracts,
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const deletedSnapshot = applyDeleteStudent(dataRef.current);
      if (deletedSnapshot) {
        dataRef.current = deletedSnapshot;
      }

      setPersisted((prev) => {
        const applied = applyDeleteStudent(prev.data);
        if (!applied) return prev;
        const nextUser =
          prev.user?.role === 'student' && prev.user.studentId === id ? null : prev.user;
        return {
          ...prev,
          user: nextUser,
          data: applied,
        };
      });

      addToast({
        type: 'info',
        title: 'Đã xóa hồ sơ sinh viên',
        message: `${target.fullName} (${target.studentCode}) đã được gỡ khỏi danh sách.`,
      });
    },
    [addToast]
  );

  // Registrations & Contracts
  const submitRegistration = useCallback(
    async (
      input: Omit<RegistrationApplication, 'id' | 'submittedAt' | 'status'> & {
        submittedAt?: string;
      }
    ): Promise<RegistrationApplication | null> => {
      const normalized: RegistrationApplication = {
        ...input,
        id: '',
        studentCode: input.studentCode.trim().toUpperCase(),
        fullName: input.fullName.trim(),
        className: input.className.trim(),
        faculty: input.faculty.trim(),
        cccd: input.cccd.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        hometown: input.hometown.trim(),
        submittedAt: input.submittedAt ?? todayIsoDate(),
        status: 'pending',
      };
      if (!normalized.studentCode || !normalized.fullName) {
        addToast({
          type: 'error',
          title: 'Thiếu thông tin đăng ký',
          message: 'Vui lòng nhập đầy đủ Họ và tên và Mã số sinh viên.',
        });
        return null;
      }
      if (normalized.phone && !isValidVietnamPhone(normalized.phone)) {
        addToast({
          type: 'error',
          title: 'Số điện thoại không hợp lệ',
          message: 'Vui lòng kiểm tra lại số điện thoại liên hệ.',
        });
        return null;
      }
      if (normalized.email && !isValidEmail(normalized.email)) {
        addToast({
          type: 'error',
          title: 'Email không hợp lệ',
          message: 'Vui lòng kiểm tra lại địa chỉ email.',
        });
        return null;
      }

      const created: RegistrationApplication = { ...normalized, id: generateId('reg') };
      if (getSupabaseConfig().source !== 'none') {
        try {
          const client = getSupabaseClient();
          if (!client || !dbConnectedRef.current) throw new Error();
          const epoch = sessionEpoch.current;
          const { error } = await client.from('registrations').insert(mapRegistrationToDb(created));
          if (error) throw error;
          if (user && dbConnectedRef.current && epoch === sessionEpoch.current) {
            lastSyncedDataRef.current = { ...lastSyncedDataRef.current,
              registrations: [created, ...lastSyncedDataRef.current.registrations] };
            setPersisted(prev => ({ ...prev, data: { ...prev.data,
              registrations: [created, ...prev.data.registrations] } }));
          }
          addToast({ type: 'success', title: 'Đã tiếp nhận đơn', message: created.id });
          return created;
        } catch {
          addToast({ type: 'error', title: 'Chưa gửi được đơn', message: 'Kiểm tra kết nối và thử lại.' });
          return null;
        }
      }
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
        title: 'Đã lưu đơn mẫu trên thiết bị',
        message: 'Chưa gửi đến Ban Quản lý.',
      });
      return created;
    },
    [addToast, pushNotification, user]
  );

  const approveRegistration = useCallback(
    (appId: string, roomId: string, months = 6): boolean => {
      const current = dataRef.current;
      const app = current.registrations.find((r) => r.id === appId);
      const room = current.rooms.find((r) => r.id === roomId);
      const check = canApproveRegistration(app, room, current.students, months);
      if (!check.ok || !app || !room) {
        addToast({
          type: app && app.status !== 'pending' ? 'warning' : 'error',
          title:
            app && app.status !== 'pending'
              ? 'Đơn đã được xử lý'
              : room?.status === 'maintenance'
                ? `Phòng ${room.code} đang bảo trì`
                : 'Không thể duyệt đơn',
          message: check.error,
        });
        return false;
      }

      const today = todayIsoDate();
      const applyApproval = (prevData: MockDataBundle): MockDataBundle | null => {
        const aTarget = prevData.registrations.find((r) => r.id === appId);
        const rTarget = prevData.rooms.find((r) => r.id === roomId);
        if (
          !canApproveRegistration(aTarget, rTarget, prevData.students, months).ok ||
          !aTarget ||
          !rTarget
        ) {
          return null;
        }

        const existingStudent = prevData.students.find(
          (s) =>
            s.studentCode.trim().toLowerCase() === aTarget.studentCode.trim().toLowerCase() ||
            s.email.trim().toLowerCase() === aTarget.email.trim().toLowerCase()
        );

        let studentId: string;
        let nextStudents: Student[];

        if (existingStudent) {
          studentId = existingStudent.id;
          nextStudents = prevData.students.map((s) =>
            s.id === existingStudent.id ? { ...s, roomId, status: 'active' as const } : s
          );
        } else {
          studentId = generateId('st');
          const newStudent: Student = {
            id: studentId,
            studentCode: aTarget.studentCode,
            fullName: aTarget.fullName,
            gender: aTarget.gender,
            dateOfBirth: '',
            className: aTarget.className,
            faculty: aTarget.faculty,
            cccd: aTarget.cccd,
            phone: aTarget.phone,
            email: aTarget.email,
            hometown: aTarget.hometown,
            roomId,
            status: 'active',
            createdAt: today,
          };
          nextStudents = [newStudent, ...prevData.students];
        }

        const nextRegistrations = prevData.registrations.map((r) =>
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
        const updatedOldContracts = prevData.contracts.map((c) =>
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
          contractCode: generateUniqueCode(
            `HD-KTX-${new Date().getFullYear()}-`,
            prevData.contracts.map((c) => c.contractCode),
            3,
            1
          ),
          studentId,
          roomId,
          startDate: today,
          endDate: addMonthsClamped(today, months),
          monthlyRent: rTarget.pricePerMonth,
          deposit: rTarget.pricePerMonth,
          status: 'active',
          createdAt: today,
        };

        return {
          ...prevData,
          students: nextStudents,
          registrations: nextRegistrations,
          contracts: [newContract, ...updatedOldContracts],
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const nextSnapshot = applyApproval(current);
      if (!nextSnapshot) return false;
      dataRef.current = nextSnapshot;

      setPersisted((prev) => {
        const applied = applyApproval(prev.data);
        if (!applied) return prev;
        return {
          ...prev,
          data: {
            ...applied,
            notifications: [
              {
                id: generateId('noti'),
                title: 'Đã duyệt đơn đăng ký',
                message: `Đơn của ${app.fullName} đã được duyệt, xếp phòng ${room.code} và khởi tạo hợp đồng ${months} tháng.`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'students' as const,
              },
              ...applied.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: 'Duyệt đơn & xếp phòng thành công',
        message: `${app.fullName} → Phòng ${room.code} (Hợp đồng ${months} tháng).`,
      });
      return true;
    },
    [addToast]
  );

  const rejectRegistration = useCallback(
    (appId: string, reason: string) => {
      const app = dataRef.current.registrations.find((r) => r.id === appId);
      if (!app) return;
      if (app.status !== 'pending') {
        addToast({
          type: 'warning',
          title: 'Đơn đã được xử lý',
          message:
            app.status === 'approved'
              ? 'Không thể từ chối đơn đăng ký đã phê duyệt.'
              : 'Đơn đăng ký này đã bị từ chối trước đó.',
        });
        return;
      }

      const resolvedReason =
        reason.trim() || 'Không đáp ứng tiêu chí xếp phòng hiện tại.';
      dataRef.current = {
        ...dataRef.current,
        registrations: dataRef.current.registrations.map((r) =>
          r.id === appId
            ? { ...r, status: 'rejected' as const, rejectReason: resolvedReason }
            : r
        ),
      };

      setPersisted((prev) => {
        const existing = prev.data.registrations.find((r) => r.id === appId);
        if (!existing || existing.status !== 'pending') return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            registrations: prev.data.registrations.map((r) =>
              r.id === appId
                ? {
                    ...r,
                    status: 'rejected' as const,
                    rejectReason: resolvedReason,
                  }
                : r
            ),
            notifications: [
              {
                id: generateId('noti'),
                title: 'Đã từ chối đơn đăng ký',
                message: `Đơn của ${app.fullName} (${app.studentCode}) đã bị từ chối.`,
                type: 'warning' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'students' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'warning',
        title: 'Đã từ chối đơn đăng ký',
        message: `Đã lưu lý do từ chối cho ${app.fullName}.`,
      });
    },
    [addToast]
  );

  const renewContract = useCallback(
    (contractId: string, additionalMonths: number) => {
      const contract = dataRef.current.contracts.find((c) => c.id === contractId);
      const check = canRenewContract(contract, additionalMonths);
      if (!check.ok || !contract) {
        addToast({
          type: 'error',
          title: 'Không thể gia hạn hợp đồng',
          message: check.error,
        });
        return;
      }
      const newEndDate = addMonthsClamped(contract.endDate, additionalMonths);
      dataRef.current = {
        ...dataRef.current,
        contracts: dataRef.current.contracts.map((c) =>
          c.id === contractId
            ? { ...c, endDate: newEndDate, status: 'active' as const }
            : c
        ),
      };

      setPersisted((prev) => {
        const existing = prev.data.contracts.find((c) => c.id === contractId);
        if (!canRenewContract(existing, additionalMonths).ok || !existing) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            contracts: prev.data.contracts.map((c) =>
              c.id === contractId
                ? { ...c, endDate: addMonthsClamped(c.endDate, additionalMonths), status: 'active' as const }
                : c
            ),
            notifications: [
              {
                id: generateId('noti'),
                title: 'Gia hạn hợp đồng nội trú',
                message: `Hợp đồng ${contract.contractCode} đã được gia hạn thêm ${additionalMonths} tháng.`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'students' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: `Đã gia hạn ${contract.contractCode}`,
        message: `Thời hạn mới đến ngày ${newEndDate.split('-').reverse().join('/')}.`,
      });
    },
    [addToast]
  );

  const terminateContract = useCallback(
    (contractId: string, note?: string) => {
      const current = dataRef.current;
      const contract = current.contracts.find((c) => c.id === contractId);
      if (!contract || contract.status === 'terminated') return;
      const student = current.students.find((s) => s.id === contract.studentId);
      const room = current.rooms.find((r) => r.id === contract.roomId);

      const applyTerminate = (prevData: MockDataBundle): MockDataBundle | null => {
        const existing = prevData.contracts.find((c) => c.id === contractId);
        if (!existing || existing.status === 'terminated') return null;
        const nextContracts = prevData.contracts.map((c) =>
          c.id === contractId
            ? {
                ...c,
                status: 'terminated' as const,
                terminationNote:
                  note?.trim() || 'Thanh lý hợp đồng và bàn giao tài sản phòng đầy đủ.',
              }
            : c
        );

        const stillHasActiveContract = nextContracts.some(
          (c) => c.studentId === existing.studentId && c.status !== 'terminated'
        );

        const nextStudents = prevData.students.map((s) => {
          if (s.id !== existing.studentId) return s;
          if (!stillHasActiveContract && s.roomId === existing.roomId) {
            return { ...s, roomId: null, status: 'checked_out' as const };
          }
          return s;
        });

        return {
          ...prevData,
          contracts: nextContracts,
          students: nextStudents,
          rooms: syncRoomsWithStudents(prevData.rooms, nextStudents),
        };
      };

      const terminatedSnapshot = applyTerminate(current);
      if (terminatedSnapshot) {
        dataRef.current = terminatedSnapshot;
      }

      setPersisted((prev) => {
        const applied = applyTerminate(prev.data);
        if (!applied) return prev;
        return {
          ...prev,
          data: {
            ...applied,
            notifications: [
              {
                id: generateId('noti'),
                title: 'Thanh lý hợp đồng KTX',
                message: `Hợp đồng ${contract.contractCode} (${student?.fullName ?? 'Sinh viên'}) đã thanh lý. Giường phòng ${room?.code ?? ''} đã được giải phóng.`,
                type: 'warning' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'students' as const,
              },
              ...applied.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'info',
        title: `Đã thanh lý ${contract.contractCode}`,
        message: `Đã trả giường tại phòng ${room?.code ?? ''} và cập nhật trạng thái sinh viên.`,
      });
    },
    [addToast]
  );

  // Utilities & Billing
  const saveUtilityReading = useCallback(
    (reading: Omit<UtilityReading, 'id' | 'recordedAt' | 'billed'>): UtilityReading => {
      const current = dataRef.current;
      const existing = current.utilityReadings.find(
        (r) => r.roomId === reading.roomId && r.month === reading.month
      );
      const room = current.rooms.find((r) => r.id === reading.roomId);

      const check = validateUtilityReadingInput(reading, current.rooms, existing);
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể lưu chỉ số điện nước',
          message: check.error,
        });
        return (
          existing ?? {
            ...reading,
            id: '',
            recordedAt: new Date().toISOString(),
            billed: false,
          }
        );
      }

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

      dataRef.current = {
        ...current,
        utilityReadings: existing
          ? current.utilityReadings.map((r) => (r.id === saved.id ? saved : r))
          : [saved, ...current.utilityReadings],
      };

      setPersisted((prev) => {
        const prevExisting = prev.data.utilityReadings.find(
          (r) => r.roomId === reading.roomId && r.month === reading.month
        );
        if (!validateUtilityReadingInput(reading, prev.data.rooms, prevExisting).ok) {
          return prev;
        }
        return {
          ...prev,
          data: {
            ...prev.data,
            utilityReadings: prevExisting
              ? prev.data.utilityReadings.map((r) =>
                  r.id === prevExisting.id ? { ...saved, id: prevExisting.id } : r
                )
              : [saved, ...prev.data.utilityReadings],
          },
        };
      });

      addToast({
        type: 'success',
        title: existing ? 'Đã cập nhật chỉ số điện nước' : 'Đã ghi chỉ số điện nước',
        message: `Phòng ${room?.code ?? reading.roomId} · Kỳ ${reading.month}.`,
      });
      return saved;
    },
    [addToast]
  );

  const buildInvoiceForReading = useCallback(
    (
      reading: UtilityReading,
      roomsList: Room[],
      studentsList: Student[],
      existingInvoices: Invoice[]
    ): Invoice | null => {
      const room = roomsList.find((r) => r.id === reading.roomId);
      const repStudent = studentsList.find(
        (s) => s.roomId === reading.roomId && s.status !== 'checked_out'
      );
      const calc = calculateInvoiceBreakdown(reading, room ? room.pricePerMonth : 0);
      if (!calc.ok) return null;

      const monthCompact = reading.month.replace('-', '');
      const roomCode = room?.code ?? 'KTX';
      const codePrefix = `HD${monthCompact}-${roomCode}-`;

      return {
        id: generateId('inv'),
        invoiceCode: generateUniqueCode(
          codePrefix,
          existingInvoices.map((inv) => inv.invoiceCode),
          2,
          1
        ),
        roomId: reading.roomId,
        studentId: repStudent?.id,
        month: reading.month,
        ...calc.breakdown,
        dueDate: getDueDateForMonth(reading.month),
        status: 'unpaid',
      };
    },
    []
  );

  const generateInvoiceFromReading = useCallback(
    (readingId: string): Invoice | null => {
      const current = dataRef.current;
      const reading = current.utilityReadings.find((r) => r.id === readingId);
      if (!reading) return null;
      if (
        reading.billed ||
        hasDuplicateInvoiceForRoomMonth(current.invoices, reading.roomId, reading.month)
      ) {
        addToast({
          type: 'warning',
          title: 'Chỉ số đã được lập hóa đơn',
          message: 'Phòng này đã có hóa đơn cho kỳ thanh toán này.',
        });
        return null;
      }

      const room = current.rooms.find((r) => r.id === reading.roomId);
      const createdInvoice = buildInvoiceForReading(
        reading,
        current.rooms,
        current.students,
        current.invoices
      );
      if (!createdInvoice) {
        addToast({
          type: 'error',
          title: 'Không thể lập hóa đơn',
          message: 'Chỉ số điện nước hoặc đơn giá không hợp lệ.',
        });
        return null;
      }

      const historyMonth = toHistoryMonthLabel(reading.month);
      dataRef.current = {
        ...current,
        utilityReadings: current.utilityReadings.map((r) =>
          r.id === readingId ? { ...r, billed: true } : r
        ),
        invoices: [createdInvoice, ...current.invoices],
      };

      setPersisted((prev) => {
        const prevReading = prev.data.utilityReadings.find((r) => r.id === readingId);
        if (
          !prevReading ||
          prevReading.billed ||
          hasDuplicateInvoiceForRoomMonth(
            prev.data.invoices,
            prevReading.roomId,
            prevReading.month
          )
        ) {
          return prev;
        }
        const nextRevenueHistory = prev.data.revenueHistory.map((pt) =>
          pt.month === historyMonth
            ? {
                ...pt,
                unpaid: safeFiniteNumber(pt.unpaid, 0) + createdInvoice.totalAmount,
              }
            : pt
        );

        return {
          ...prev,
          data: {
            ...prev.data,
            utilityReadings: prev.data.utilityReadings.map((r) =>
              r.id === readingId ? { ...r, billed: true } : r
            ),
            invoices: [createdInvoice, ...prev.data.invoices],
            revenueHistory: nextRevenueHistory,
            notifications: [
              {
                id: generateId('noti'),
                title: 'Phát hành hóa đơn mới',
                message: `Hóa đơn ${createdInvoice.invoiceCode} cho phòng ${room?.code ?? ''} đã được phát hành.`,
                type: 'info' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'billing' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: `Đã lập hóa đơn ${createdInvoice.invoiceCode}`,
        message: `Phòng ${room?.code ?? ''} · Kỳ ${reading.month}.`,
      });
      return createdInvoice;
    },
    [addToast, buildInvoiceForReading]
  );

  const generateAllInvoicesForMonth = useCallback(
    (month: string): number => {
      const current = dataRef.current;
      const eligibleReadings = current.utilityReadings.filter(
        (r) =>
          r.month === month &&
          !r.billed &&
          !hasDuplicateInvoiceForRoomMonth(current.invoices, r.roomId, r.month)
      );

      if (eligibleReadings.length === 0) {
        addToast({
          type: 'info',
          title: 'Không có phòng cần lập hóa đơn',
          message: `Tất cả chỉ số điện nước kỳ ${month} đều đã được lập hóa đơn.`,
        });
        return 0;
      }

      const historyMonth = toHistoryMonthLabel(month);
      const runningInvoices = [...current.invoices];
      const newInvoices: Invoice[] = [];
      const billedIds = new Set<string>();

      for (const reading of eligibleReadings) {
        if (hasDuplicateInvoiceForRoomMonth(runningInvoices, reading.roomId, reading.month)) {
          continue;
        }
        const invoice = buildInvoiceForReading(
          reading,
          current.rooms,
          current.students,
          runningInvoices
        );
        if (!invoice) continue;
        runningInvoices.push(invoice);
        newInvoices.push(invoice);
        billedIds.add(reading.id);
      }

      if (newInvoices.length === 0) {
        addToast({
          type: 'warning',
          title: 'Không có hóa đơn hợp lệ được tạo',
          message: `Vui lòng kiểm tra chỉ số điện nước kỳ ${month}.`,
        });
        return 0;
      }

      const addedUnpaid = newInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
      dataRef.current = {
        ...current,
        utilityReadings: current.utilityReadings.map((r) =>
          billedIds.has(r.id) ? { ...r, billed: true } : r
        ),
        invoices: [...newInvoices, ...current.invoices],
      };

      setPersisted((prev) => {
        const filteredNew = newInvoices.filter(
          (inv) =>
            !hasDuplicateInvoiceForRoomMonth(prev.data.invoices, inv.roomId, inv.month)
        );
        if (filteredNew.length === 0) return prev;
        const confirmedIds = new Set(
          prev.data.utilityReadings
            .filter((r) => billedIds.has(r.id) && !r.billed)
            .map((r) => r.id)
        );
        return {
          ...prev,
          data: {
            ...prev.data,
            utilityReadings: prev.data.utilityReadings.map((r) =>
              confirmedIds.has(r.id) ? { ...r, billed: true } : r
            ),
            invoices: [...filteredNew, ...prev.data.invoices],
            revenueHistory: prev.data.revenueHistory.map((pt) =>
              pt.month === historyMonth
                ? { ...pt, unpaid: safeFiniteNumber(pt.unpaid, 0) + addedUnpaid }
                : pt
            ),
            notifications: [
              {
                id: generateId('noti'),
                title: `Lập hóa đơn hàng loạt kỳ ${month}`,
                message: `Hệ thống đã tự động phát hành ${filteredNew.length} hóa đơn tiền phòng & điện nước.`,
                type: 'success' as const,
                createdAt: new Date().toISOString(),
                read: false,
                targetPage: 'billing' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: `Đã lập ${newInvoices.length} hóa đơn mới`,
        message: `Toàn bộ chỉ số kỳ ${month} đã chuyển thành hóa đơn công nợ.`,
      });
      return newInvoices.length;
    },
    [addToast, buildInvoiceForReading]
  );

  const markInvoicePaid = useCallback(
    (invoiceId: string, method: 'Chuyển khoản QR' | 'Tiền mặt' = 'Chuyển khoản QR') => {
      const current = dataRef.current;
      if (user?.role !== 'admin') return;
      const target = current.invoices.find((inv) => inv.id === invoiceId);
      const check = canMarkInvoicePaid(target);
      if (!check.ok || !target) {
        if (target?.status === 'paid') {
          addToast({
            type: 'info',
            title: 'Hóa đơn đã thanh toán',
            message: `Hóa đơn ${target.invoiceCode} đã được gạch nợ trước đó.`,
          });
        }
        return;
      }

      const room = current.rooms.find((r) => r.id === target.roomId);
      const historyMonth = toHistoryMonthLabel(target.month);
      const paidAt = new Date().toISOString();

      dataRef.current = {
        ...current,
        invoices: current.invoices.map((inv) =>
          inv.id === invoiceId
            ? { ...inv, status: 'paid' as const, paidAt, paymentMethod: method }
            : inv
        ),
      };

      setPersisted((prev) => {
        const existing = prev.data.invoices.find((inv) => inv.id === invoiceId);
        if (!canMarkInvoicePaid(existing).ok || !existing) return prev;
        const safeAmt = Math.max(0, safeFiniteNumber(existing.totalAmount, 0));
        return {
          ...prev,
          data: {
            ...prev.data,
            invoices: prev.data.invoices.map((inv) =>
              inv.id === invoiceId
                ? {
                    ...inv,
                    status: 'paid' as const,
                    paidAt,
                    paymentMethod: method,
                  }
                : inv
            ),
            revenueHistory: prev.data.revenueHistory.map((pt) =>
              pt.month === historyMonth
                ? {
                    ...pt,
                    revenue: safeFiniteNumber(pt.revenue, 0) + safeAmt,
                    unpaid: Math.max(0, safeFiniteNumber(pt.unpaid, 0) - safeAmt),
                  }
                : pt
            ),
            notifications: [
              {
                id: generateId('noti'),
                title: 'Xác nhận thanh toán hóa đơn',
                message: `Hóa đơn ${existing.invoiceCode} (Phòng ${room?.code ?? ''}) đã thanh toán qua ${method}.`,
                type: 'success' as const,
                createdAt: paidAt,
                read: false,
                targetPage: 'billing' as const,
              },
              ...prev.data.notifications,
            ].slice(0, 30),
          },
        };
      });

      addToast({
        type: 'success',
        title: 'Thanh toán thành công',
        message: `Hóa đơn ${target.invoiceCode} đã được gạch nợ (${method}).`,
      });
    },
    [addToast, user?.role]
  );

  // Operations: Maintenance, Violations, Announcements
  const createMaintenanceRequest = useCallback(
    (
      req: Omit<MaintenanceRequest, 'id' | 'code' | 'status' | 'createdAt' | 'updatedAt'>
    ): MaintenanceRequest => {
      const nowIso = new Date().toISOString();
      const current = dataRef.current;
      const trimmedTitle = req.title.trim();
      const room = current.rooms.find((r) => r.id === req.roomId);
      const code = generateUniqueCode(
        `SC-${new Date().getFullYear()}-`,
        current.maintenanceRequests.map((m) => m.code),
        3,
        1
      );
      const created: MaintenanceRequest = {
        ...req,
        title: trimmedTitle,
        description: req.description.trim(),
        id: trimmedTitle && room && req.studentId ? generateId('mt') : '',
        code,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (!created.id) {
        addToast({
          type: 'error',
          title: 'Không thể gửi yêu cầu sửa chữa',
          message: 'Vui lòng nhập đầy đủ tiêu đề và chọn phòng hợp lệ.',
        });
        return created;
      }

      dataRef.current = {
        ...current,
        maintenanceRequests: [created, ...current.maintenanceRequests],
      };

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
    [addToast, pushNotification]
  );

  const updateMaintenanceRequest = useCallback(
    (
      id: string,
      updates: Partial<
        Pick<MaintenanceRequest, 'status' | 'assignee' | 'resolutionNote' | 'priority'>
      >
    ) => {
      const target = dataRef.current.maintenanceRequests.find((m) => m.id === id);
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
    [addToast, pushNotification]
  );

  const addViolation = useCallback(
    (v: Omit<Violation, 'id'>): Violation => {
      const current = dataRef.current;
      const check = validateViolationInput(v, current.students, current.rooms);
      const created: Violation = {
        ...v,
        type: v.type.trim(),
        description: v.description.trim(),
        id: check.ok ? generateId('vio') : '',
      };
      if (!check.ok) {
        addToast({
          type: 'error',
          title: 'Không thể lập biên bản vi phạm',
          message: check.error,
        });
        return created;
      }

      const student = current.students.find((s) => s.id === v.studentId);
      dataRef.current = {
        ...current,
        violations: [created, ...current.violations],
      };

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
    [addToast, pushNotification]
  );

  const toggleViolationResolved = useCallback(
    (id: string) => {
      const target = dataRef.current.violations.find((v) => v.id === id);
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
    [addToast, pushNotification]
  );

  const addAnnouncement = useCallback(
    (a: Omit<Announcement, 'id' | 'createdAt'>): Announcement => {
      const trimmedTitle = a.title.trim();
      const trimmedContent = a.content.trim();
      const created: Announcement = {
        ...a,
        title: trimmedTitle,
        content: trimmedContent,
        id: trimmedTitle && trimmedContent ? generateId('ann') : '',
        createdAt: new Date().toISOString(),
      };
      if (!created.id) {
        addToast({
          type: 'error',
          title: 'Không thể đăng thông báo',
          message: 'Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.',
        });
        return created;
      }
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
      if (updates.title !== undefined && !updates.title.trim()) {
        addToast({
          type: 'error',
          title: 'Tiêu đề không được để trống',
        });
        return;
      }
      if (updates.content !== undefined && !updates.content.trim()) {
        addToast({
          type: 'error',
          title: 'Nội dung không được để trống',
        });
        return;
      }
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
      const valid = getSupabaseConfig().source === 'none' && Boolean(studentId.trim() && roomId.trim());
      const entry: GateCheckIn = {
        id: valid ? generateId('gc') : '',
        studentId,
        roomId,
        direction,
        timestamp,
        gateName: gateName.trim() || 'Cổng chính Tòa A1 · QR/NFC',
        onTime,
      };
      if (!valid) {
        addToast({
          type: 'error',
          title: 'Không thể điểm danh cổng',
          message: 'Thiếu thông tin sinh viên hoặc phòng.',
        });
        return entry;
      }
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
        message: `${entry.gateName} · ${timestamp}${onTime ? ' · Đúng giờ nội quy' : ' · Sau 23:00'}`,
      });
      return entry;
    },
    [addToast]
  );

  const createPassRequest = useCallback(
    (req: Omit<PassRequest, 'id' | 'code' | 'status' | 'createdAt'>): PassRequest => {
      const current = dataRef.current;
      const now = new Date();
      const createdAt = `${todayIsoDate()} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const yymm = `${String(now.getFullYear()).slice(-2)}${String(
        now.getMonth() + 1
      ).padStart(2, '0')}`;
      const code = generateUniqueCode(
        `GP-${yymm}-`,
        (current.passRequests ?? []).map((p) => p.code),
        2,
        1
      );
      const valid = Boolean(req.studentId.trim() && req.roomId.trim() && req.reason.trim());
      const created: PassRequest = {
        ...req,
        reason: req.reason.trim(),
        id: valid ? generateId('pr') : '',
        code,
        status: 'pending',
        createdAt,
      };
      if (!valid) {
        addToast({
          type: 'error',
          title: 'Không thể tạo phiếu ra vào',
          message: 'Vui lòng nhập đầy đủ lý do và thông tin phòng.',
        });
        return created;
      }
      const student = current.students.find((s) => s.id === req.studentId);
      const room = current.rooms.find((r) => r.id === req.roomId);
      dataRef.current = {
        ...current,
        passRequests: [created, ...(current.passRequests ?? [])],
      };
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
          message: `${student?.fullName ?? 'Sinh viên'} vừa gửi phiếu ${created.code} — ${created.reason}`,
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
    [addToast, pushNotification]
  );

  const updatePassRequestStatus = useCallback(
    (id: string, status: PassRequestStatus, reviewNote?: string) => {
      if (status !== 'pending' && status !== 'approved' && status !== 'rejected') {
        return;
      }
      const existing = (dataRef.current.passRequests ?? []).find((p) => p.id === id);
      if (!existing) return;
      const resolvedNote =
        reviewNote?.trim() ||
        (status === 'approved'
          ? 'Đã duyệt bởi Ban Quản lý KTX. Xuất trình mã QR khi qua cổng.'
          : 'Ban Quản lý không thể duyệt yêu cầu này.');
      if (existing.status === status && existing.reviewNote === resolvedNote) return;

      pushNotification(
        (prev) => ({
          ...prev,
          passRequests: (prev.passRequests ?? []).map((p) =>
            p.id === id
              ? {
                  ...p,
                  status,
                  reviewNote: resolvedNote,
                }
              : p
          ),
        }),
        {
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
      );
      addToast({
        type: status === 'approved' ? 'success' : 'warning',
        title: status === 'approved' ? 'Đã duyệt phiếu ra vào' : 'Đã từ chối phiếu',
        message: `Mã phiếu ${existing.code}`,
      });
    },
    [addToast, pushNotification]
  );

  // Student Campus IoT, Facility Bookings, Exchange Market, Room Notes & Room IoT State (Synced to Supabase!)
  const toggleLaundryMachine = useCallback(
    (machineId: string, studentId?: string, roomCode?: string): LaundryMachine | null => {
      const current = dataRef.current;
      const target = (current.laundryMachines ?? []).find((m) => m.id === machineId);
      const check = canToggleLaundryMachine(target, studentId);
      if (!check.ok || !target) {
        if (target && target.status !== 'running') {
          addToast({
            type: 'warning',
            title: 'Không thể thao tác máy giặt',
            message: check.error,
          });
        }
        return null;
      }

      const updated: LaundryMachine =
        target.status === 'free'
          ? {
              ...target,
              status: 'booked_by_me',
              remainingMin: 45,
              mode: `Đặt bởi ${roomCode ?? 'A1-101'}`,
              bookedByStudentId: studentId,
            }
          : {
              ...target,
              status: 'free',
              remainingMin: 0,
              mode: undefined,
              bookedByStudentId: undefined,
            };

      dataRef.current = {
        ...current,
        laundryMachines: (current.laundryMachines ?? []).map((m) =>
          m.id === machineId ? updated : m
        ),
      };

      setPersisted((prev) => {
        const prevTarget = (prev.data.laundryMachines ?? []).find((m) => m.id === machineId);
        if (!canToggleLaundryMachine(prevTarget, studentId).ok) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            laundryMachines: (prev.data.laundryMachines ?? []).map((m) =>
              m.id === machineId ? updated : m
            ),
          },
        };
      });
      return updated;
    },
    [addToast]
  );

  const toggleFacilityBooking = useCallback(
    (slotId: string, studentId?: string): FacilityBooking | null => {
      const current = dataRef.current;
      const target = (current.facilityBookings ?? []).find((s) => s.id === slotId);
      const check = canToggleFacilityBooking(target, studentId);
      if (!check.ok || !target) {
        if (target) {
          addToast({
            type: 'warning',
            title: 'Không thể đặt / hủy chỗ',
            message: check.error,
          });
        }
        return null;
      }
      const willBook = !target.booked;
      const updated: FacilityBooking = {
        ...target,
        booked: willBook,
        slotsLeft: willBook
          ? Math.max(0, safeFiniteNumber(target.slotsLeft, 0) - 1)
          : Math.max(0, safeFiniteNumber(target.slotsLeft, 0)) + 1,
        bookedByStudentId: willBook ? studentId : undefined,
      };
      dataRef.current = {
        ...current,
        facilityBookings: (current.facilityBookings ?? []).map((s) =>
          s.id === slotId ? updated : s
        ),
      };
      setPersisted((prev) => {
        const prevTarget = (prev.data.facilityBookings ?? []).find((s) => s.id === slotId);
        if (!canToggleFacilityBooking(prevTarget, studentId).ok) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            facilityBookings: (prev.data.facilityBookings ?? []).map((s) =>
              s.id === slotId ? updated : s
            ),
          },
        };
      });
      return updated;
    },
    [addToast]
  );

  const toggleMarketPostLike = useCallback((postId: string) => {
    setPersisted((prev) => ({
      ...prev,
      data: {
        ...prev.data,
        marketPosts: (prev.data.marketPosts ?? []).map((p) => {
          if (p.id !== postId) return p;
          const baseLikes = Math.max(0, Math.trunc(safeFiniteNumber(p.likes, 0)));
          return {
            ...p,
            liked: !p.liked,
            likes: p.liked ? Math.max(0, baseLikes - 1) : baseLikes + 1,
          };
        }),
      },
    }));
  }, []);

  const createMarketPost = useCallback(
    (post: Omit<MarketPost, 'id' | 'likes' | 'liked' | 'createdAt'>): MarketPost => {
      const trimmedTitle = post.title.trim();
      const safePrice =
        post.category === 'Tặng miễn phí'
          ? 0
          : Math.max(0, Math.round(safeFiniteNumber(post.price, 0)));
      const created: MarketPost = {
        ...post,
        title: trimmedTitle,
        price: safePrice,
        condition: post.condition.trim() || 'Còn mới',
        id: trimmedTitle ? generateId('mk') : '',
        likes: 1,
        liked: true,
        createdAt: 'Vừa xong',
      };
      if (!created.id) {
        addToast({
          type: 'error',
          title: 'Không thể đăng tin',
          message: 'Tiêu đề bài đăng không được để trống.',
        });
        return created;
      }
      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          marketPosts: [created, ...(prev.data.marketPosts ?? [])],
        },
      }));
      return created;
    },
    [addToast]
  );

  const addRoomNote = useCallback(
    (roomId: string, author: string, text: string): RoomNote => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const trimmedText = text.trim().slice(0, 1000);
      const created: RoomNote = {
        id: roomId.trim() && trimmedText ? generateId('rn') : '',
        roomId,
        author: author.trim() || 'Sinh viên',
        text: trimmedText,
        time,
        createdAt: todayIsoDate(),
      };
      if (!created.id) return created;
      setPersisted((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          roomNotes: [created, ...(prev.data.roomNotes ?? [])],
        },
      }));
      return created;
    },
    []
  );

  const updateRoomIotState = useCallback(
    (roomId: string, updates: Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>>) => {
      if (!roomId.trim()) return;
      const safeUpdates = clampRoomIotState(updates);
      setPersisted((prev) => {
        const list = prev.data.roomIotStates ?? [];
        const existing = list.find((s) => s.roomId === roomId);
        const nextRow: RoomIotState = existing
          ? { ...existing, ...safeUpdates, updatedAt: todayIsoDate() }
          : {
              roomId,
              acOn: true,
              acTemp: 26,
              deskLampOn: true,
              heaterOn: false,
              choreDoneToday: false,
              pomodoroSessions: 2,
              ...safeUpdates,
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
    dataRef.current = freshData;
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
            dataRef.current = normalized;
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
    dbConnectedRef.current = false;
    sessionEpoch.current++;
    void signOutAdminSession();
    clearRuntimeSupabaseConfig();
    const cfg = getSupabaseConfig();
    setDbMode(cfg.source === 'none' ? 'local' : 'supabase');
    setDbStatus(cfg.source === 'none' ? 'local' : 'connecting');
    setDbSource(cfg.source);
    setDbUrl(cfg.url);
    setDbError(null);
    setPersisted(loadInitialState());
    addToast({ type: 'info', title: 'Đã ngắt kết nối tùy chỉnh', message: 'Đã đóng phiên làm việc.' });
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
      dataRef.current = normalized;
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
          dataRef.current = payload;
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
