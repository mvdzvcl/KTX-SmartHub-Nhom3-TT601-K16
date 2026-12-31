import type { UserRole } from '../types';

export type PortalBuildTarget = 'all' | 'student' | 'admin';
export type ActivePortalMode = 'all' | 'student' | 'admin';

/**
 * Compile-time portal target injected by Vite (`VITE_APP_PORTAL`).
 * - 'student': Standalone Student Web / Android App (Admin code & Reports excluded)
 * - 'admin': Standalone Admin Web / Android App (Student 3D/WebGL & Three.js tree-shaken out)
 * - 'all': Dual Web mode supporting `/admin`, `/student`, and `/` unified gateway
 */
export const PORTAL_BUILD_TARGET: PortalBuildTarget =
  import.meta.env.VITE_APP_PORTAL === 'student'
    ? 'student'
    : import.meta.env.VITE_APP_PORTAL === 'admin'
      ? 'admin'
      : 'all';

export function resolveActivePortalMode(): ActivePortalMode {
  if (PORTAL_BUILD_TARGET !== 'all') {
    return PORTAL_BUILD_TARGET;
  }

  if (typeof window === 'undefined') {
    return 'all';
  }

  const params = new URLSearchParams(window.location.search);
  const queryPortal = params.get('portal')?.toLowerCase();
  if (queryPortal === 'admin' || queryPortal === 'student') {
    return queryPortal;
  }

  const base = import.meta.env.BASE_URL;
  const path = window.location.pathname;
  const pathname = (path.startsWith(base) ? '/' + path.slice(base.length) : path).toLowerCase();
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return 'admin';
  }
  if (pathname === '/student' || pathname.startsWith('/student/')) {
    return 'student';
  }

  return 'all';
}

export const ACTIVE_PORTAL_MODE: ActivePortalMode = resolveActivePortalMode();

/**
 * When built as a standalone app (`student` or `admin`), cross-portal switching is completely disabled.
 * On web `/admin` or `/student` URL routes, the current tab is scoped to that role, with an optional
 * clean link to open the sibling portal in its own route.
 */
export const IS_PORTAL_BUILD_LOCKED = PORTAL_BUILD_TARGET !== 'all';
export const IS_PORTAL_SCOPED = ACTIVE_PORTAL_MODE !== 'all';

export const ALLOW_ADMIN_PORTAL = ACTIVE_PORTAL_MODE !== 'student';
export const ALLOW_STUDENT_PORTAL = ACTIVE_PORTAL_MODE !== 'admin';

export const DEFAULT_PORTAL_ROLE: UserRole =
  ACTIVE_PORTAL_MODE === 'student' ? 'student' : 'admin';

export const PORTAL_STORAGE_KEY =
  ACTIVE_PORTAL_MODE === 'student'
    ? 'ktx_tt601_k16_v1_student'
    : ACTIVE_PORTAL_MODE === 'admin'
      ? 'ktx_tt601_k16_v1_admin'
      : 'ktx_tt601_k16_v1';

export const PORTAL_BRAND =
  ACTIVE_PORTAL_MODE === 'admin'
    ? {
        name: 'KTX Admin',
        subtitle: 'Ban Quản lý Ký túc xá',
        shortBadge: 'BQL KTX',
      }
    : ACTIVE_PORTAL_MODE === 'student'
      ? {
          name: 'KTX SmartHub',
          subtitle: 'Cổng Sinh viên Nội trú',
          shortBadge: 'Student App',
        }
      : {
          name: 'KTX SmartHub',
          subtitle: 'Hệ thống Quản lý KTX · TT601-K16',
          shortBadge: 'TT601-K16',
        };
