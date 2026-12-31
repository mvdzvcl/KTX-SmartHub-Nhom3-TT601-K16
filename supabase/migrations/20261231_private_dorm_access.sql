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
