-- ============================================================================
-- TwoMeet 增量迁移 002：为 twomeet_user 增加可选字段 department（部门 / 团队）
-- 使用方式：在 Supabase Dashboard -> SQL Editor 中执行本脚本
-- ============================================================================

alter table public.twomeet_user
  add column if not exists department text null
  check (department is null or char_length(trim(department)) <= 60);

-- 更新返回的用户公开 JSON 结构（包含 department）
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
    'created_at', p_user.created_at
  );
$$;

-- 先移除旧签名，避免 PostgREST 函数重载冲突
drop function if exists public.twomeet_register(text, text, text, text);

create or replace function public.twomeet_register(
  p_username text,
  p_display_name text,
  p_avatar_color text,
  p_pin text,
  p_department text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(trim(coalesce(p_username, '')));
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_department text := nullif(trim(coalesce(p_department, '')), '');
  v_color text := coalesce(nullif(trim(p_avatar_color), ''), '#007B69');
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

  if v_department is not null and char_length(v_department) > 60 then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DEPARTMENT');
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

  insert into public.twomeet_user (username, display_name, department, avatar_color, pin_hash)
  values (v_username, v_display_name, v_department, upper(v_color), crypt(v_pin, gen_salt('bf', 10)))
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

-- 更新资料 RPC（支持可选修改 department）
drop function if exists public.twomeet_update_profile(text, text, text);

create or replace function public.twomeet_update_profile(
  p_token text,
  p_display_name text,
  p_avatar_color text,
  p_department text default null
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
begin
  v_user := public._twomeet_get_user_by_token(p_token);
  if v_user.id is null then
    return jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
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

  update public.twomeet_user
  set display_name = v_display_name,
      department = v_department,
      avatar_color = upper(v_color)
  where id = v_user.id
  returning * into v_user;

  return jsonb_build_object(
    'ok', true,
    'user', public._twomeet_public_user_json(v_user)
  );
end;
$$;

revoke all on function public._twomeet_public_user_json(public.twomeet_user) from public, anon, authenticated;
grant execute on function public.twomeet_register(text, text, text, text, text) to anon, authenticated;
grant execute on function public.twomeet_update_profile(text, text, text, text) to anon, authenticated;
