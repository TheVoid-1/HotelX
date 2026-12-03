-- Xodimlar paneli (PMS) tizim sozlamalari: brend va mehmonxona ma'lumotlari.
-- Bitta qator (id = 1). Faqat server (service role) o'qiydi va yozadi.
create table if not exists public.system_settings (
  id smallint primary key default 1 check (id = 1),
  hotel_name text not null default 'HotelX',
  monogram text not null default 'H',
  tagline text not null default 'Boshqaruv tizimi',
  login_caption text not null default 'Xodimlar portali',
  logo_url text,
  favicon_url text,
  login_bg_url text,
  legal_name text,
  address text,
  phone text,
  email text,
  inn text,
  updated_at timestamptz not null default now(),
  updated_by text
);

insert into public.system_settings (id) values (1) on conflict (id) do nothing;

alter table public.system_settings enable row level security;
revoke all on public.system_settings from anon, authenticated;
