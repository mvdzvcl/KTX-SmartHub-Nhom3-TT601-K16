import { describe, expect, it, vi } from 'vitest';
import {
  aggregateInvoices,
  buildAssetInventoryRows,
  buildExpiringContractRows,
  buildMaintenanceCostRows,
  buildOverdueDebtRows,
  buildResidencyDeclarationRows,
  buildResidentMovementRows,
  buildSecurityAuditRows,
  buildViolationReportRows,
  diffDaysFromRef,
  getPeriodDisplayLabel,
  inferStudentCohort,
  inferStudentPolicy,
  matchesReportPeriod,
  REFERENCE_DATE_STR,
  splitServiceFee,
} from '../src/utils/adminReports';
import type {
  Building,
  Contract,
  GateCheckIn,
  Invoice,
  MaintenanceRequest,
  PassRequest,
  RegistrationApplication,
  Room,
  Student,
  Violation,
} from '../src/types';

vi.mock('../src/utils/calendar', () => ({ todayVN: () => '2026-12-25' }));

const sampleBuilding: Building = {
  id: 'b-1',
  code: 'B1',
  name: 'Tòa B1',
  gender: 'Nam',
  floors: 4,
  description: 'Khu CLC',
  managerName: 'Nguyễn Quản Lý',
};

const sampleRoom: Room = {
  id: 'r-1',
  buildingId: 'b-1',
  code: 'B1-101',
  floor: 1,
  type: 4,
  capacity: 4,
  pricePerMonth: 1200000,
  status: 'available',
  amenities: ['Điều hòa', 'Nóng lạnh'],
};

const sampleStudent: Student = {
  id: 's-1',
  studentCode: 'TT601001',
  fullName: 'Nguyễn Văn An',
  gender: 'Nam',
  dateOfBirth: '2006-03-14',
  className: 'TT601-K16',
  faculty: 'CNTT',
  cccd: '001206000001',
  phone: '0912345678',
  email: 'an@example.edu.vn',
  hometown: 'Hà Nội',
  roomId: 'r-1',
  status: 'active',
  createdAt: '2026-09-01',
};

function assertFiniteNumbers(obj: unknown): void {
  if (typeof obj === 'number') {
    expect(Number.isFinite(obj)).toBe(true);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach(assertFiniteNumbers);
    return;
  }
  if (obj && typeof obj === 'object') {
    Object.values(obj).forEach(assertFiniteNumbers);
  }
}

