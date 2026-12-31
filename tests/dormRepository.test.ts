import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  fetchAllFromSupabase,
  fetchCatalogue,
  seedSupabaseDatabase,
  SUPABASE_TABLES,
  syncBundleDiffToSupabase,
} from '../src/services/dormRepository';
import type { MockDataBundle } from '../src/types';

interface RecordedOp {
  op: 'select' | 'upsert' | 'delete';
  table: string;
  rows?: Array<Record<string, unknown>>;
  onConflict?: string;
  keyColumn?: string;
  ids?: string[];
}

function createMockSupabase(options?: {
  seedTables?: Record<string, Array<Record<string, unknown>>>;
  failTable?: string;
  failOp?: 'select' | 'upsert' | 'delete';
  failMessage?: string;
}) {
  const ops: RecordedOp[] = [];
  const store: Record<string, Array<Record<string, unknown>>> = {
    ...(options?.seedTables ?? {}),
  };

  const client = {
    from(table: string) {
      return {
        select() {
          return {
            order() { return this; },
            async range(from: number, to: number) {
              ops.push({ op: 'select', table });
              if (options?.failOp === 'select' && options?.failTable === table) {
                return { data: null, error: { message: options.failMessage ?? 'select failed' } };
              }
              return { data: (store[table] ?? []).slice(from, to + 1), error: null };
            },
          };
        },
        async upsert(rows: Array<Record<string, unknown>>, cfg?: { onConflict?: string }) {
          ops.push({ op: 'upsert', table, rows, onConflict: cfg?.onConflict });
          if (options?.failOp === 'upsert' && options?.failTable === table) {
            return { error: { message: options.failMessage ?? 'upsert failed' } };
          }
          store[table] = rows;
          return { error: null };
        },
        delete() {
          return {
            async in(keyColumn: string, ids: string[]) {
              ops.push({ op: 'delete', table, keyColumn, ids });
              if (options?.failOp === 'delete' && options?.failTable === table) {
                return { error: { message: options.failMessage ?? 'delete failed' } };
              }
              return { error: null };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;

  return { client, ops, store };
}

function makeSampleBundle(): MockDataBundle {
  return {
    buildings: [
      {
        id: 'b-1',
        code: 'B1',
        name: 'Tòa B1',
        gender: 'Nam',
        floors: 4,
        description: 'Khu CLC',
        managerName: 'QL B1',
      },
    ],
    rooms: [
      {
        id: 'r-1',
        buildingId: 'b-1',
        code: 'B1-101',
        floor: 1,
        type: 4,
        capacity: 4,
        pricePerMonth: 1200000,
        status: 'available',
        amenities: ['Điều hòa'],
      },
    ],
    students: [
      {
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
      },
    ],
    registrations: [
      {
        id: 'reg-1',
        studentCode: 'TT601002',
        fullName: 'Lê Minh',
        gender: 'Nam',
        className: 'TT601-K16',
        faculty: 'CNTT',
        cccd: '001206000002',
        phone: '0912345679',
        email: 'minh@example.edu.vn',
        hometown: 'Hải Phòng',
        preferredBuildingId: 'b-1',
        preferredRoomType: 4,
        submittedAt: '2026-12-01',
        status: 'pending',
      },
    ],
    contracts: [
      {
        id: 'c-1',
        contractCode: 'HDK-001',
        studentId: 's-1',
        roomId: 'r-1',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
        monthlyRent: 1200000,
        deposit: 1200000,
        status: 'active',
        createdAt: '2026-09-01',
      },
    ],
    utilityReadings: [
      {
        id: 'u-1',
        roomId: 'r-1',
        month: '2026-12',
        prevElectricity: 100,
        currElectricity: 150,
        electricityRate: 3000,
        prevWater: 10,
        currWater: 15,
        waterRate: 12000,
        serviceFee: 100000,
        recordedAt: '2026-12-25',
        billed: true,
      },
    ],
    invoices: [
      {
        id: 'inv-1',
        invoiceCode: 'HD-001',
        roomId: 'r-1',
        studentId: 's-1',
        month: '2026-12',
        roomFee: 1200000,
        electricityUsage: 50,
        electricityFee: 150000,
        waterUsage: 5,
        waterFee: 60000,
        serviceFee: 100000,
        totalAmount: 1510000,
        dueDate: '2027-01-10',
        status: 'unpaid',
      },
    ],
    maintenanceRequests: [
      {
        id: 'm-1',
        code: 'BT-001',
        roomId: 'r-1',
        studentId: 's-1',
        category: 'Điện',
        title: 'Đèn nhấp nháy',
        description: 'Cần thay bóng',
        priority: 'medium',
        status: 'pending',
        createdAt: '2026-12-20',
        updatedAt: '2026-12-20',
      },
    ],
    violations: [],
    announcements: [],
    notifications: [],
    revenueHistory: [
      { month: '12/2026', revenue: 1510000, unpaid: 0, occupancyRate: 25 },
    ],
    gateCheckIns: [],
    passRequests: [],
    laundryMachines: [],
    facilityBookings: [],
    marketPosts: [],
    roomNotes: [],
    roomIotStates: [
      {
        roomId: 'r-1',
        acOn: false,
        acTemp: 26,
        deskLampOn: true,
        heaterOn: false,
        choreDoneToday: true,
        pomodoroSessions: 3,
        updatedAt: '2026-12-25T10:00:00Z',
      },
    ],
  };
}

describe('dormRepository (mocked Supabase client)', () => {
  it('reads more than 1000 rows across ranges', async () => {
    const buildings = Array.from({ length: 1011 }, (_, n) => ({ id: String(n), code: String(n) }));
    const { client } = createMockSupabase({ seedTables: { buildings } });
    const { bundle } = await fetchAllFromSupabase(client);
    expect(bundle.buildings.map(b => b.id)).toEqual(buildings.map(b => b.id));
  });

  it('retries failed catalogue requests and shares concurrent reads', async () => {
    let calls = 0;
    const client = { rpc: async () => ++calls === 1 ? { error: {} } :
      { data: { rooms: [], buildings: [] } } } as unknown as SupabaseClient;
    await expect(fetchCatalogue(client)).rejects.toThrow();
    await Promise.all([fetchCatalogue(client), fetchCatalogue(client)]);
    expect(calls).toBe(2);
  });
  it('registers all 19 expected tables', () => {
    expect(SUPABASE_TABLES).toHaveLength(19);
    expect(SUPABASE_TABLES).toContain('buildings');
    expect(SUPABASE_TABLES).toContain('room_iot_states');
  });

  it('detects empty database and returns empty arrays', async () => {
    const { client } = createMockSupabase();
    const res = await fetchAllFromSupabase(client);
    expect(res.isEmpty).toBe(true);
    expect(res.bundle.buildings).toEqual([]);
    expect(res.bundle.rooms).toEqual([]);
    expect(res.bundle.students).toEqual([]);
  });

  it('round-trips TS -> DB -> TS mapping via seed and fetchAll', async () => {
    const bundle = makeSampleBundle();
    const { client, ops } = createMockSupabase();

    await seedSupabaseDatabase(client, bundle);

    const upsertTables = ops.filter((o) => o.op === 'upsert').map((o) => o.table);
    expect(upsertTables.indexOf('buildings')).toBeLessThan(upsertTables.indexOf('rooms'));
    expect(upsertTables.indexOf('rooms')).toBeLessThan(upsertTables.indexOf('students'));
    expect(upsertTables.indexOf('students')).toBeLessThan(upsertTables.indexOf('contracts'));

    const loaded = await fetchAllFromSupabase(client);
    expect(loaded.isEmpty).toBe(false);
    expect(loaded.bundle.buildings).toEqual(bundle.buildings);
    expect(loaded.bundle.rooms).toEqual(bundle.rooms);
    expect(loaded.bundle.students).toEqual(bundle.students);
    expect(loaded.bundle.contracts).toEqual(bundle.contracts);
    expect(loaded.bundle.utilityReadings).toEqual(bundle.utilityReadings);
    expect(loaded.bundle.invoices).toEqual(bundle.invoices);
    expect(loaded.bundle.revenueHistory).toEqual(bundle.revenueHistory);
    expect(loaded.bundle.roomIotStates).toEqual(bundle.roomIotStates);
  });

  it('fails fast when a core table select returns an error', async () => {
    const { client } = createMockSupabase({
      failOp: 'select',
      failTable: 'invoices',
      failMessage: 'permission denied',
    });

    await expect(fetchAllFromSupabase(client)).rejects.toThrow();
  });

  it('gracefully falls back to [] when optional student-life tables fail select', async () => {
    const { client } = createMockSupabase({
      failOp: 'select',
      failTable: 'market_posts',
      failMessage: 'missing table',
    });

    const loaded = await fetchAllFromSupabase(client);
    expect(loaded.bundle.marketPosts).toEqual([]);
  });

  it('performs zero DB operations when prev and next bundles are identical', async () => {
    const bundle = makeSampleBundle();
    const { client, ops } = createMockSupabase();

    const result = await syncBundleDiffToSupabase(client, bundle, structuredClone(bundle));
    expect(result.ok).toBe(true);
    expect(result.syncedOperations).toBe(0);
    expect(ops).toHaveLength(0);
  });

  it('only upserts changed rows and deletes removed rows in reverse FK order', async () => {
    const prev = makeSampleBundle();
    const next = structuredClone(prev);
    next.invoices[0].status = 'paid';
    next.invoices[0].paidAt = '2026-12-26';
    next.contracts = [];
    next.students = [];
    next.rooms = [];
    next.buildings = [];

    const { client, ops } = createMockSupabase();
    const result = await syncBundleDiffToSupabase(client, prev, next);

    expect(result.ok).toBe(true);
    const upserts = ops.filter((o) => o.op === 'upsert');
    expect(upserts).toHaveLength(1);
    expect(upserts[0].table).toBe('invoices');
    expect(upserts[0].rows?.[0].status).toBe('paid');

    const deletes = ops.filter((o) => o.op === 'delete').map((o) => o.table);
    expect(deletes.indexOf('contracts')).toBeLessThan(deletes.indexOf('students'));
    expect(deletes.indexOf('students')).toBeLessThan(deletes.indexOf('rooms'));
    expect(deletes.indexOf('rooms')).toBeLessThan(deletes.indexOf('buildings'));
  });

  it('uses month as conflict/delete key for revenue_history and room_id for room_iot_states', async () => {
    const prev = makeSampleBundle();
    const next = structuredClone(prev);
    next.revenueHistory = [];
    next.roomIotStates = [];

    const { client, ops } = createMockSupabase();
    const result = await syncBundleDiffToSupabase(client, prev, next);

    expect(result.ok).toBe(true);
    const revDel = ops.find((o) => o.op === 'delete' && o.table === 'revenue_history');
    const iotDel = ops.find((o) => o.op === 'delete' && o.table === 'room_iot_states');
    expect(revDel?.keyColumn).toBe('month');
    expect(revDel?.ids).toEqual(['12/2026']);
    expect(iotDel?.keyColumn).toBe('room_id');
    expect(iotDel?.ids).toEqual(['r-1']);
  });

  it('returns ok: false on upsert failure without crashing', async () => {
    const prev = makeSampleBundle();
    const next = structuredClone(prev);
    next.invoices[0].totalAmount = 2000000;

    const { client } = createMockSupabase({
      failOp: 'upsert',
      failTable: 'invoices',
      failMessage: 'RLS denied',
    });

    const result = await syncBundleDiffToSupabase(client, prev, next);
    expect(result.ok).toBe(false);
    expect(result.syncedOperations).toBe(0);
    expect(result.error).toBeTruthy();
  });

  it('sanitizes NaN/negative numeric values from DB and redacts 12-digit CCCD & Bearer tokens in errors', async () => {
    const { client } = createMockSupabase({
      seedTables: {
        invoices: [
          {
            id: 'inv-bad',
            invoice_code: 'HD-BAD',
            room_id: 'r-1',
            month: '2026-12',
            room_fee: 'not-a-num',
            electricity_usage: -10,
            electricity_fee: Number.NaN,
            water_usage: -5,
            water_fee: -2000,
            service_fee: -100,
            total_amount: -999,
            due_date: '2027-01-10',
            status: 'unpaid',
          },
        ],
      },
    });
    const loaded = await fetchAllFromSupabase(client);
    const inv = loaded.bundle.invoices[0];
    expect(inv.roomFee).toBe(0);
    expect(inv.electricityUsage).toBe(0);
    expect(inv.electricityFee).toBe(0);
    expect(inv.waterUsage).toBe(0);
    expect(inv.waterFee).toBe(0);
    expect(inv.serviceFee).toBe(0);
    expect(inv.totalAmount).toBe(0);

    const errMock = createMockSupabase({
      failOp: 'upsert',
      failTable: 'invoices',
      failMessage: 'Duplicate 001206000999 with Bearer secret.tok',
    });
    const prev = makeSampleBundle();
    const next = structuredClone(prev);
    next.invoices[0].totalAmount = 2222222;
    const syncRes = await syncBundleDiffToSupabase(errMock.client, prev, next);
    expect(syncRes.ok).toBe(false);
    expect(syncRes.error).not.toContain('001206000999');
    expect(syncRes.error).not.toContain('secret.tok');
  });
});
