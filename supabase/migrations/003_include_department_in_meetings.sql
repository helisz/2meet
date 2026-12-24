-- ============================================================================
-- TwoMeet 增量迁移 003：在会议列表、会议详情、投票与建议 RPC 返回的用户对象中携带 department
-- 使用方式：在 Supabase Dashboard -> SQL Editor 中执行本脚本
-- ============================================================================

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
    'department', u.department,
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
        'department', u.department,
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
        'department', u.department,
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
