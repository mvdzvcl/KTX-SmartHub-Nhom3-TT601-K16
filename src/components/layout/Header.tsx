import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  Database,
  ExternalLink,
  GraduationCap,
  Info,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Receipt,
  Search,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  ALLOW_ADMIN_PORTAL,
  ALLOW_STUDENT_PORTAL,
  IS_PORTAL_BUILD_LOCKED,
  IS_PORTAL_SCOPED,
  PORTAL_BRAND,
} from '../../config/portalConfig';
import { useDorm } from '../../context/DormContext';
import type { PageId } from '../../types';
import { cn, formatCurrency, formatDateTime } from '../../utils/format';
import { TRANSITION_MENU } from '../motion/MotionPrimitives';
import { CtechLogo } from '../ui/CtechLogo';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

interface SearchResultItem {
  id: string;
  category: 'Phòng ở' | 'Sinh viên' | 'Hóa đơn' | 'Thông báo';
  title: string;
  subtitle: string;
  targetPage: PageId;
  queryText: string;
}

const PAGE_LABELS: Record<PageId, { admin: string; student: string }> = {
  dashboard: { admin: 'Tổng quan', student: 'Tổng quan' },
  rooms: { admin: 'Tòa nhà & phòng ở', student: 'Phòng ở của tôi' },
  students: { admin: 'Sinh viên & hợp đồng', student: 'Hồ sơ & hợp đồng' },
  billing: { admin: 'Điện nước & hóa đơn', student: 'Hóa đơn & thanh toán' },
  operations: { admin: 'Sự cố & thông báo', student: 'Báo hỏng & hỗ trợ' },
  reports: { admin: 'Báo cáo & thống kê', student: 'Tổng quan' },
  campus: { admin: 'Tiện ích KTX', student: 'Tiện ích & Cộng đồng' },
  about: { admin: 'Giới thiệu Nhóm 3', student: 'Giới thiệu Nhóm 3' },
};

