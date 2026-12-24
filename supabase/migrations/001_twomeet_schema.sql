-- ============================================================================
-- TwoMeet 内部会议时间协调工具 — Supabase Schema, RLS & SECURITY DEFINER RPC
-- 适用方案：选项 B（纯 PostgreSQL RPC + twomeet_session 表，免部署 Edge Functions）
-- 使用方式：在 Supabase Dashboard -> SQL Editor 中完整执行本脚本
-- ============================================================================

-- 1. 启用所需扩展（pgcrypto 用于 bcrypt 密码哈希与安全随机 Token）
create extension if not exists pgcrypto;

-- 2. 业务数据表（统一 twomeet_ 前缀，避免与现有实例冲突）

-- 2.1 用户表
create table if not exists public.twomeet_user (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username = lower(username) and char_length(username) between 3 and 24 and username ~ '^[a-z0-9_.-]+$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  avatar_color text not null default '#D97757' check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz null,
  created_at timestamptz not null default now()
);

-- 2.2 会话表（服务端签发并校验 7 天有效期的随机 Token 哈希）
create table if not exists public.twomeet_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.twomeet_user(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

create index if not exists idx_twomeet_session_user_id on public.twomeet_session(user_id);
create index if not exists idx_twomeet_session_expires_at on public.twomeet_session(expires_at);

-- 2.3 会议主表
create table if not exists public.twomeet_meeting (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text null check (description is null or char_length(description) <= 1000),
  creator_id uuid not null references public.twomeet_user(id) on delete cascade,
  visibility text not null check (visibility in ('public', 'private')),
  granularity_minutes int not null default 30 check (granularity_minutes in (15, 30)),
  created_at timestamptz not null default now()
);

create index if not exists idx_twomeet_meeting_creator_id on public.twomeet_meeting(creator_id);
create index if not exists idx_twomeet_meeting_visibility_created on public.twomeet_meeting(visibility, created_at desc);

-- 2.4 候选时间段表
create table if not exists public.twomeet_slot (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.twomeet_meeting(id) on delete cascade,
  date date not null check (extract(year from date) between 1000 and 9999),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  created_at timestamptz not null default now()
);

create index if not exists idx_twomeet_slot_meeting_date on public.twomeet_slot(meeting_id, date, start_time, end_time);
create unique index if not exists uniq_twomeet_slot_exact on public.twomeet_slot(meeting_id, date, start_time, end_time);

-- 2.5 投票记录表
create table if not exists public.twomeet_vote (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.twomeet_slot(id) on delete cascade,
  user_id uuid not null references public.twomeet_user(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(slot_id, user_id)
);

create index if not exists idx_twomeet_vote_slot_id on public.twomeet_vote(slot_id);
create index if not exists idx_twomeet_vote_user_id on public.twomeet_vote(user_id);

-- 2.6 时间建议表
create table if not exists public.twomeet_suggestion (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.twomeet_meeting(id) on delete cascade,
  user_id uuid not null references public.twomeet_user(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists idx_twomeet_suggestion_meeting_id on public.twomeet_suggestion(meeting_id, created_at desc);

-- ============================================================================
-- 3. Row Level Security (RLS)
-- 原则：
--   * twomeet_user 与 twomeet_session 禁止匿名/前端直查（绝不暴露 pin_hash / token_hash）
--   * 公开会议的 twomeet_slot 与 twomeet_vote 允许匿名 SELECT（支撑 Supabase Realtime）
--   * 私有会议的一切读写均通过 SECURITY DEFINER RPC 在服务端验证会话 Token
-- ============================================================================

alter table public.twomeet_user enable row level security;
alter table public.twomeet_session enable row level security;
alter table public.twomeet_meeting enable row level security;
alter table public.twomeet_slot enable row level security;
alter table public.twomeet_vote enable row level security;
alter table public.twomeet_suggestion enable row level security;

-- 撤销默认对 anon / authenticated 的直接表权限，按最小权限开放
revoke all on public.twomeet_user from anon, authenticated;
revoke all on public.twomeet_session from anon, authenticated;
revoke all on public.twomeet_meeting from anon, authenticated;
revoke all on public.twomeet_slot from anon, authenticated;
revoke all on public.twomeet_vote from anon, authenticated;
revoke all on public.twomeet_suggestion from anon, authenticated;

-- 仅为公开会议开放 Realtime 所需的 SELECT 权限（twomeet_slot / twomeet_vote）
grant select on public.twomeet_slot to anon, authenticated;
grant select on public.twomeet_vote to anon, authenticated;

drop policy if exists twomeet_slot_public_read on public.twomeet_slot;
create policy twomeet_slot_public_read
  on public.twomeet_slot
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.twomeet_meeting m
      where m.id = twomeet_slot.meeting_id
        and m.visibility = 'public'
    )
  );

drop policy if exists twomeet_vote_public_read on public.twomeet_vote;
create policy twomeet_vote_public_read
  on public.twomeet_vote
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.twomeet_slot s
      join public.twomeet_meeting m on m.id = s.meeting_id
      where s.id = twomeet_vote.slot_id
        and m.visibility = 'public'
    )
  );

