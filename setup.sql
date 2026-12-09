-- Run this SQL in Supabase Dashboard > SQL Editor.
create table if not exists public.birthday_content (
  id bigint primary key check (id = 1),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.birthday_content enable row level security;

-- Everyone can read the published birthday content.
drop policy if exists "Public can read birthday content" on public.birthday_content;
create policy "Public can read birthday content"
on public.birthday_content for select
to anon, authenticated
using (true);

-- Only signed-in users can change the content.
drop policy if exists "Authenticated users can manage birthday content" on public.birthday_content;
create policy "Authenticated users can manage birthday content"
on public.birthday_content for all
to authenticated
using (true)
with check (true);

insert into public.birthday_content (id, content)
values (1, '{
  "greetingTitle":"",
  "greetingBody":"",
  "boxes":[
    {"title":"","message":""},
    {"title":"","message":""},
    {"title":"","message":""},
    {"title":"","message":""},
    {"title":"","message":""}
  ],
  "photos":[],
  "photoCaptions":[],
  "secretTitle":"",
  "secretMessage":"",
  "finalTitle":"",
  "finalMessage":"",
  "musicUrl":"",
  "musicName":""
}'::jsonb)
on conflict (id) do nothing;

-- Create a PUBLIC storage bucket for photos and music.
insert into storage.buckets (id, name, public)
values ('birthday-assets', 'birthday-assets', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view birthday assets" on storage.objects;
create policy "Public can view birthday assets"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'birthday-assets');

drop policy if exists "Authenticated can upload birthday assets" on storage.objects;
create policy "Authenticated can upload birthday assets"
on storage.objects for insert
to authenticated
with check (bucket_id = 'birthday-assets');

drop policy if exists "Authenticated can update birthday assets" on storage.objects;
create policy "Authenticated can update birthday assets"
on storage.objects for update
to authenticated
using (bucket_id = 'birthday-assets')
with check (bucket_id = 'birthday-assets');

drop policy if exists "Authenticated can delete birthday assets" on storage.objects;
create policy "Authenticated can delete birthday assets"
on storage.objects for delete
to authenticated
using (bucket_id = 'birthday-assets');
