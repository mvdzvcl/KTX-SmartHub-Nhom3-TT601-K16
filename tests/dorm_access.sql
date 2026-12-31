-- Disposable PostgreSQL only. The test harness supplies auth.uid() from app.uid.
begin;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into public.admin_users(user_id,email) values ('00000000-0000-4000-8000-000000000002','admin@example.org');
insert into public.buildings(id,code,name,gender,floors) values ('b','A','A','Nam',1);
insert into public.rooms(id,code,building_id,floor,type,capacity,price_per_month,status)
values ('r','A-1','b',1,4,4,1,'available');
insert into public.students(id,student_code,full_name,gender,date_of_birth,class_name,faculty,cccd,phone,email,room_id,status,created_at,auth_user_id)
values ('s','1','One','Nam','','','','','','one@example.org','r','active','','00000000-0000-4000-8000-000000000001'),
('other','2','Two','Nam','','','','','','two@example.org','r','active','',null);
insert into public.invoices(id,invoice_code,room_id,month,due_date,status)
values ('i','I1','r','2026-12','2026-12-31','unpaid');
set local role anon;
do $$ begin
  if has_table_privilege('public.students','select') or has_table_privilege('public.invoices','select')
    or has_table_privilege('public.registrations','select') then raise exception 'anonymous read'; end if;
  if (public.dorm_catalogue()->'rooms'->0->>'occupied')::int is distinct from 2 then raise exception 'wrong count'; end if;
end $$;
insert into public.registrations(id,student_code,full_name,gender,class_name,faculty,cccd,phone,email,submitted_at,status,preferred_room_type)
values ('reg','3','Three','Nam','','','','0900000000','three@example.org','2026-12-31','pending',4);
set local role authenticated;
set local app.uid = '00000000-0000-4000-8000-000000000001';
do $$ begin
  if (select count(*) from public.students) <> 1 then raise exception 'wrong student scope'; end if;
  if (select count(*) from public.invoices) <> 1 then raise exception 'missing room invoice'; end if;
  update public.invoices set status='paid';
  if found then raise exception 'student marked invoice paid'; end if;
  update public.registrations set status='approved';
  if found then raise exception 'student approval'; end if;
end $$;
set local app.uid = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.students) <> 2 then raise exception 'wrong admin scope'; end if;
  update public.registrations set status='approved' where id='reg';
  if not found then raise exception 'admin cannot approve'; end if;
  update public.invoices set status='paid' where id='i';
  if not found then raise exception 'admin cannot confirm invoice'; end if;
end $$;
rollback;