-- 尝试将公开实时同步表加入 supabase_realtime publication（幂等）
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'twomeet_slot'
    ) then
      alter publication supabase_realtime add table public.twomeet_slot;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'twomeet_vote'
    ) then
      alter publication supabase_realtime add table public.twomeet_vote;
    end if;
  end if;
end $$;

-- ============================================================================
-- 4. 内部辅助函数（不直接暴露给前端调用）
-- ============================================================================

create or replace function public._twomeet_hash_token(p_token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

create or replace function public._twomeet_get_user_by_token(p_token text)
returns public.twomeet_user
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
begin
  if p_token is null or trim(p_token) = '' then
    return null;
  end if;

  select u.* into v_user
  from public.twomeet_session s
  join public.twomeet_user u on u.id = s.user_id
  where s.token_hash = public._twomeet_hash_token(p_token)
    and s.expires_at > now()
  limit 1;

  return v_user;
end;
$$;

create or replace function public._twomeet_public_user_json(p_user public.twomeet_user)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', p_user.id,
    'username', p_user.username,
    'display_name', p_user.display_name,
    'avatar_color', p_user.avatar_color,
    'created_at', p_user.created_at
  );
$$;

-- 严格收回内部函数权限
revoke all on function public._twomeet_hash_token(text) from public, anon, authenticated;
revoke all on function public._twomeet_get_user_by_token(text) from public, anon, authenticated;
revoke all on function public._twomeet_public_user_json(public.twomeet_user) from public, anon, authenticated;

-- ============================================================================
-- 5. 对外 RPC 接口：身份与鉴权
-- ============================================================================

-- 5.1 注册并自动登录（返回 session token 与公开用户信息）
create or replace function public.twomeet_register(
  p_username text,
  p_display_name text,
  p_avatar_color text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(trim(coalesce(p_username, '')));
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_color text := coalesce(nullif(trim(p_avatar_color), ''), '#D97757');
  v_pin text := trim(coalesce(p_pin, ''));
  v_user public.twomeet_user;
  v_token text;
  v_expires_at timestamptz := now() + interval '7 days';
begin
  if v_username !~ '^[a-z0-9_.-]{3,24}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_USERNAME');
  end if;

  if char_length(v_display_name) < 1 or char_length(v_display_name) > 40 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DISPLAY_NAME');
  end if;

  if v_color !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_COLOR');
  end if;

  if v_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PIN');
  end if;

  if exists (select 1 from public.twomeet_user where username = v_username) then
    return jsonb_build_object('ok', false, 'error', 'USERNAME_EXISTS');
  end if;

  insert into public.twomeet_user (username, display_name, avatar_color, pin_hash)
  values (v_username, v_display_name, upper(v_color), crypt(v_pin, gen_salt('bf', 10)))
  returning * into v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.twomeet_session (user_id, token_hash, expires_at)
  values (v_user.id, public._twomeet_hash_token(v_token), v_expires_at);

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expires_at', v_expires_at,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

