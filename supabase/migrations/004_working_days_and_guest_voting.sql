-- ============================================================================
-- TwoMeet 增量迁移 004：
--   1. twomeet_user 增加 working_days（默认工作日）与 is_guest（临时访客标记）
--   2. 支持免注册临时用户参与 public 会议投票（同会议内禁止重名）
--   3. 禁止临时用户提交时间建议、创建会议、访问私有会议、使用密码登录
--   4. 会议发起人可一键删除指定临时用户在本会议的所有投票
-- 使用方式：在 Supabase Dashboard -> SQL Editor 中完整执行本脚本
-- ============================================================================

alter table public.twomeet_user
  add column if not exists working_days smallint[] not null default '{1,2,3,4,5}';

alter table public.twomeet_user
  add column if not exists is_guest boolean not null default false;

-- 1. 更新公开用户 JSON 结构（携带 department、working_days、is_guest）
create or replace function public._twomeet_public_user_json(p_user public.twomeet_user)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', p_user.id,
    'username', p_user.username,
    'display_name', p_user.display_name,
    'department', p_user.department,
    'avatar_color', p_user.avatar_color,
    'working_days', coalesce(p_user.working_days, array[1,2,3,4,5]::smallint[]),
    'is_guest', coalesce(p_user.is_guest, false),
    'created_at', p_user.created_at
  );
$$;

revoke all on function public._twomeet_public_user_json(public.twomeet_user) from public, anon, authenticated;

-- 2. 登录：禁止临时账号通过用户名/PIN 登录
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
    and is_guest = false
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

-- 3. 更新个人资料（支持 working_days；禁止临时账号修改）
drop function if exists public.twomeet_update_profile(text, text, text, text);

