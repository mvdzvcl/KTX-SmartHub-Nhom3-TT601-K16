-- ============================================================================
-- KTX SmartHub — Hệ thống Quản lý Ký túc xá (Đề tài số 3 - Lớp TT601-K16 - Nhóm 3)
-- Cơ sở dữ liệu: Supabase (PostgreSQL)
-- Hướng dẫn: Sao chép toàn bộ nội dung file này vào Supabase -> SQL Editor -> Run
-- ============================================================================

-- 1. Bảng Tòa nhà (buildings)
CREATE TABLE IF NOT EXISTS public.buildings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Nam', 'Nữ', 'Hỗn hợp')),
  floors INTEGER NOT NULL CHECK (floors > 0),
  description TEXT NOT NULL DEFAULT '',
  manager_name TEXT NOT NULL DEFAULT ''
);

-- 2. Bảng Phòng ở (rooms)
CREATE TABLE IF NOT EXISTS public.rooms (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  floor INTEGER NOT NULL CHECK (floor > 0),
  type INTEGER NOT NULL CHECK (type IN (4, 6, 8, 10)),
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  price_per_month BIGINT NOT NULL CHECK (price_per_month >= 0),
  status TEXT NOT NULL CHECK (status IN ('available', 'almost_full', 'full', 'maintenance')),
  amenities TEXT[] NOT NULL DEFAULT '{}',
  note TEXT
);
CREATE INDEX IF NOT EXISTS idx_rooms_building_id ON public.rooms(building_id);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON public.rooms(status);