-- 5.2 登录（连续输错 5 次强制锁定 1 分钟）
create or replace function public.twomeet_login(
  p_username text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(trim(coalesce(p_username, '')));
  v_pin text := trim(coalesce(p_pin, ''));
  v_user public.twomeet_user;
  v_token text;
  v_expires_at timestamptz := now() + interval '7 days';
  v_new_attempts int;
  v_retry_seconds int;
begin
  if v_username = '' or v_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_CREDENTIALS');
  end if;

  select * into v_user
  from public.twomeet_user
  where username = v_username
  limit 1;

  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'INVALID_CREDENTIALS');
  end if;

  if v_user.locked_until is not null and v_user.locked_until > now() then
    v_retry_seconds := greatest(1, ceil(extract(epoch from (v_user.locked_until - now())))::int);
    return jsonb_build_object(
      'ok', false,
      'error', 'ACCOUNT_LOCKED',
      'locked_until', v_user.locked_until,
      'retry_after_seconds', v_retry_seconds
    );
  end if;

  if v_user.pin_hash <> crypt(v_pin, v_user.pin_hash) then
    v_new_attempts := v_user.failed_attempts + 1;
    if v_new_attempts >= 5 then
      update public.twomeet_user
      set failed_attempts = 0,
          locked_until = now() + interval '1 minute'
      where id = v_user.id;
      return jsonb_build_object(
        'ok', false,
        'error', 'ACCOUNT_LOCKED',
        'locked_until', now() + interval '1 minute',
        'retry_after_seconds', 60
      );
    else
      update public.twomeet_user
      set failed_attempts = v_new_attempts
      where id = v_user.id;
      return jsonb_build_object(
        'ok', false,
        'error', 'INVALID_CREDENTIALS',
        'remaining_attempts', 5 - v_new_attempts
      );
    end if;
  end if;

  -- 登录成功：重置失败计数与锁定状态，清理已过期会话
  update public.twomeet_user
  set failed_attempts = 0,
      locked_until = null
  where id = v_user.id;

  delete from public.twomeet_session where expires_at <= now();

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.twomeet_session (user_id, token_hash, expires_at)
  values (v_user.id, public._twomeet_hash_token(v_token), v_expires_at);

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expires_at', v_expires_at,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