const POPOVER_MOTION = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 2 },
  transition: TRANSITION_MENU,
};

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    user,
    currentStudent,
    activePage,
    setActivePage,
    theme,
    toggleTheme,
    globalSearch,
    setGlobalSearch,
    rooms,
    buildings,
    students,
    invoices,
    announcements,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    switchRole,
    logout,
    dbStatus,
    dbMode,
    openDatabaseModal,
    getRoomById,
  } = useDorm();

  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notiOpen, setNotiOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const notiRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const isAdmin = user?.role === 'admin';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const studentRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;

  useEffect(() => {
    if (mobileSearchOpen) {
      window.setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notiRef.current && !notiRef.current.contains(target)) {
        setNotiOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyShortcut);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyShortcut);
    };
  }, []);

  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];

    const results: SearchResultItem[] = [];

    for (const room of rooms) {
      const building = buildings.find((b) => b.id === room.buildingId);
      const hay = `${room.code} ${building?.name ?? ''} ${building?.code ?? ''} tầng ${room.floor}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `room-${room.id}`,
          category: 'Phòng ở',
          title: `Phòng ${room.code}`,
          subtitle: `${building?.name ?? ''} · Tầng ${room.floor} · ${formatCurrency(room.pricePerMonth)}`,
          targetPage: 'rooms',
          queryText: room.code,
        });
      }
      if (results.length >= 4) break;
    }

    if (isAdmin) {
      let studentMatches = 0;
      for (const st of students) {
        const hay = `${st.studentCode} ${st.fullName} ${st.className} ${st.phone} ${st.cccd}`.toLowerCase();
        if (hay.includes(q)) {
          results.push({
            id: `st-${st.id}`,
            category: 'Sinh viên',
            title: `${st.fullName} · ${st.studentCode}`,
            subtitle: `Lớp ${st.className} · ${st.phone}`,
            targetPage: 'students',
            queryText: st.studentCode,
          });
          studentMatches += 1;
        }
        if (studentMatches >= 4) break;
      }
    }

    let invoiceMatches = 0;
    const visibleInvoices = isAdmin
      ? invoices
      : invoices.filter(
          (inv) =>
            currentStudent &&
            (inv.roomId === currentStudent.roomId || inv.studentId === currentStudent.id)
        );
    for (const inv of visibleInvoices) {
      const room = rooms.find((r) => r.id === inv.roomId);
      const hay = `${inv.invoiceCode} ${inv.month} ${room?.code ?? ''}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `inv-${inv.id}`,
          category: 'Hóa đơn',
          title: `${inv.invoiceCode} · Phòng ${room?.code ?? ''}`,
          subtitle: `Kỳ ${inv.month} · ${formatCurrency(inv.totalAmount)}`,
          targetPage: 'billing',
          queryText: inv.invoiceCode,
        });
        invoiceMatches += 1;
      }
      if (invoiceMatches >= 3) break;
    }

    let annMatches = 0;
    for (const ann of announcements) {
      const hay = `${ann.title} ${ann.category} ${ann.content}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `ann-${ann.id}`,
          category: 'Thông báo',
          title: ann.title,
          subtitle: `${ann.category} · ${ann.author}`,
          targetPage: 'operations',
          queryText: ann.title.slice(0, 24),
        });
        annMatches += 1;
      }
      if (annMatches >= 3) break;
    }

    return results.slice(0, 10);
  }, [globalSearch, rooms, buildings, students, invoices, announcements, isAdmin, currentStudent]);

  const demoStudents = useMemo(() => {
    const active = students.filter((s) => s.status === 'active' && s.roomId);
    return (active.length > 0 ? active : students).slice(0, 3);
  }, [students]);

  const currentLabel = isAdmin
    ? PAGE_LABELS[activePage].admin
    : PAGE_LABELS[activePage].student;

  const getCategoryIcon = (category: SearchResultItem['category']) => {
    const props = { className: 'h-4 w-4 text-[#6b7487] dark:text-[#7a8296]', strokeWidth: 1.5 };
    switch (category) {
      case 'Phòng ở':
        return <Building2 {...props} />;
      case 'Sinh viên':
        return <User {...props} />;
      case 'Hóa đơn':
        return <Receipt {...props} />;
      case 'Thông báo':
        return <Megaphone {...props} />;
    }
  };

  return (
    <>
      <header
        className={cn(
          'no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-4 border-b px-3.5 md:backdrop-blur-xl sm:px-6 lg:px-8',
          isAdmin
            ? 'border-[#111827]/[0.08] bg-[#f5f7fa] md:bg-[#f5f7fa]/92 dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14] md:dark:bg-[#0b0d14]/92'
            : 'border-[#1d4ed8]/[0.10] bg-[#eef4ff] md:bg-[#eef4ff]/88 dark:border-[#38bdf8]/[0.12] dark:bg-[#080c17] md:dark:bg-[#080c17]/90'
        )}
      >
        {/* Left: Mobile App-Native Brand Pill + Menu / Desktop Page Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className={cn(
              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform active:scale-95 lg:hidden',
              isAdmin
                ? 'border-indigo-500/20 bg-white text-[#1e1b4b] shadow-sm dark:border-indigo-400/20 dark:bg-[#15192b] dark:text-indigo-200'
                : 'border-sky-500/20 bg-white text-[#1d4ed8] shadow-sm dark:border-sky-400/20 dark:bg-[#101a34] dark:text-sky-300'
            )}
          >
            <Menu className="h-4 w-4" strokeWidth={1.8} />
          </button>

          {/* Mobile App Brand & Context Pill */}
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <CtechLogo size="xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold leading-tight text-[#0f172a] dark:text-[#eef0f5]">
                  {activePage === 'dashboard' ? 'Trang chủ' : currentLabel}
                </span>
                {!isAdmin && studentRoom && (
                  <span className="shrink-0 rounded-md bg-[#1d4ed8]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1d4ed8] dark:bg-[#38bdf8]/20 dark:text-[#7dd3fc]">
                    {studentRoom.code}
                  </span>
                )}
                {isAdmin && (
                  <span className="shrink-0 rounded-md bg-indigo-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="truncate text-[10px] text-[#64748b] dark:text-[#8ea0bd]">
                {PORTAL_BRAND.name} ·{' '}
                {isAdmin ? (dbMode === 'supabase' ? 'Cloud Live' : 'Offline') : 'CTECH'}
              </p>
            </div>
          </div>

          {/* Desktop Quiet Context Label */}
          <span className="hidden truncate text-sm font-medium text-[#111827] md:inline dark:text-[#eef0f5]">
            {currentLabel}
          </span>
        </div>

        {/* Center: Desktop Quiet search input with keycap */}
        <div ref={searchRef} className="relative hidden max-w-sm flex-1 md:block">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#6b7487] dark:text-[#7a8296]"
              strokeWidth={1.5}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={globalSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Tìm kiếm"
              className="h-9 w-full rounded-lg border border-[#111827]/[0.08] bg-[#eceff4] pl-9 pr-14 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8]/50 focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:text-[#eef0f5] dark:placeholder:text-[#7a8296] dark:focus:border-[#60a5fa]/50 dark:focus:bg-[#1a1e28]"
            />
            {globalSearch ? (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2 rounded p-1 text-[#6b7487] hover:text-[#111827] dark:text-[#7a8296] dark:hover:text-[#eef0f5]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ) : (
              <div className="pointer-events-none absolute right-2.5 flex items-center gap-1">
                <kbd className="inline-flex h-5 items-center rounded-[4px] border border-[#111827]/[0.10] bg-white px-1.5 font-mono text-[11px] text-[#6b7487] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#7a8296]">
                  Ctrl K
                </kbd>
              </div>
            )}
          </div>

          <AnimatePresence>
            {searchFocused && globalSearch.trim().length > 0 && (
              <motion.div
                {...POPOVER_MOTION}
                className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-[#111827]/[0.10] bg-white shadow-float dark:border-[#eef0f5]/[0.10] dark:bg-[#11141c] dark:shadow-dark-float"
              >
                <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-3.5 py-2 text-xs text-[#6b7487] dark:border-[#eef0f5]/[0.08] dark:text-[#7a8296]">
                  <span>Kết quả tìm kiếm</span>
                  <span className="font-mono tabular-nums">{searchResults.length}</span>
                </div>

                {searchResults.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#6b7487] dark:text-[#7a8296]">
                    Không tìm thấy kết quả cho &ldquo;{globalSearch}&rdquo;
                  </div>
                ) : (
                  <ul className="max-h-80 divide-y divide-[#111827]/[0.06] overflow-y-auto dark:divide-[#eef0f5]/[0.06]">
                    {searchResults.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePage(item.targetPage);
                            setGlobalSearch(item.queryText);
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-[#f5f7fa] dark:hover:bg-[#1a1e28]"
                        >
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                            {getCategoryIcon(item.category)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                                {item.title}
                              </p>
                              <span className="shrink-0 text-xs text-[#6b7487] dark:text-[#7a8296]">
                                {item.category}
                              </span>
                            </div>
                            <p className="truncate text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Tactile App Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Mobile Search Trigger */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            aria-label="Tìm kiếm nhanh"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#111827]/[0.08] bg-white text-[#4b5565] shadow-sm transition-transform active:scale-95 md:hidden dark:border-[#eef0f5]/[0.10] dark:bg-[#151b2c] dark:text-[#a3a9b8]"
          >
            <Search className="h-4 w-4" strokeWidth={1.7} />
          </button>

          {/* Database status control — Admin ONLY (students never see technical DB settings) */}
          {isAdmin && (
            <button
              type="button"
              onClick={openDatabaseModal}
              title="Cấu hình Cơ sở dữ liệu"
              className="hidden sm:inline-flex h-8 items-center gap-2 rounded-lg border border-[#111827]/[0.10] bg-white px-2.5 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
            >
              {dbMode === 'supabase' ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a] dark:bg-[#4cc38a]" />
                  <span>{dbStatus === 'syncing' ? 'Đang đồng bộ' : 'CSDL Cloud'}</span>
                </>
              ) : (
                <>
                  <Database className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />
                  <span>CSDL</span>
                </>
              )}
            </button>
          )}

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
            aria-label="Chuyển chế độ sáng tối"
            className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded-lg border border-[#111827]/[0.09] bg-white text-[#4b5565] shadow-sm sm:shadow-none transition-transform active:scale-95 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#151b2c] sm:dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.6} />
            )}
          </button>

          {/* Notifications */}
          <div ref={notiRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotiOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Thông báo hệ thống"
              className="relative inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded-lg border border-[#111827]/[0.09] bg-white text-[#4b5565] shadow-sm sm:shadow-none transition-transform active:scale-95 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#151b2c] sm:dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
            >
              <Bell className="h-4 w-4" strokeWidth={1.6} />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white shadow-sm">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notiOpen && (
                <motion.div
                  {...POPOVER_MOTION}
                  className="absolute right-0 top-11 z-50 w-[calc(100vw-28px)] max-w-sm overflow-hidden rounded-2xl border border-[#111827]/[0.10] bg-white shadow-float dark:border-[#eef0f5]/[0.10] dark:bg-[#11141c] dark:shadow-dark-float"
                >
                  <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-4 py-3 dark:border-[#eef0f5]/[0.08]">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                        Thông báo
                      </h3>
                      {unreadCount > 0 && (
                        <span className="font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                          {unreadCount} chưa đọc
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#93c5fd]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Đọc tất cả
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 divide-y divide-[#111827]/[0.06] overflow-y-auto dark:divide-[#eef0f5]/[0.06]">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-[#6b7487] dark:text-[#7a8296]">
                        Chưa có thông báo mới
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((noti) => (
                        <button
                          key={noti.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(noti.id);
                            if (noti.targetPage) setActivePage(noti.targetPage);
                            setNotiOpen(false);
                          }}
                          className={cn(
                            'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-[#f5f7fa] dark:hover:bg-[#1a1e28]',
                            !noti.read && 'bg-[#1d4ed8]/[0.03] dark:bg-[#60a5fa]/[0.04]'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                              noti.read
                                ? 'bg-[#111827]/20 dark:bg-[#eef0f5]/20'
                                : noti.type === 'error'
                                ? 'bg-[#dc2626] dark:bg-[#e5484d]'
                                : noti.type === 'warning'
                                ? 'bg-[#d97706] dark:bg-[#eab308]'
                                : noti.type === 'success'
                                ? 'bg-[#16a34a] dark:bg-[#4cc38a]'
                                : 'bg-[#1d4ed8] dark:bg-[#60a5fa]'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                              {noti.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                              {noti.message}
                            </p>
                            <p className="mt-1 font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                              {formatDateTime(noti.createdAt)}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile & portal-safe switcher */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotiOpen(false);
              }}
              className="flex h-9 sm:h-8 items-center gap-2 rounded-xl sm:rounded-lg border border-[#111827]/[0.09] bg-white pl-1.5 pr-2 sm:pr-2.5 shadow-sm sm:shadow-none transition-transform active:scale-95 hover:bg-[#eceff4] dark:border-[#eef0f5]/[0.10] dark:bg-[#151b2c] sm:dark:bg-[#1a1e28] dark:hover:bg-[#232836]"
            >
              <span
                className={cn(
                  'flex h-6 w-6 sm:h-5 sm:w-5 items-center justify-center rounded-lg sm:rounded-[4px] font-mono text-[11px] font-semibold text-white',
                  isAdmin
                    ? 'bg-gradient-to-br from-[#1e1b4b] to-[#312e81]'
                    : 'bg-gradient-to-br from-[#2563eb] to-[#0284c7]'
                )}
              >
                {user?.avatarInitials ?? 'QL'}
              </span>
              <span className="hidden max-w-32 truncate text-xs font-medium text-[#111827] sm:inline dark:text-[#eef0f5]">
                {user?.name ?? 'Tài khoản'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  {...POPOVER_MOTION}
                  className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-2xl border border-[#111827]/[0.10] bg-white shadow-float dark:border-[#eef0f5]/[0.10] dark:bg-[#11141c] dark:shadow-dark-float"
                >
                  <div className="border-b border-[#111827]/[0.08] px-4 py-3 dark:border-[#eef0f5]/[0.08]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                        {user?.name}
                      </p>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          isAdmin
                            ? 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200'
                            : 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200'
                        )}
                      >
                        {isAdmin ? 'BQL KTX' : 'Sinh viên'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#6b7487] dark:text-[#7a8296]">
                      {user?.email}
                    </p>
                  </div>

                  {/* Role / Demo Account Switcher — Strictly Portal-Aware */}
                  {(ALLOW_ADMIN_PORTAL && ALLOW_STUDENT_PORTAL) || ALLOW_STUDENT_PORTAL ? (
                    <div className="border-b border-[#111827]/[0.08] p-2 dark:border-[#eef0f5]/[0.08]">
                      <p className="px-2.5 pb-1.5 pt-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                        {ALLOW_ADMIN_PORTAL && ALLOW_STUDENT_PORTAL
                          ? 'Chuyển nhanh vai trò'
                          : 'Đổi tài khoản sinh viên mẫu'}
                      </p>

                      {ALLOW_ADMIN_PORTAL && ALLOW_STUDENT_PORTAL && (
                        <button
                          type="button"
                          onClick={() => {
                            switchRole('admin');
                            setProfileOpen(false);
                          }}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150',
                            isAdmin
                              ? 'bg-[#eceff4] text-[#111827] dark:bg-[#1a1e28] dark:text-[#eef0f5]'
                              : 'text-[#4b5565] hover:bg-[#f5f7fa] dark:text-[#a3a9b8] dark:hover:bg-[#1a1e28]/60'
                          )}
                        >
                          <ShieldCheck
                            className="h-4 w-4 shrink-0 text-[#6b7487] dark:text-[#7a8296]"
                            strokeWidth={1.5}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate">Ban quản lý KTX</p>
                            <p className="text-xs font-normal text-[#6b7487] dark:text-[#7a8296]">
                              Toàn quyền quản trị
                            </p>
                          </div>
                        </button>
                      )}

                      {ALLOW_STUDENT_PORTAL && (
                        <div className="mt-0.5 space-y-0.5">
                          {demoStudents.map((st) => {
                            const isSelected = !isAdmin && currentStudent?.id === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  switchRole('student', st.id);
                                  setProfileOpen(false);
                                }}
                                className={cn(
                                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150',
                                  isSelected
                                    ? 'bg-[#eceff4] text-[#111827] dark:bg-[#1a1e28] dark:text-[#eef0f5]'
                                    : 'text-[#4b5565] hover:bg-[#f5f7fa] dark:text-[#a3a9b8] dark:hover:bg-[#1a1e28]/60'
                                )}
                              >
                                <GraduationCap
                                  className="h-4 w-4 shrink-0 text-[#6b7487] dark:text-[#7a8296]"
                                  strokeWidth={1.5}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate">{st.fullName}</p>
                                  <p className="font-mono text-xs font-normal text-[#6b7487] dark:text-[#7a8296]">
                                    {st.studentCode} · {st.className}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Open sibling web portal link (Web URL mode only, NEVER inside standalone APKs) */}
                  {!IS_PORTAL_BUILD_LOCKED && IS_PORTAL_SCOPED && (
                    <div className="border-b border-[#111827]/[0.08] p-2 dark:border-[#eef0f5]/[0.08]">
                      <a
                        href={isAdmin ? '/student' : '/admin'}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#1d4ed8] transition-colors hover:bg-[#1d4ed8]/[0.07] dark:text-[#7dd3fc] dark:hover:bg-[#38bdf8]/[0.10]"
                      >
                        <span className="inline-flex items-center gap-2">
                          {isAdmin ? (
                            <GraduationCap className="h-4 w-4" strokeWidth={1.5} />
                          ) : (
                            <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                          )}
                          <span>{isAdmin ? 'Mở Cổng Sinh viên (/student)' : 'Mở Cổng Admin (/admin)'}</span>
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                      </a>
                    </div>
                  )}

                  <div className="p-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          openDatabaseModal();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:bg-[#f5f7fa] hover:text-[#111827] sm:hidden dark:text-[#a3a9b8] dark:hover:bg-[#1a1e28] dark:hover:text-[#eef0f5]"
                      >
                        <Database className="h-4 w-4 text-[#16a34a]" strokeWidth={1.5} />
                        <span>
                          {dbMode === 'supabase' ? 'CSDL Cloud (Đã kết nối)' : 'Cấu hình CSDL'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage('about');
                        setProfileOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:bg-[#f5f7fa] hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:bg-[#1a1e28] dark:hover:text-[#eef0f5]"
                    >
                      <Info className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />
                      <span>Giới thiệu Nhóm 3</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#dc2626] transition-colors duration-150 hover:bg-[#dc2626]/[0.06] dark:text-[#e5484d] dark:hover:bg-[#e5484d]/[0.10]"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* ================= MOBILE QUICK SEARCH SHEET (< md) ================= */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <div className="no-print fixed inset-0 z-50 flex flex-col bg-[#070b14]/55 p-3 pt-4 backdrop-blur-sm md:hidden">
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={TRANSITION_MENU}
              className="overflow-hidden rounded-2xl border border-[#111827]/[0.10] bg-white shadow-2xl dark:border-[#eef0f5]/[0.12] dark:bg-[#101625]"
            >
              <div className="flex items-center gap-2 border-b border-[#111827]/[0.08] px-3.5 py-3 dark:border-[#eef0f5]/[0.08]">
                <Search className="h-4 w-4 shrink-0 text-[#1d4ed8] dark:text-[#60a5fa]" />
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={
                    isAdmin
                      ? 'Tìm phòng, MSSV, họ tên, hóa đơn...'
                      : 'Tìm phòng, hóa đơn, thông báo...'
                  }
                  className="flex-1 bg-transparent text-sm text-[#111827] placeholder:text-[#6b7487] focus:outline-none dark:text-[#eef0f5]"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => setGlobalSearch('')}
                    className="rounded-lg p-1 text-[#6b7487]"
                    aria-label="Xóa từ khóa"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen(false)}
                  className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 text-xs font-medium text-[#334155] dark:bg-[#1e263c] dark:text-[#cbd5e1]"
                >
                  Đóng
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto">
                {globalSearch.trim().length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748b] dark:text-[#8ea0bd]">
                    Nhập mã phòng (VD: <span className="font-mono font-semibold">A1-101</span>),
                    mã hóa đơn hoặc thông báo để chuyển nhanh.
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748b] dark:text-[#8ea0bd]">
                    Không tìm thấy kết quả cho &ldquo;{globalSearch}&rdquo;
                  </div>
                ) : (
                  <ul className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
                    {searchResults.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePage(item.targetPage);
                            setGlobalSearch(item.queryText);
                            setMobileSearchOpen(false);
                          }}
                          className="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-[#f1f5f9] dark:active:bg-[#1a2238]"
                        >
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                            {getCategoryIcon(item.category)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                                {item.title}
                              </p>
                              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-[#475569] dark:bg-white/10 dark:text-[#94a3b8]">
                                {item.category}
                              </span>
                            </div>
                            <p className="truncate text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.div>
            <button
              type="button"
              aria-label="Đóng tìm kiếm"
              onClick={() => setMobileSearchOpen(false)}
              className="flex-1"
            />
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
