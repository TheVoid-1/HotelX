-- HotelX PMS: ochiq (anon) kalitdan barcha jadval va funksiyalarni yopish
--
-- QO'LLASHDAN OLDIN SHART:
--   1) .env.local da SUPABASE_SERVICE_ROLE_KEY bor va server qayta ishga tushirilgan.
--   2) PMS brauzer klienti /api/pms/db proksisi orqali ishlaydi
--      (src/lib/supabase/client.ts) va brauzerda tekshirilgan.
--
-- Shundan keyin bazaga faqat server (service_role) murojaat qiladi:
--   - PMS sahifalari: /api/pms/db/* (xodim sessiyasi + rol ruxsati, src/lib/pmsDbPolicy.ts)
--   - Ommaviy sayt va mijoz kabineti: server route lari.
--
-- Qaytarish kerak bo'lsa (favqulodda): kerakli jadvalga
--   grant select, insert, update, delete on public.<jadval> to anon;
-- bilan ruxsatni qaytarish mumkin.

begin;

-- 1. Barcha "hamma uchun ochiq" RLS siyosatlarini olib tashlash
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and (roles @> array['anon']::name[] or roles @> array['public']::name[]
           or roles @> array['authenticated']::name[])
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- 2. RLS hamma jadvalda yoqilgan bo'lsin (service_role RLS ni chetlab o'tadi)
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- 3. anon va authenticated dan barcha huquqlarni olish
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- 4. Keyin yaratiladigan jadval/funksiyalar ham avtomatik ochilib qolmasin
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- 5. Server huquqlari saqlansin
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

commit;