describe('adminReports', () => {
  describe('period filters and date math', () => {
    it('matches all supported report periods accurately', () => {
      expect(matchesReportPeriod('2026-12-15', '2026-12')).toBe(true);
      expect(matchesReportPeriod('2026-11-15', '2026-12')).toBe(false);
      expect(matchesReportPeriod('2026-11-01', '2026-11')).toBe(true);
      expect(matchesReportPeriod('2026-10-01', 'Q4-2026')).toBe(true);
      expect(matchesReportPeriod('2026-09-30', 'Q4-2026')).toBe(false);
      expect(matchesReportPeriod('2026-08-01', 'HK1-2627')).toBe(true);
      expect(matchesReportPeriod('2027-01-31', 'HK1-2627')).toBe(true);
      expect(matchesReportPeriod('2027-02-01', 'HK1-2627')).toBe(false);
      expect(matchesReportPeriod('2024-01-01', 'all')).toBe(true);
    });

    it('returns non-empty display labels for every period', () => {
      expect(getPeriodDisplayLabel('2026-12')).toContain('12/2026');
      expect(getPeriodDisplayLabel('2026-11')).toContain('11/2026');
      expect(getPeriodDisplayLabel('Q4-2026')).toContain('Quý IV');
      expect(getPeriodDisplayLabel('HK1-2627')).toContain('2026');
      expect(getPeriodDisplayLabel('all')).toContain('Toàn bộ');
    });

    it('computes diffDaysFromRef safely including invalid dates', () => {
      expect(diffDaysFromRef('2026-12-30')).toBe(5);
      expect(diffDaysFromRef(REFERENCE_DATE_STR)).toBe(0);
      expect(diffDaysFromRef('2000-01-01')).toBeLessThan(0);
      expect(diffDaysFromRef('not-a-date')).toBe(0);
    });
  });

  describe('financial math and empty safety', () => {
    it('splits service fees so parts sum exactly to serviceFee', () => {
      expect(splitServiceFee(0)).toEqual({
        parkingFee: 0,
        internetFee: 0,
        otherServiceFee: 0,
      });
      expect(splitServiceFee(-50000)).toEqual({
        parkingFee: 0,
        internetFee: 0,
        otherServiceFee: 0,
      });
      for (const fee of [30000, 100000, 120000, 150000, 250000]) {
        const s = splitServiceFee(fee);
        expect(s.parkingFee + s.internetFee + s.otherServiceFee).toBe(fee);
        expect(s.otherServiceFee).toBeGreaterThanOrEqual(0);
      }
    });

    it('aggregates empty invoice arrays to zeros without NaN or Infinity', () => {
      const result = aggregateInvoices([]);
      expect(result).toEqual({
        roomFee: 0,
        electricityFee: 0,
        waterFee: 0,
        parkingFee: 0,
        internetFee: 0,
        otherServiceFee: 0,
        totalDue: 0,
        collected: 0,
        outstanding: 0,
      });
      assertFiniteNumbers(result);
    });

    it('aggregates paid, unpaid, and overdue invoices accurately', () => {
      const invoices: Invoice[] = [
        {
          id: 'i-1',
          invoiceCode: 'HD-001',
          roomId: 'r-1',
          month: '2026-12',
          roomFee: 1200000,
          electricityUsage: 50,
          electricityFee: 150000,
          waterUsage: 5,
          waterFee: 50000,
          serviceFee: 100000,
          totalAmount: 1500000,
          dueDate: '2026-12-20',
          status: 'paid',
        },
        {
          id: 'i-2',
          invoiceCode: 'HD-002',
          roomId: 'r-1',
          month: '2026-12',
          roomFee: 1200000,
          electricityUsage: 40,
          electricityFee: 120000,
          waterUsage: 4,
          waterFee: 40000,
          serviceFee: 120000,
          totalAmount: 1480000,
          dueDate: '2026-12-15',
          status: 'overdue',
        },
        {
          id: 'i-3',
          invoiceCode: 'HD-003',
          roomId: 'r-1',
          month: '2026-12',
          roomFee: 800000,
          electricityUsage: 20,
          electricityFee: 60000,
          waterUsage: 2,
          waterFee: 20000,
          serviceFee: 50000,
          totalAmount: 930000,
          dueDate: '2026-12-30',
          status: 'unpaid',
        },
      ];

      const agg = aggregateInvoices(invoices);
      expect(agg.roomFee).toBe(3200000);
      expect(agg.electricityFee).toBe(330000);
      expect(agg.waterFee).toBe(110000);
      expect(agg.parkingFee + agg.internetFee + agg.otherServiceFee).toBe(270000);
      expect(agg.totalDue).toBe(3910000);
      expect(agg.collected).toBe(1500000);
      expect(agg.outstanding).toBe(2410000);
      expect(agg.collected + agg.outstanding).toBe(agg.totalDue);
      assertFiniteNumbers(agg);
    });

    it('builds overdue debt rows excluding paid and future unpaid unless requested', () => {
      const invoices: Invoice[] = [
        {
          id: 'i-paid',
          invoiceCode: 'HD-P',
          roomId: 'r-1',
          month: '2026-12',
          roomFee: 1000000,
          electricityUsage: 0,
          electricityFee: 0,
          waterUsage: 0,
          waterFee: 0,
          serviceFee: 0,
          totalAmount: 1000000,
          dueDate: '2026-12-01',
          status: 'paid',
        },
        {
          id: 'i-over',
          invoiceCode: 'HD-O',
          roomId: 'r-1',
          month: '2026-11',
          roomFee: 1000000,
          electricityUsage: 0,
          electricityFee: 0,
          waterUsage: 0,
          waterFee: 0,
          serviceFee: 0,
          totalAmount: 1000000,
          dueDate: '2026-12-15',
          status: 'overdue',
        },
        {
          id: 'i-unpaid-future',
          invoiceCode: 'HD-U',
          roomId: 'r-1',
          month: '2026-12',
          roomFee: 900000,
          electricityUsage: 0,
          electricityFee: 0,
          waterUsage: 0,
          waterFee: 0,
          serviceFee: 0,
          totalAmount: 900000,
          dueDate: '2026-12-30',
          status: 'unpaid',
        },
      ];

      const strict = buildOverdueDebtRows(invoices, [sampleRoom], [sampleBuilding], [sampleStudent]);
      expect(strict).toHaveLength(1);
      expect(strict[0].invoiceCode).toBe('HD-O');
      expect(strict[0].daysOverdue).toBe(10);
      expect(strict[0].occupantCount).toBe(1);

      const withNearDue = buildOverdueDebtRows(
        invoices,
        [sampleRoom],
        [sampleBuilding],
        [sampleStudent],
        true
      );
      expect(withNearDue).toHaveLength(2);
      assertFiniteNumbers(withNearDue);
    });
  });

  describe('empty-array safety across all report builders', () => {
    it('handles empty datasets cleanly with no throws or NaN values', () => {
      expect(buildOverdueDebtRows([], [], [], [])).toEqual([]);
      expect(buildResidencyDeclarationRows([], [], [], [])).toEqual([]);
      expect(buildResidentMovementRows([], [], [], [], [])).toEqual([]);
      expect(buildExpiringContractRows([], [], [], [], 30)).toEqual([]);
      expect(buildAssetInventoryRows([], [], [])).toEqual([]);
      expect(buildMaintenanceCostRows([], [], [])).toEqual([]);
      expect(buildViolationReportRows([], [], [], [])).toEqual([]);
      expect(buildSecurityAuditRows([], [], [], [], [])).toEqual([]);
    });
  });

  describe('domain report builders', () => {
    it('counts only actual recorded room transfers on their event date', () => {
      const contract: Contract = {
        id: 'c', contractCode: 'C', studentId: sampleStudent.id, roomId: sampleRoom.id,
        createdAt: '2026-10-01', startDate: '2026-10-01', endDate: '2027-06-01',
        monthlyRent: 1, deposit: 1, status: 'active',
        transfers: [{ from: 'old', to: sampleRoom.id, date: '2026-11-02' }],
      };
      const rows = buildResidentMovementRows([sampleStudent], [contract], [], [sampleRoom], [sampleBuilding]);
      expect(rows.filter(row => row.eventType === 'transfer').map(row => row.date)).toEqual(['2026-11-02']);
    });

    it('builds residency declarations, expiring contracts, and movement events', () => {
      const contracts: Contract[] = [
        {
          id: 'c-1',
          contractCode: 'HDK-1',
          studentId: 's-1',
          roomId: 'r-1',
          startDate: '2026-09-01',
          endDate: '2027-01-10',
          monthlyRent: 1200000,
          deposit: 1200000,
          status: 'active',
          createdAt: '2026-09-01',
        },
        {
          id: 'c-2',
          contractCode: 'HDK-2',
          studentId: 's-1',
          roomId: 'r-1',
          startDate: '2027-01-11',
          endDate: '2027-06-30',
          monthlyRent: 1200000,
          deposit: 1200000,
          status: 'terminated',
          createdAt: '2026-12-01',
        },
      ];
      const regs: RegistrationApplication[] = [
        {
          id: 'reg-1',
          studentCode: 'TT601002',
          fullName: 'Trần Thị Bình',
          gender: 'Nữ',
          className: 'TT601-K16',
          faculty: 'CNTT',
          cccd: '001206000002',
          phone: '0987654321',
          email: 'binh@example.edu.vn',
          hometown: 'Nam Định',
          preferredBuildingId: 'b-1',
          preferredRoomType: 4,
          submittedAt: '2026-12-10',
          status: 'approved',
          assignedRoomId: 'r-1',
        },
      ];

      const residency = buildResidencyDeclarationRows(
        [sampleStudent],
        contracts,
        [sampleRoom],
        [sampleBuilding]
      );
      expect(residency).toHaveLength(1);
      expect(residency[0].declarationType).toBe('Tạm trú');
      expect(residency[0].roomCode).toBe('B1-101');

      const expiring = buildExpiringContractRows(
        contracts,
        [sampleStudent],
        [sampleRoom],
        [sampleBuilding],
        30
      );
      expect(expiring).toHaveLength(1);
      expect(expiring[0].contractCode).toBe('HDK-1');
      expect(expiring[0].daysLeft).toBe(16);

      const movements = buildResidentMovementRows(
        [sampleStudent],
        contracts,
        regs,
        [sampleRoom],
        [sampleBuilding]
      );
      expect(movements.filter(m => m.eventType === 'check_in')).toHaveLength(2);
      const linked = buildResidentMovementRows([sampleStudent], contracts,
        [{ ...regs[0], studentCode: sampleStudent.studentCode }], [sampleRoom], [sampleBuilding]);
      expect(linked.filter(m => m.eventType === 'check_in')).toHaveLength(1);
      expect(buildResidentMovementRows([sampleStudent], [], [], [sampleRoom], [sampleBuilding])).toEqual([]);
      expect(movements.some((m) => m.eventType === 'check_out')).toBe(true);
    });

    it('builds asset inventory, maintenance cost, violations, and security audit rows', () => {
      const maint: MaintenanceRequest[] = [
        {
          id: 'm-1',
          code: 'BT-001',
          roomId: 'r-1',
          studentId: 's-1',
          category: 'Điều hòa / Quạt',
          title: 'Không lạnh',
          description: 'Cần nạp gas',
          priority: 'high',
          status: 'in_progress',
          createdAt: '2026-12-20',
          updatedAt: '2026-12-21',
        },
        {
          id: 'm-2',
          code: 'BT-002',
          roomId: 'r-1',
          studentId: 's-1',
          category: 'Điện',
          title: 'Ổ cắm lỏng',
          description: 'Chưa sửa',
          priority: 'low',
          status: 'pending',
          createdAt: '2026-12-22',
          updatedAt: '2026-12-22',
        },
      ];
      const assets = buildAssetInventoryRows([sampleRoom], [sampleBuilding], maint);
      expect(assets.some((a) => a.condition === 'Đang sửa' && a.assetCategory === 'Điện lạnh')).toBe(true);
      expect(assets.some((a) => a.assetCategory === 'Thiết bị nước')).toBe(true);

      const costs = buildMaintenanceCostRows(maint, [sampleRoom], [sampleBuilding]);
      const pendingCost = costs.find((c) => c.id === 'm-2');
      const highInProgress = costs.find((c) => c.id === 'm-1');
      expect(pendingCost?.costVnd).toBe(0);
      expect(highInProgress?.costVnd).toBe(650000); // 480000 * 1.35 = 648000 -> rounded to nearest 5000 = 650000
      assertFiniteNumbers(costs);

      const violations: Violation[] = [
        {
          id: 'v-1',
          studentId: 's-1',
          roomId: 'r-1',
          date: '2026-12-10',
          type: 'Gây ồn',
          description: 'Sau 23h',
          severity: 'warning',
          fineAmount: 50000,
          resolved: false,
        },
        {
          id: 'v-2',
          studentId: 's-1',
          roomId: 'r-1',
          date: '2026-12-12',
          type: 'Về muộn',
          description: 'Quá giờ',
          severity: 'reminder',
          fineAmount: 0,
          resolved: true,
        },
      ];
      const vRows = buildViolationReportRows(violations, [sampleStudent], [sampleRoom], [sampleBuilding]);
      expect(vRows).toHaveLength(2);
      expect(vRows[0].repeatCount).toBe(2);

      const gates: GateCheckIn[] = [
        {
          id: 'g-1',
          studentId: 's-1',
          roomId: 'r-1',
          direction: 'in',
          timestamp: '2026-12-24 23:45',
          gateName: 'Cổng chính',
          onTime: false,
        },
      ];
      const passes: PassRequest[] = [
        {
          id: 'p-1',
          code: 'PR-1',
          studentId: 's-1',
          roomId: 'r-1',
          type: 'visitor',
          date: '2026-12-24',
          expectedTime: '18:00',
          visitorName: 'Bố sinh viên',
          visitorCccd: '001180000999',
          reason: 'Thăm con',
          status: 'approved',
          createdAt: '2026-12-24',
        },
      ];
      const sec = buildSecurityAuditRows(gates, passes, [sampleStudent], [sampleRoom], [sampleBuilding]);
      expect(sec).toHaveLength(2);
      expect(sec.some((r) => r.category === 'Ra vào bất thường' && r.isAnomaly)).toBe(true);
      expect(sec.some((r) => r.category === 'Khách đến thăm' && !r.isAnomaly)).toBe(true);
    });

    it('infers cohort and policy categories accurately', () => {
      expect(inferStudentCohort('TT601-K17')).toBe('Khóa K17');
      expect(inferStudentCohort('CNTT-01')).toBe('Khóa K16');
      for (const studentCode of ['601006', '601005', '601002']) {
        expect(inferStudentPolicy({ ...sampleStudent, studentCode, hometown: 'Lào Cai' })).toBe('Chưa xác minh');
      }
    });
  });
});
