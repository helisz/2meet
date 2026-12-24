-- ============================================================================
-- TwoMeet 增量迁移 005：允许会议发起人编辑会议标题与会议内容
-- 使用方式：在 Supabase Dashboard -> SQL Editor 中执行本脚本
-- ============================================================================

create or replace function public.twomeet_update_meeting(
  p_token text,
  p_meeting_id uuid,
  p_title text,
  p_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.twomeet_user;
  v_meeting public.twomeet_meeting;
  v_title text := trim(coalesce(p_title, ''));
  v_description text := nullif(trim(coalesce(p_description, '')), '');
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null or coalesce(v_user.is_guest, false) then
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

  if char_length(v_title) < 1 or char_length(v_title) > 200 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_TITLE');
  end if;

  if v_description is not null and char_length(v_description) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DESCRIPTION');
  end if;

  update public.twomeet_meeting
  set title = v_title,
      description = v_description
  where id = p_meeting_id
  returning * into v_meeting;

  return jsonb_build_object(
    'ok', true,
    'meeting', jsonb_build_object(
      'id', v_meeting.id,
      'title', v_meeting.title,
      'description', v_meeting.description
    )
  );
end;
$$;

grant execute on function public.twomeet_update_meeting(text, uuid, text, text) to anon, authenticated;