-- 5.3 获取当前会话用户信息
create or replace function public.twomeet_get_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;
  return jsonb_build_object(
    'ok', true,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

-- 5.4 更新个人资料（显示名 & 头像色）
create or replace function public.twomeet_update_profile(
  p_token text,
  p_display_name text,
  p_avatar_color text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_color text := trim(coalesce(p_avatar_color, ''));
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  if char_length(v_display_name) < 1 or char_length(v_display_name) > 40 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DISPLAY_NAME');
  end if;

  if v_color !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_COLOR');
  end if;

  update public.twomeet_user
  set display_name = v_display_name,
      avatar_color = upper(v_color)
  where id = v_user.id
  returning * into v_user;

  return jsonb_build_object(
    'ok', true,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

-- 5.5 登出
create or replace function public.twomeet_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is not null and trim(p_token) <> '' then
    delete from public.twomeet_session
    where token_hash = public._twomeet_hash_token(p_token);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================================
-- 6. 对外 RPC 接口：会议、时段、投票、建议
-- ============================================================================

-- 6.1 浏览会议列表（公开会议 + 当前用户创建/投票过的私有会议）
create or replace function public.twomeet_list_meetings(p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_items jsonb;
begin
  v_user := public._twomeet_get_user_by_token(p_token);

  select coalesce(jsonb_agg(item order by created_at desc), '[]'::jsonb)
  into v_items
  from (
    select
      m.created_at,
      jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'description', m.description,
        'visibility', m.visibility,
        'granularity_minutes', m.granularity_minutes,
        'created_at', m.created_at,
        'creator', jsonb_build_object(
          'id', u.id,
          'username', u.username,
          'display_name', u.display_name,
          'avatar_color', u.avatar_color
        ),
        'slot_count', (select count(*) from public.twomeet_slot s where s.meeting_id = m.id),
        'participant_count', (
          select count(distinct v.user_id)
          from public.twomeet_vote v
          join public.twomeet_slot s on s.id = v.slot_id
          where s.meeting_id = m.id
        ),
        'min_date', (select min(s.date) from public.twomeet_slot s where s.meeting_id = m.id),
        'max_date', (select max(s.date) from public.twomeet_slot s where s.meeting_id = m.id),
        'has_voted', case when v_user.id is null then false else exists (
          select 1
          from public.twomeet_vote v
          join public.twomeet_slot s on s.id = v.slot_id
          where s.meeting_id = m.id and v.user_id = v_user.id
        ) end
      ) as item
    from public.twomeet_meeting m
    join public.twomeet_user u on u.id = m.creator_id
    where m.visibility = 'public'
       or (
         v_user.id is not null and (
           m.creator_id = v_user.id
           or exists (
             select 1
             from public.twomeet_vote v
             join public.twomeet_slot s on s.id = v.slot_id
             where s.meeting_id = m.id and v.user_id = v_user.id
           )
         )
       )
  ) sub;

  return jsonb_build_object('ok', true, 'meetings', v_items);
end;
$$;

-- 6.2 创建会议（含候选时段 & 发起人默认全选投票）
create or replace function public.twomeet_create_meeting(
  p_token text,
  p_title text,
  p_description text,
  p_visibility text,
  p_granularity_minutes int,
  p_slots jsonb,
  p_auto_vote_creator boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_title text := trim(coalesce(p_title, ''));
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_meeting_id uuid;
  v_slot jsonb;
  v_date_text text;
  v_date date;
  v_start time;
  v_end time;
  v_slot_id uuid;
  v_today_hk date := (now() at time zone 'Asia/Hong_Kong')::date;
  v_inserted_count int := 0;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  if char_length(v_title) < 1 or char_length(v_title) > 200 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_TITLE');
  end if;

  if v_description is not null and char_length(v_description) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DESCRIPTION');
  end if;

  if p_visibility not in ('public', 'private') then
    return jsonb_build_object('ok', false, 'error', 'INVALID_VISIBILITY');
  end if;

  if p_granularity_minutes not in (15, 30) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_GRANULARITY');
  end if;

  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) = 0 then
    return jsonb_build_object('ok', false, 'error', 'SLOTS_REQUIRED');
  end if;

  insert into public.twomeet_meeting (title, description, creator_id, visibility, granularity_minutes)
  values (v_title, v_description, v_user.id, p_visibility, p_granularity_minutes)
  returning id into v_meeting_id;

  for v_slot in select * from jsonb_array_elements(p_slots)
  loop
    v_date_text := v_slot->>'date';
    if v_date_text is null or v_date_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'INVALID_SLOT_DATE';
    end if;

    v_date := v_date_text::date;
    if v_date < v_today_hk then
      raise exception 'PAST_DATE_NOT_ALLOWED';
    end if;

    v_start := (v_slot->>'start_time')::time;
    v_end := (v_slot->>'end_time')::time;

    if v_end <= v_start then
      raise exception 'INVALID_TIME_RANGE';
    end if;

    insert into public.twomeet_slot (meeting_id, date, start_time, end_time)
    values (v_meeting_id, v_date, v_start, v_end)
    on conflict (meeting_id, date, start_time, end_time) do nothing
    returning id into v_slot_id;

    if v_slot_id is not null then
      v_inserted_count := v_inserted_count + 1;
      if coalesce(p_auto_vote_creator, true) then
        insert into public.twomeet_vote (slot_id, user_id)
        values (v_slot_id, v_user.id)
        on conflict (slot_id, user_id) do nothing;
      end if;
    end if;
  end loop;

  if v_inserted_count = 0 then
    raise exception 'SLOTS_REQUIRED';
  end if;

  return jsonb_build_object('ok', true, 'meeting_id', v_meeting_id);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', SQLERRM);
end;
$$;

-- 6.3 获取会议详情（严格拦截未登录访问私有会议）
create or replace function public.twomeet_get_meeting_detail(
  p_meeting_id uuid,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_creator jsonb;
  v_slots jsonb;
  v_votes jsonb;
  v_suggestions jsonb;
begin
  v_user := public._twomeet_get_user_by_token(p_token);

  select * into v_meeting
  from public.twomeet_meeting
  where id = p_meeting_id
  limit 1;

  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.visibility = 'private' and v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_PRIVATE');
  end if;

  select jsonb_build_object(
    'id', u.id,
    'username', u.username,
    'display_name', u.display_name,
    'avatar_color', u.avatar_color
  ) into v_creator
  from public.twomeet_user u
  where u.id = v_meeting.creator_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'meeting_id', s.meeting_id,
      'date', to_char(s.date, 'YYYY-MM-DD'),
      'start_time', to_char(s.start_time, 'HH24:MI'),
      'end_time', to_char(s.end_time, 'HH24:MI'),
      'created_at', s.created_at
    ) order by s.date asc, s.start_time asc, s.end_time asc
  ), '[]'::jsonb)
  into v_slots
  from public.twomeet_slot s
  where s.meeting_id = v_meeting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', v.id,
      'slot_id', v.slot_id,
      'user_id', v.user_id,
      'created_at', v.created_at,
      'user', jsonb_build_object(
        'id', u.id,
        'username', u.username,
        'display_name', u.display_name,
        'avatar_color', u.avatar_color
      )
    ) order by v.created_at asc
  ), '[]'::jsonb)
  into v_votes
  from public.twomeet_vote v
  join public.twomeet_slot s on s.id = v.slot_id
  join public.twomeet_user u on u.id = v.user_id
  where s.meeting_id = v_meeting.id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', sg.id,
      'meeting_id', sg.meeting_id,
      'user_id', sg.user_id,
      'content', sg.content,
      'created_at', sg.created_at,
      'user', jsonb_build_object(
        'id', u.id,
        'username', u.username,
        'display_name', u.display_name,
        'avatar_color', u.avatar_color
      )
    ) order by sg.created_at desc
  ), '[]'::jsonb)
  into v_suggestions
  from public.twomeet_suggestion sg
  join public.twomeet_user u on u.id = sg.user_id
  where sg.meeting_id = v_meeting.id;

  return jsonb_build_object(
    'ok', true,
    'meeting', jsonb_build_object(
      'id', v_meeting.id,
      'title', v_meeting.title,
      'description', v_meeting.description,
      'creator_id', v_meeting.creator_id,
      'visibility', v_meeting.visibility,
      'granularity_minutes', v_meeting.granularity_minutes,
      'created_at', v_meeting.created_at,
      'creator', v_creator
    ),
    'slots', v_slots,
    'votes', v_votes,
    'suggestions', v_suggestions
  );
