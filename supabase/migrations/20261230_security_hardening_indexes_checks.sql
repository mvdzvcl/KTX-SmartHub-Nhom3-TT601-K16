-- ============================================================================
-- KTX SmartHub — Non-destructive security hardening migration (2026-12-30)
-- Safe for existing live databases:
--   - Does NOT modify or delete any rows
--   - Does NOT alter RLS demo read/write policies (preserves Student demo mode)
--   - Adds missing FK/lookup indexes (idempotent IF NOT EXISTS)
--   - Hardens public.is_admin() search_path & explicit auth.uid() IS NOT NULL
--   - Adds missing CHECK & FK constraints as NOT VALID so legacy rows never fail
--     (run VALIDATE CONSTRAINT only after verifying zero orphan/invalid rows)
-- ============================================================================

-- 1. Harden public.is_admin() search_path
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

-- 1b. Optimize admin_users_select_self RLS policy (avoid auth_rls_initplan re-evaluation)
DROP POLICY IF EXISTS "admin_users_select_self" ON public.admin_users;
CREATE POLICY "admin_users_select_self"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

-- 2. Missing non-destructive indexes (foreign keys & common lookups)
CREATE INDEX IF NOT EXISTS idx_students_email_lower ON public.students(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_registrations_student_code ON public.registrations(student_code);
CREATE INDEX IF NOT EXISTS idx_registrations_preferred_building_id ON public.registrations(preferred_building_id);
CREATE INDEX IF NOT EXISTS idx_registrations_assigned_room_id ON public.registrations(assigned_room_id);
CREATE INDEX IF NOT EXISTS idx_invoices_student_id ON public.invoices(student_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_student_id ON public.maintenance_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_violations_room_id ON public.violations(room_id);
CREATE INDEX IF NOT EXISTS idx_gate_checkins_room_id ON public.gate_checkins(room_id);
CREATE INDEX IF NOT EXISTS idx_pass_requests_room_id ON public.pass_requests(room_id);
CREATE INDEX IF NOT EXISTS idx_laundry_booked_by ON public.laundry_machines(booked_by_student_id);
CREATE INDEX IF NOT EXISTS idx_facility_booked_by ON public.facility_bookings(booked_by_student_id);

-- 3. Non-destructive CHECK constraints (NOT VALID: enforces all new/updated rows)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_utility_readings_nonneg_meter') THEN
    ALTER TABLE public.utility_readings
      ADD CONSTRAINT chk_utility_readings_nonneg_meter
      CHECK (
        prev_electricity >= 0
        AND curr_electricity >= prev_electricity
        AND electricity_rate >= 0
        AND prev_water >= 0
        AND curr_water >= prev_water
        AND water_rate >= 0
        AND service_fee >= 0
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_invoices_nonneg_amounts') THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT chk_invoices_nonneg_amounts
      CHECK (
        room_fee >= 0
        AND electricity_usage >= 0
        AND electricity_fee >= 0
        AND water_usage >= 0
        AND water_fee >= 0
        AND service_fee >= 0
        AND total_amount >= 0
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_violations_nonneg_fine') THEN
    ALTER TABLE public.violations
      ADD CONSTRAINT chk_violations_nonneg_fine
      CHECK (fine_amount >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_revenue_history_bounds') THEN
    ALTER TABLE public.revenue_history
      ADD CONSTRAINT chk_revenue_history_bounds
      CHECK (revenue >= 0 AND unpaid >= 0 AND occupancy_rate >= 0 AND occupancy_rate <= 100) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_laundry_bounds') THEN
    ALTER TABLE public.laundry_machines
      ADD CONSTRAINT chk_laundry_bounds
      CHECK (capacity_kg > 0 AND remaining_min >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_facility_nonneg_slots') THEN
    ALTER TABLE public.facility_bookings
      ADD CONSTRAINT chk_facility_nonneg_slots
      CHECK (slots_left >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_market_nonneg_values') THEN
    ALTER TABLE public.market_posts
      ADD CONSTRAINT chk_market_nonneg_values
      CHECK (price >= 0 AND likes >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_room_iot_bounds') THEN
    ALTER TABLE public.room_iot_states
      ADD CONSTRAINT chk_room_iot_bounds
      CHECK (ac_temp BETWEEN 16 AND 32 AND pomodoro_sessions >= 0) NOT VALID;
  END IF;
END $$;

-- 4. Missing Foreign Keys (added NOT VALID; validate after auditing live rows for orphans)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_contracts_student') THEN
    ALTER TABLE public.contracts
      ADD CONSTRAINT fk_contracts_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_contracts_room') THEN
    ALTER TABLE public.contracts
      ADD CONSTRAINT fk_contracts_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_invoices_room') THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT fk_invoices_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_invoices_student') THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT fk_invoices_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE SET NULL NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_maintenance_room') THEN
    ALTER TABLE public.maintenance_requests
      ADD CONSTRAINT fk_maintenance_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_maintenance_student') THEN
    ALTER TABLE public.maintenance_requests
      ADD CONSTRAINT fk_maintenance_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_violations_student') THEN
    ALTER TABLE public.violations
      ADD CONSTRAINT fk_violations_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_violations_room') THEN
    ALTER TABLE public.violations
      ADD CONSTRAINT fk_violations_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gate_checkins_student') THEN
    ALTER TABLE public.gate_checkins
      ADD CONSTRAINT fk_gate_checkins_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gate_checkins_room') THEN
    ALTER TABLE public.gate_checkins
      ADD CONSTRAINT fk_gate_checkins_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_pass_requests_student') THEN
    ALTER TABLE public.pass_requests
      ADD CONSTRAINT fk_pass_requests_student
      FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_pass_requests_room') THEN
    ALTER TABLE public.pass_requests
      ADD CONSTRAINT fk_pass_requests_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_laundry_booked_by_student') THEN
    ALTER TABLE public.laundry_machines
      ADD CONSTRAINT fk_laundry_booked_by_student
      FOREIGN KEY (booked_by_student_id) REFERENCES public.students(id) ON DELETE SET NULL NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_facility_booked_by_student') THEN
    ALTER TABLE public.facility_bookings
      ADD CONSTRAINT fk_facility_booked_by_student
      FOREIGN KEY (booked_by_student_id) REFERENCES public.students(id) ON DELETE SET NULL NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_room_notes_room') THEN
    ALTER TABLE public.room_notes
      ADD CONSTRAINT fk_room_notes_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_room_iot_states_room') THEN
    ALTER TABLE public.room_iot_states
      ADD CONSTRAINT fk_room_iot_states_room
      FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE NOT VALID;
  END IF;
END $$;

-- After verifying zero orphan or invalid rows in production, run VALIDATE CONSTRAINT individually:
-- ALTER TABLE public.utility_readings VALIDATE CONSTRAINT chk_utility_readings_nonneg_meter;
-- ALTER TABLE public.invoices VALIDATE CONSTRAINT chk_invoices_nonneg_amounts;
-- ALTER TABLE public.violations VALIDATE CONSTRAINT chk_violations_nonneg_fine;
-- ALTER TABLE public.revenue_history VALIDATE CONSTRAINT chk_revenue_history_bounds;
-- ALTER TABLE public.laundry_machines VALIDATE CONSTRAINT chk_laundry_bounds;
-- ALTER TABLE public.facility_bookings VALIDATE CONSTRAINT chk_facility_nonneg_slots;
-- ALTER TABLE public.market_posts VALIDATE CONSTRAINT chk_market_nonneg_values;
-- ALTER TABLE public.room_iot_states VALIDATE CONSTRAINT chk_room_iot_bounds;
-- ALTER TABLE public.contracts VALIDATE CONSTRAINT fk_contracts_student;
-- (and remaining fk_* constraints)
