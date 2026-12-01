-- HotelX PMS: RLS hardening (anon kalitdan sezgir jadvallarni yopish)
--
-- QO'LLASHDAN OLDIN SHART:
--   1) .env.local ga SUPABASE_SERVICE_ROLE_KEY qo'shilgan (NEXT_PUBLIC_ prefiksisiz!)
--   2) Server qayta ishga tushirilgan va /login, /kabinet/kirish ishlashi tekshirilgan
-- Aks holda server (anon fallback) sessiyalarni o'qiy olmaydi va hech kim tizimga kira olmaydi.
--
-- Bu migratsiya faqat SERVER orqali ishlatiladigan jadvallarni yopadi. Brauzer hali
-- to'g'ridan-to'g'ri yozadigan operatsion jadvallar (bookings, payments, rooms, ...)
-- keyingi bosqichda /api/pms/* ga ko'chirilgach yopiladi.

begin;

-- 1. Sessiya va akkaunt jadvallari: faqat service_role
do $$
declare t text;
begin
  foreach t in array array[
    'staff_sessions','customer_sessions','customer_accounts','password_reset_requests',
    'staff_attendance','staff_leave_requests','payroll_payouts','payroll_adjustments'
  ] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

drop policy if exists allow_all_staff_sessions on public.staff_sessions;
drop policy if exists allow_all_customer_sessions on public.customer_sessions;
drop policy if exists allow_all_customer_accounts on public.customer_accounts;
drop policy if exists allow_all_password_reset_requests on public.password_reset_requests;
drop policy if exists allow_all_staff_attendance on public.staff_attendance;
drop policy if exists allow_all_staff_leave_requests on public.staff_leave_requests;
drop policy if exists allow_all_payroll_payouts on public.payroll_payouts;
drop policy if exists pms_payroll_adjustments_all on public.payroll_adjustments;

-- 2. staff: parol xeshi va maosh anon uchun ko'rinmaydi, yozish faqat server orqali
revoke all on public.staff from anon, authenticated;
grant select (id, login, full_name, role, is_active, must_change_password, created_at, work_days, shift_label)
  on public.staff to anon, authenticated;

-- 3. Parol va maosh RPC lari faqat server (service_role) uchun
revoke execute on function public.set_staff_password(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.set_customer_password(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.verify_staff_password(text, text) from public, anon, authenticated;
revoke execute on function public.verify_customer_password(text, text) from public, anon, authenticated;
revoke execute on function public.register_customer_account(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.record_payroll_payout(uuid, text, text, bigint, text, uuid, text, uuid) from public, anon, authenticated;

commit;