create or replace function public.twomeet_update_profile(
  p_token text,
  p_display_name text,
  p_avatar_color text,
  p_department text default null,
  p_working_days smallint[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_department text := nullif(trim(coalesce(p_department, '')), '');
  v_color text := trim(coalesce(p_avatar_color, ''));
  v_working_days smallint[];
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  if v_user.is_guest then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  if char_length(v_display_name) < 1 or char_length(v_display_name) > 40 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DISPLAY_NAME');
  end if;

  if v_department is not null and char_length(v_department) > 60 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DEPARTMENT');
  end if;

  if v_color !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'error', 'INVALID_COLOR');
  end if;

  if p_working_days is not null then
    select coalesce(array_agg(distinct d order by d), '{}'::smallint[])
    into v_working_days
    from unnest(p_working_days) as d
    where d between 0 and 6;
  else
    v_working_days := v_user.working_days;
  end if;

  update public.twomeet_user
  set display_name = v_display_name,
      department = v_department,
      avatar_color = upper(v_color),
      working_days = v_working_days
  where id = v_user.id
  returning * into v_user;

  return jsonb_build_object(
    'ok', true,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

-- 4. 新增：创建临时投票用户（仅限 public 会议，同会议内禁止重名）
create or replace function public.twomeet_create_guest(
  p_display_name text,
  p_meeting_id uuid,
  p_avatar_color text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_color text := coalesce(nullif(trim(p_avatar_color), ''), '#107A57');
  v_meeting public.twomeet_meeting;
  v_username text;
  v_user public.twomeet_user;
  v_token text;
  v_expires_at timestamptz := now() + interval '30 days';
begin
  if char_length(v_display_name) < 1 or char_length(v_display_name) > 40 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DISPLAY_NAME');
  end if;

  if v_color !~ '^#[0-9A-Fa-f]{6}$' then
    v_color := '#107A57';
  end if;

  select * into v_meeting
  from public.twomeet_meeting
  where id = p_meeting_id
  limit 1;

  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.visibility <> 'public' then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_PRIVATE');
  end if;

  -- 同会议内禁止与发起人或已有投票参与者重名（不区分大小写）
  if exists (
    select 1
    from public.twomeet_user u
    where lower(trim(u.display_name)) = lower(v_display_name)
      and (
        u.id = v_meeting.creator_id
        or exists (
          select 1
          from public.twomeet_vote v
          join public.twomeet_slot s on s.id = v.slot_id
          where s.meeting_id = v_meeting.id
            and v.user_id = u.id
        )
      )
  ) then
    return jsonb_build_object('ok', false, 'error', 'GUEST_NAME_TAKEN');
  end if;

  v_username := 'g_' || encode(gen_random_bytes(6), 'hex');

  insert into public.twomeet_user (username, display_name, avatar_color, pin_hash, is_guest)
  values (v_username, v_display_name, upper(v_color), '', true)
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

-- 5. 新增：会议发起人删除指定临时用户在本会议中的所有投票
create or replace function public.twomeet_host_delete_guest_votes(
  p_token text,
  p_meeting_id uuid,
  p_guest_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_guest public.twomeet_user;
  v_deleted int := 0;
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null or v_user.is_guest then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  end if;

  select * into v_meeting
  from public.twomeet_meeting
  where id = p_meeting_id
  limit 1;

  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if v_meeting.creator_id <> v_user.id then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  select * into v_guest
  from public.twomeet_user
  where id = p_guest_user_id
  limit 1;

  if v_guest.id is null or not v_guest.is_guest then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN');
  end if;

  delete from public.twomeet_vote v
  using public.twomeet_slot s
  where v.slot_id = s.id
    and s.meeting_id = p_meeting_id
    and v.user_id = p_guest_user_id;

  get diagnostics v_deleted = row_count;

  return jsonb_build_object('ok', true, 'deleted_count', v_deleted);
end;
$$;

-- 6. 更新会议列表 RPC（临时用户仅可见公开会议，返回 is_guest）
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
          'department', u.department,
          'avatar_color', u.avatar_color,
          'is_guest', coalesce(u.is_guest, false)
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
         v_user.id is not null
         and not coalesce(v_user.is_guest, false)
         and (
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

-- 7. 更新会议详情 RPC（临时用户禁止查看私有会议，返回 is_guest）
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

  if v_meeting.visibility = 'private' and (v_user.id is null or coalesce(v_user.is_guest, false)) then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_PRIVATE');
  end if;

  select jsonb_build_object(
    'id', u.id,
    'username', u.username,
    'display_name', u.display_name,
    'department', u.department,
    'avatar_color', u.avatar_color,
    'is_guest', coalesce(u.is_guest, false)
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
        'department', u.department,
        'avatar_color', u.avatar_color,
        'is_guest', coalesce(u.is_guest, false)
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
        'department', u.department,
        'avatar_color', u.avatar_color,
        'is_guest', coalesce(u.is_guest, false)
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

-- 8. 更新创建会议 RPC（禁止临时用户创建会议）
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
  if v_user.id is null or coalesce(v_user.is_guest, false) then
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
    if sqlerrm in ('INVALID_SLOT_DATE', 'PAST_DATE_NOT_ALLOWED', 'INVALID_TIME_RANGE', 'SLOTS_REQUIRED') then
      return jsonb_build_object('ok', false, 'error', sqlerrm);
    end if;
    return jsonb_build_object('ok', false, 'error', 'CREATE_MEETING_FAILED');
end;
$$;

-- 9. 更新切换投票 RPC（临时用户限 public 会议 + 跨会议防重名校验）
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
  v_meeting public.twomeet_meeting;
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

  select * into v_meeting from public.twomeet_meeting where id = v_slot.meeting_id limit 1;
  if v_meeting.id is null then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;

  if coalesce(v_user.is_guest, false) and v_meeting.visibility <> 'public' then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED_PRIVATE');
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
    -- 临时用户在进入另一场会议投票时，同样校验该会议内不能与其他参与者重名
    if coalesce(v_user.is_guest, false) then
      if exists (
        select 1
        from public.twomeet_user u
        where u.id <> v_user.id
          and lower(trim(u.display_name)) = lower(trim(v_user.display_name))
          and (
            u.id = v_meeting.creator_id
            or exists (
              select 1
              from public.twomeet_vote v
              join public.twomeet_slot s on s.id = v.slot_id
              where s.meeting_id = v_meeting.id
                and v.user_id = u.id
            )
          )
      ) then
        return jsonb_build_object('ok', false, 'error', 'GUEST_NAME_TAKEN');
      end if;
    end if;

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
          'department', v_user.department,
          'avatar_color', v_user.avatar_color,
          'is_guest', coalesce(v_user.is_guest, false)
        )
      )
    );
  end if;
end;
$$;

-- 10. 更新添加时间建议 RPC（禁止临时用户提交时间建议）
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

  if coalesce(v_user.is_guest, false) then
    return jsonb_build_object('ok', false, 'error', 'GUEST_SUGGESTION_NOT_ALLOWED');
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
        'department', v_user.department,
        'avatar_color', v_user.avatar_color,
        'is_guest', false
      )
    )
  );
end;
$$;

-- 11. 授权对外 RPC
grant execute on function public.twomeet_update_profile(text, text, text, text, smallint[]) to anon, authenticated;
grant execute on function public.twomeet_create_guest(text, uuid, text) to anon, authenticated;
grant execute on function public.twomeet_host_delete_guest_votes(text, uuid, uuid) to anon, authenticated;
grant execute on function public.twomeet_list_meetings(text) to anon, authenticated;
grant execute on function public.twomeet_get_meeting_detail(uuid, text) to anon, authenticated;
grant execute on function public.twomeet_create_meeting(text, text, text, text, int, jsonb, boolean) to anon, authenticated;
grant execute on function public.twomeet_toggle_vote(text, uuid) to anon, authenticated;
grant execute on function public.twomeet_add_suggestion(text, uuid, text) to anon, authenticated;
