-- Tabel akun dan site untuk login Tesfood. Jalankan sekali di Supabase: SQL Editor > New query > tempel > Run.
-- Hanya server aplikasi (kunci rahasia sb_secret_...) yang bisa membaca/menulis: RLS menyala tanpa policy,
-- jadi kunci publik (publishable/anon) tidak bisa melihat apa pun.

create table if not exists public.site (
  id     text primary key,                    -- kunci site (huruf kecil), mis. "bcp", "km 35"
  nama   text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'aktif', 'nonaktif')),
  dibuat timestamptz not null default now()
);

create table if not exists public.akun (
  username text primary key,                  -- huruf kecil
  nama     text not null,
  hash     text not null,                     -- password teracak (scrypt), bukan password asli
  site     text not null references public.site (id),
  status   text not null default 'menunggu' check (status in ('menunggu', 'aktif')),
  pindah   text references public.site (id),  -- permintaan pindah site (kosong = tidak ada)
  dibuat   timestamptz not null default now()
);

alter table public.site enable row level security;
alter table public.akun enable row level security;
revoke all on public.site, public.akun from anon, authenticated;
grant select, insert, update, delete on public.site, public.akun to service_role;

insert into public.site (id, nama, status) values ('bcp', 'BCP', 'aktif') on conflict (id) do nothing;