end;
$$;

-- 6.4 切换投票（选中 / 取消）
create or replace function public.twomeet_toggle_vote(
  p_token text,
  p_slot_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_slot public.twomeet_slot;
  v_today_hk date := (now() at time zone 'Asia/Hong_Kong')::date;
  v_existing_id uuid;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_slot from public.twomeet_slot where id = p_slot_id limit 1;
  if v_slot.id is null then
    return jsonb_build_object('ok', false, 'error', 'SLOT_NOT_FOUND');
  end if;

  if v_slot.date < v_today_hk then
    return jsonb_build_object('ok', false, 'error', 'SLOT_EXPIRED');
  end if;

  select id into v_existing_id
  from public.twomeet_vote
  where slot_id = p_slot_id and user_id = v_user.id
  limit 1;

  if v_existing_id is not null then
    delete from public.twomeet_vote where id = v_existing_id;
    return jsonb_build_object('ok', true, 'voted', false, 'slot_id', p_slot_id, 'user_id', v_user.id);
  else
    insert into public.twomeet_vote (slot_id, user_id)
    values (p_slot_id, v_user.id)
    returning id into v_existing_id;
    return jsonb_build_object(
      'ok', true,
      'voted', true,
      'vote', jsonb_build_object(
        'id', v_existing_id,
        'slot_id', p_slot_id,
        'user_id', v_user.id,
        'created_at', now(),
        'user', jsonb_build_object(
          'id', v_user.id,
          'username', v_user.username,
          'display_name', v_user.display_name,
          'avatar_color', v_user.avatar_color
        )
      )
    );
  end if;
end;
$$;

-- 6.5 主持人追加候选时段（禁止过去日期与完全重复时段）
create or replace function public.twomeet_add_slots(
  p_token text,
  p_meeting_id uuid,
  p_slots jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_slot jsonb;
  v_date_text text;
  v_date date;
  v_start time;
  v_end time;
  v_today_hk date := (now() at time zone 'Asia/Hong_Kong')::date;
  v_added int := 0;
  v_skipped int := 0;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = p_meeting_id limit 1;
  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) = 0 then
    return jsonb_build_object('ok', false, 'error', 'SLOTS_REQUIRED');
  end if;

  for v_slot in select * from jsonb_array_elements(p_slots)
  loop
    v_date_text := v_slot->>'date';
    if v_date_text is null or v_date_text !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      return jsonb_build_object('ok', false, 'error', 'INVALID_SLOT_DATE');
    end if;

    v_date := v_date_text::date;
    if v_date < v_today_hk then
      return jsonb_build_object('ok', false, 'error', 'PAST_DATE_NOT_ALLOWED');
    end if;

    v_start := (v_slot->>'start_time')::time;
    v_end := (v_slot->>'end_time')::time;
    if v_end <= v_start then
      return jsonb_build_object('ok', false, 'error', 'INVALID_TIME_RANGE');
    end if;

    if exists (
      select 1 from public.twomeet_slot
      where meeting_id = p_meeting_id
        and date = v_date
        and start_time = v_start
        and end_time = v_end
    ) then
      v_skipped := v_skipped + 1;
    else
      insert into public.twomeet_slot (meeting_id, date, start_time, end_time)
      values (p_meeting_id, v_date, v_start, v_end);
      v_added := v_added + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'added', v_added, 'skipped_duplicates', v_skipped);