-- 3. Bảng Sinh viên (students)
CREATE TABLE IF NOT EXISTS public.students (
  id TEXT PRIMARY KEY,
  student_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Nam', 'Nữ')),
  date_of_birth TEXT NOT NULL,
  class_name TEXT NOT NULL,
  faculty TEXT NOT NULL,
  cccd TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  hometown TEXT NOT NULL DEFAULT '',
  room_id TEXT REFERENCES public.rooms(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'pending', 'checked_out', 'suspended')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_students_room_id ON public.students(room_id);
CREATE INDEX IF NOT EXISTS idx_students_status ON public.students(status);
CREATE INDEX IF NOT EXISTS idx_students_email_lower ON public.students(LOWER(email));

-- 4. Bảng Đơn đăng ký nội trú (registrations)
CREATE TABLE IF NOT EXISTS public.registrations (
  id TEXT PRIMARY KEY,
  student_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Nam', 'Nữ')),
  class_name TEXT NOT NULL,
  faculty TEXT NOT NULL,
  cccd TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  hometown TEXT NOT NULL DEFAULT '',
  preferred_building_id TEXT REFERENCES public.buildings(id) ON DELETE SET NULL,
  preferred_room_type INTEGER NOT NULL CHECK (preferred_room_type IN (4, 6, 8, 10)),
  submitted_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  note TEXT,
  reject_reason TEXT,
  assigned_room_id TEXT REFERENCES public.rooms(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON public.registrations(status);
CREATE INDEX IF NOT EXISTS idx_registrations_student_code ON public.registrations(student_code);
CREATE INDEX IF NOT EXISTS idx_registrations_preferred_building_id ON public.registrations(preferred_building_id);
CREATE INDEX IF NOT EXISTS idx_registrations_assigned_room_id ON public.registrations(assigned_room_id);

-- 5. Bảng Hợp đồng nội trú (contracts)
CREATE TABLE IF NOT EXISTS public.contracts (
  id TEXT PRIMARY KEY,
  contract_code TEXT NOT NULL UNIQUE,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  monthly_rent BIGINT NOT NULL CHECK (monthly_rent >= 0),
  deposit BIGINT NOT NULL CHECK (deposit >= 0),
  status TEXT NOT NULL CHECK (status IN ('active', 'expiring_soon', 'terminated')),
  created_at TEXT NOT NULL,
  termination_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_contracts_student_id ON public.contracts(student_id);
CREATE INDEX IF NOT EXISTS idx_contracts_room_id ON public.contracts(room_id);

-- 6. Bảng Chỉ số Điện nước hàng tháng (utility_readings)
CREATE TABLE IF NOT EXISTS public.utility_readings (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  prev_electricity NUMERIC NOT NULL DEFAULT 0 CHECK (prev_electricity >= 0),
  curr_electricity NUMERIC NOT NULL DEFAULT 0 CHECK (curr_electricity >= prev_electricity),
  electricity_rate BIGINT NOT NULL DEFAULT 3500 CHECK (electricity_rate >= 0),
  prev_water NUMERIC NOT NULL DEFAULT 0 CHECK (prev_water >= 0),
  curr_water NUMERIC NOT NULL DEFAULT 0 CHECK (curr_water >= prev_water),
  water_rate BIGINT NOT NULL DEFAULT 15000 CHECK (water_rate >= 0),
  service_fee BIGINT NOT NULL DEFAULT 0 CHECK (service_fee >= 0),
  recorded_at TEXT NOT NULL,
  billed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_utility_readings_room_month ON public.utility_readings(room_id, month);

-- 7. Bảng Hóa đơn & Công nợ (invoices)
CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT PRIMARY KEY,
  invoice_code TEXT NOT NULL UNIQUE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES public.students(id) ON DELETE SET NULL,
  month TEXT NOT NULL,
  room_fee BIGINT NOT NULL DEFAULT 0 CHECK (room_fee >= 0),
  electricity_usage NUMERIC NOT NULL DEFAULT 0 CHECK (electricity_usage >= 0),
  electricity_fee BIGINT NOT NULL DEFAULT 0 CHECK (electricity_fee >= 0),
  water_usage NUMERIC NOT NULL DEFAULT 0 CHECK (water_usage >= 0),
  water_fee BIGINT NOT NULL DEFAULT 0 CHECK (water_fee >= 0),
  service_fee BIGINT NOT NULL DEFAULT 0 CHECK (service_fee >= 0),
  total_amount BIGINT NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  due_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('paid', 'unpaid', 'overdue')),
  paid_at TEXT,
  payment_method TEXT CHECK (payment_method IS NULL OR payment_method IN ('Chuyển khoản QR', 'Tiền mặt'))
);
CREATE INDEX IF NOT EXISTS idx_invoices_room_month ON public.invoices(room_id, month);
CREATE INDEX IF NOT EXISTS idx_invoices_student_id ON public.invoices(student_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);

-- 8. Bảng Yêu cầu sửa chữa cơ sở vật chất (maintenance_requests)
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'resolved')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  assignee TEXT,
  resolution_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON public.maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_room_id ON public.maintenance_requests(room_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_student_id ON public.maintenance_requests(student_id);

-- 9. Bảng Vi phạm nội quy (violations)
CREATE TABLE IF NOT EXISTS public.violations (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL CHECK (severity IN ('reminder', 'warning', 'disciplinary')),
  fine_amount BIGINT NOT NULL DEFAULT 0 CHECK (fine_amount >= 0),
  resolved BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_violations_student_id ON public.violations(student_id);
CREATE INDEX IF NOT EXISTS idx_violations_room_id ON public.violations(room_id);

-- 10. Bảng Thông báo chung KTX (announcements)
CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  author TEXT NOT NULL,
  created_at TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE
);

-- 11. Bảng Thông báo hệ thống (notifications)
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('info', 'success', 'warning', 'error')),
  created_at TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  target_page TEXT
);

-- 12. Bảng Lịch sử Doanh thu & Tỷ lệ lấp đầy (revenue_history)
CREATE TABLE IF NOT EXISTS public.revenue_history (
  month TEXT PRIMARY KEY,
  revenue BIGINT NOT NULL DEFAULT 0 CHECK (revenue >= 0),
  unpaid BIGINT NOT NULL DEFAULT 0 CHECK (unpaid >= 0),
  occupancy_rate NUMERIC NOT NULL DEFAULT 0 CHECK (occupancy_rate >= 0 AND occupancy_rate <= 100),
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 13. Bảng Điểm danh / Ra vào Cổng KTX Thông minh (gate_checkins)
CREATE TABLE IF NOT EXISTS public.gate_checkins (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  timestamp TEXT NOT NULL,
  gate_name TEXT NOT NULL DEFAULT 'Cổng chính Tòa A1',
  on_time BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_gate_checkins_student_id ON public.gate_checkins(student_id);
CREATE INDEX IF NOT EXISTS idx_gate_checkins_room_id ON public.gate_checkins(room_id);

-- 14. Bảng Phiếu Xin về muộn & Đăng ký Khách thăm (pass_requests)
CREATE TABLE IF NOT EXISTS public.pass_requests (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('late_curfew', 'visitor')),
  date TEXT NOT NULL,
  expected_time TEXT NOT NULL,
  visitor_name TEXT,
  visitor_cccd TEXT,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL,
  review_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_pass_requests_student_id ON public.pass_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_pass_requests_room_id ON public.pass_requests(room_id);
CREATE INDEX IF NOT EXISTS idx_pass_requests_status ON public.pass_requests(status);

-- 15. Máy giặt / sấy IoT
CREATE TABLE IF NOT EXISTS public.laundry_machines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  zone TEXT NOT NULL,
  capacity_kg INTEGER NOT NULL DEFAULT 9 CHECK (capacity_kg > 0),
  status TEXT NOT NULL CHECK (status IN ('free', 'running', 'booked_by_me')),
  remaining_min INTEGER NOT NULL DEFAULT 0 CHECK (remaining_min >= 0),
  mode TEXT,
  booked_by_student_id TEXT REFERENCES public.students(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_laundry_booked_by ON public.laundry_machines(booked_by_student_id);

-- 16. Đặt phòng tự học & sân thể thao
CREATE TABLE IF NOT EXISTS public.facility_bookings (
  id TEXT PRIMARY KEY,
  facility TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Thể thao', 'Tự học')),
  time TEXT NOT NULL,
  location TEXT NOT NULL,
  slots_left INTEGER NOT NULL DEFAULT 4 CHECK (slots_left >= 0),
  booked BOOLEAN NOT NULL DEFAULT FALSE,
  booked_by_student_id TEXT REFERENCES public.students(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_facility_booked_by ON public.facility_bookings(booked_by_student_id);

-- 17. Chợ chia sẻ đồ nội trú sinh viên
CREATE TABLE IF NOT EXISTS public.market_posts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  price BIGINT NOT NULL DEFAULT 0 CHECK (price >= 0),
  category TEXT NOT NULL CHECK (category IN ('Học tập', 'Đồ phòng', 'Điện tử', 'Tặng miễn phí')),
  room_code TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  condition TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  liked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);

-- 18. Bảng nhắn ghim theo phòng
CREATE TABLE IF NOT EXISTS public.room_notes (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  time TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_room_notes_room_id ON public.room_notes(room_id);

-- 19. Trạng thái IoT phòng, Pomodoro & Trực nhật
CREATE TABLE IF NOT EXISTS public.room_iot_states (
  room_id TEXT PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  ac_on BOOLEAN NOT NULL DEFAULT TRUE,
  ac_temp INTEGER NOT NULL DEFAULT 26 CHECK (ac_temp BETWEEN 16 AND 32),
  desk_lamp_on BOOLEAN NOT NULL DEFAULT TRUE,
  heater_on BOOLEAN NOT NULL DEFAULT FALSE,
  chore_done_today BOOLEAN NOT NULL DEFAULT FALSE,
  pomodoro_sessions INTEGER NOT NULL DEFAULT 2 CHECK (pomodoro_sessions >= 0),
  updated_at TEXT NOT NULL
);

-- ============================================================================
-- Xác thực Quản trị viên (Admin Auth) & Bảo mật Row Level Security (RLS)
-- 1. Tạo tài khoản Admin trong Supabase -> Authentication -> Users -> Add user
-- 2. Chạy lệnh SQL (thay UUID và email của bạn):
--    INSERT INTO public.admin_users (user_id, email, full_name)
--    VALUES ('<USER_UID>', '<email_admin_cua_ban>', 'Ban Quản lý KTX');
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Ban Quản lý KTX',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_users_select_self" ON public.admin_users;
CREATE POLICY "admin_users_select_self"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

REVOKE ALL ON TABLE public.admin_users FROM anon, authenticated;
GRANT SELECT ON TABLE public.admin_users TO authenticated;
GRANT ALL ON TABLE public.admin_users TO service_role;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- Apply once to an existing SmartHub project before deploying the matching client.
-- Link each verified student to auth.users.id via students.auth_user_id.
begin;

alter table public.contracts add column if not exists transfers jsonb not null default '[]'::jsonb;
alter table public.students add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
create unique index if not exists students_auth_user_unique on public.students(auth_user_id);
alter table public.registrations add column if not exists applicant_id uuid default auth.uid() references auth.users(id) on delete set null;

do $$
declare
  t text;
  prefix text;
begin
  foreach t in array array['buildings','rooms','students','registrations','contracts',
    'utility_readings','invoices','maintenance_requests','violations','announcements',
    'notifications','revenue_history','gate_checkins','pass_requests','laundry_machines',
    'facility_bookings','market_posts','room_notes','room_iot_states']
  loop
    execute format('alter table public.%I enable row level security', t);
    foreach prefix in array array['allow_demo_all_', 'public_read_', 'student_demo_insert_',
      'student_demo_update_', 'admin_insert_', 'admin_update_', 'admin_delete_', 'manage_', 'read_', 'submit_', 'change_']
    loop
      execute format('drop policy if exists %I on public.%I', prefix || t, t);
    end loop;
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select,insert,update,delete on public.%I to authenticated,service_role', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', 'manage_' || t,t);
  end loop;
end $$;

-- The public catalogue exposes no student rows, manager names or internal notes.
create or replace function public.dorm_catalogue()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'buildings', coalesce((select jsonb_agg(b order by b.code) from
      (select id,code,name,gender,floors from public.buildings) b), '[]'::jsonb),
    'rooms', coalesce((select jsonb_agg(r order by r.code) from
      (select id,building_id,code,floor,type,capacity,price_per_month,status,amenities,
        (select count(*) from public.students s where s.room_id = rooms.id and s.status <> 'checked_out') as occupied
       from public.rooms) r), '[]'::jsonb)
  )
$$;
revoke all on function public.dorm_catalogue() from public;
grant execute on function public.dorm_catalogue() to anon, authenticated;

create policy read_students on public.students for select to authenticated using (auth_user_id = (select auth.uid()));
grant insert on public.registrations to anon;
create policy submit_registrations on public.registrations for insert to anon, authenticated with check (
  status = 'pending' and assigned_room_id is null and reject_reason is null
  and applicant_id is not distinct from (select auth.uid())
  and length(trim(student_code)) between 1 and 50 and length(trim(full_name)) between 1 and 150
  and length(trim(phone)) between 9 and 18 and length(email) between 3 and 254
);
create policy read_registrations on public.registrations for select to authenticated using (applicant_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['buildings','rooms','announcements','facility_bookings','laundry_machines','market_posts']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (exists(select 1 from public.students where auth_user_id = (select auth.uid())))','read_' || t,t);
  end loop;
  foreach t in array array['contracts','maintenance_requests','pass_requests','gate_checkins','violations']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (student_id in (select id from public.students where auth_user_id = (select auth.uid())))','read_' || t,t);
  end loop;
  foreach t in array array['invoices','utility_readings','room_notes','room_iot_states']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (room_id in (select room_id from public.students where auth_user_id = (select auth.uid())))','read_' || t,t);
  end loop;
  foreach t in array array['pass_requests','maintenance_requests']
  loop
    execute format('create policy %I on public.%I for insert to authenticated with check (status = ''pending'' and (student_id,room_id) in (select id,room_id from public.students where auth_user_id = (select auth.uid())))','submit_' || t,t);
  end loop;
  foreach t in array array['room_notes','room_iot_states']
  loop
    execute format('create policy %I on public.%I for insert to authenticated with check (room_id in (select room_id from public.students where auth_user_id = (select auth.uid())))','submit_' || t,t);
  end loop;
  foreach t in array array['laundry_machines','facility_bookings']
  loop
    execute format('create policy %I on public.%I for update to authenticated using (exists(select 1 from public.students s where s.auth_user_id = (select auth.uid()) and (booked_by_student_id is null or booked_by_student_id = s.id))) with check (exists(select 1 from public.students s where s.auth_user_id = (select auth.uid()) and (booked_by_student_id is null or booked_by_student_id = s.id)))','change_' || t,t);
  end loop;
end $$;

create policy change_room_iot_states on public.room_iot_states for update to authenticated
using (room_id in (select room_id from public.students where auth_user_id = (select auth.uid())))
with check (room_id in (select room_id from public.students where auth_user_id = (select auth.uid())));
create policy submit_market_posts on public.market_posts for insert to authenticated
with check (exists(select 1 from public.students s join public.rooms r on r.id = s.room_id
  where s.auth_user_id = (select auth.uid()) and s.full_name = seller_name and r.code = room_code));

commit;