end;
$$;

-- 6.6 主持人删除单个时段
create or replace function public.twomeet_delete_slot(
  p_token text,
  p_slot_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_slot public.twomeet_slot;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_slot from public.twomeet_slot where id = p_slot_id limit 1;
  if v_slot.id is null then
    return jsonb_build_object('ok', false, 'error', 'SLOT_NOT_FOUND');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = v_slot.meeting_id limit 1;
  if v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  delete from public.twomeet_slot where id = p_slot_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 6.7 主持人删除整日时段
create or replace function public.twomeet_delete_day_slots(
  p_token text,
  p_meeting_id uuid,
  p_date date
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_deleted int;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = p_meeting_id limit 1;
  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  delete from public.twomeet_slot
  where meeting_id = p_meeting_id and date = p_date;
  get diagnostics v_deleted = row_count;

  return jsonb_build_object('ok', true, 'deleted_count', v_deleted);
end;
$$;

-- 6.8 主持人删除整场会议（外键级联删除所有时段、投票、建议）
create or replace function public.twomeet_delete_meeting(
  p_token text,
  p_meeting_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = p_meeting_id limit 1;
  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  delete from public.twomeet_meeting where id = p_meeting_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 6.9 添加时间建议（无频率限制，限制 300 字内）
create or replace function public.twomeet_add_suggestion(
  p_token text,
  p_meeting_id uuid,
  p_content text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_content text := trim(coalesce(p_content, ''));
  v_suggestion public.twomeet_suggestion;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = p_meeting_id limit 1;
  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if char_length(v_content) < 1 or char_length(v_content) > 300 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_SUGGESTION');
  end if;

  insert into public.twomeet_suggestion (meeting_id, user_id, content)
  values (p_meeting_id, v_user.id, v_content)
  returning * into v_suggestion;

  return jsonb_build_object(
    'ok', true,
    'suggestion', jsonb_build_object(
      'id', v_suggestion.id,
      'meeting_id', v_suggestion.meeting_id,
      'user_id', v_suggestion.user_id,
      'content', v_suggestion.content,
      'created_at', v_suggestion.created_at,
      'user', jsonb_build_object(
        'id', v_user.id,
        'username', v_user.username,
        'display_name', v_user.display_name,
        'avatar_color', v_user.avatar_color
      )
    )
  );
end;
$$;

-- 6.10 删除时间建议（发布者或会议主持人可删除）
create or replace function public.twomeet_delete_suggestion(
  p_token text,
  p_suggestion_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_suggestion public.twomeet_suggestion;
  v_meeting public.twomeet_meeting;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_suggestion from public.twomeet_suggestion where id = p_suggestion_id limit 1;
  if v_suggestion.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  select * into v_meeting from public.twomeet_meeting where id = v_suggestion.meeting_id limit 1;
  if v_suggestion.user_id <> v_user.id and v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  delete from public.twomeet_suggestion where id = p_suggestion_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================================
-- 7. 授予前端调用对外 RPC 的权限
-- ============================================================================

grant execute on function public.twomeet_register(text, text, text, text) to anon, authenticated;
grant execute on function public.twomeet_login(text, text) to anon, authenticated;
grant execute on function public.twomeet_get_me(text) to anon, authenticated;
grant execute on function public.twomeet_update_profile(text, text, text) to anon, authenticated;
grant execute on function public.twomeet_logout(text) to anon, authenticated;
grant execute on function public.twomeet_list_meetings(text) to anon, authenticated;
grant execute on function public.twomeet_create_meeting(text, text, text, text, int, jsonb, boolean) to anon, authenticated;
grant execute on function public.twomeet_get_meeting_detail(uuid, text) to anon, authenticated;
grant execute on function public.twomeet_toggle_vote(text, uuid) to anon, authenticated;
grant execute on function public.twomeet_add_slots(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.twomeet_delete_slot(text, uuid) to anon, authenticated;
grant execute on function public.twomeet_delete_day_slots(text, uuid, date) to anon, authenticated;
grant execute on function public.twomeet_delete_meeting(text, uuid) to anon, authenticated;
grant execute on function public.twomeet_add_suggestion(text, uuid, text) to anon, authenticated;
grant execute on function public.twomeet_delete_suggestion(text, uuid) to anon, authenticated;
