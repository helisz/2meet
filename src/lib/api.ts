import { supabase } from './supabase';
import type {
  ApiResult,
  MeetingDetail,
  MeetingSummary,
  SlotInput,
  Suggestion,
  UserPublic,
  Visibility,
  Vote,
} from '../types';

function ensureClient() {
  if (!supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  return supabase;
}

export async function rpcRegister(params: {
  username: string;
  display_name: string;
  department?: string;
  avatar_color: string;
  pin: string;
}): Promise<ApiResult<{ token: string; expires_at: string; user: UserPublic }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_register', {
      p_username: params.username,
      p_display_name: params.display_name,
      p_department: params.department?.trim() || null,
      p_avatar_color: params.avatar_color,
      p_pin: params.pin,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'NETWORK_ERROR' };
    return {
      ok: true,
      data: { token: data.token, expires_at: data.expires_at, user: data.user },
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcLogin(params: {
  username: string;
  pin: string;
}): Promise<ApiResult<{ token: string; expires_at: string; user: UserPublic }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_login', {
      p_username: params.username,
      p_pin: params.pin,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) {
      return {
        ok: false,
        error: data?.error || 'INVALID_CREDENTIALS',
        remaining_attempts: data?.remaining_attempts,
        retry_after_seconds: data?.retry_after_seconds,
        locked_until: data?.locked_until,
      };
    }
    return {
      ok: true,
      data: { token: data.token, expires_at: data.expires_at, user: data.user },
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcGetMe(token: string): Promise<ApiResult<UserPublic>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_get_me', { p_token: token });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'UNAUTHORIZED' };
    return { ok: true, data: data.user };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcUpdateProfile(
  token: string,
  display_name: string,
  avatar_color: string,
  department?: string,
  working_days?: number[]
): Promise<ApiResult<UserPublic>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_update_profile', {
      p_token: token,
      p_display_name: display_name,
      p_avatar_color: avatar_color,
      p_department: department?.trim() || null,
      p_working_days: working_days ?? null,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: data.user };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcCreateGuest(params: {
  display_name: string;
  meeting_id: string;
  avatar_color?: string;
}): Promise<ApiResult<{ token: string; expires_at: string; user: UserPublic }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_create_guest', {
      p_display_name: params.display_name,
      p_meeting_id: params.meeting_id,
      p_avatar_color: params.avatar_color || null,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return {
      ok: true,
      data: { token: data.token, expires_at: data.expires_at, user: data.user },
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcHostDeleteGuestVotes(
  token: string,
  meetingId: string,
  guestUserId: string
): Promise<ApiResult<{ deleted_count: number }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_host_delete_guest_votes', {
      p_token: token,
      p_meeting_id: meetingId,
      p_guest_user_id: guestUserId,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: { deleted_count: data.deleted_count ?? 0 } };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcLogout(token: string): Promise<void> {
  try {
    const client = ensureClient();
    await client.rpc('twomeet_logout', { p_token: token });
  } catch {
    // ignore logout error
  }
}

export async function rpcListMeetings(
  token: string | null
): Promise<ApiResult<MeetingSummary[]>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_list_meetings', {
      p_token: token,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: data.meetings as MeetingSummary[] };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcCreateMeeting(
  token: string,
  payload: {
    title: string;
    description: string;
    visibility: Visibility;
    granularity_minutes: 15 | 30;
    slots: SlotInput[];
    auto_vote_creator: boolean;
  }
): Promise<ApiResult<{ meeting_id: string }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_create_meeting', {
      p_token: token,
      p_title: payload.title,
      p_description: payload.description,
      p_visibility: payload.visibility,
      p_granularity_minutes: payload.granularity_minutes,
      p_slots: payload.slots,
      p_auto_vote_creator: payload.auto_vote_creator,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: { meeting_id: data.meeting_id } };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcGetMeetingDetail(
  meetingId: string,
  token: string | null
): Promise<ApiResult<MeetingDetail>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_get_meeting_detail', {
      p_meeting_id: meetingId,
      p_token: token,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return {
      ok: true,
      data: {
        meeting: data.meeting,
        slots: data.slots,
        votes: data.votes,
        suggestions: data.suggestions,
      },
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcToggleVote(
  token: string,
  slotId: string
): Promise<ApiResult<{ voted: boolean; vote?: Vote; slot_id?: string; user_id?: string }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_toggle_vote', {
      p_token: token,
      p_slot_id: slotId,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcAddSlots(
  token: string,
  meetingId: string,
  slots: SlotInput[]
): Promise<ApiResult<{ added: number; skipped_duplicates: number }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_add_slots', {
      p_token: token,
      p_meeting_id: meetingId,
      p_slots: slots,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return {
      ok: true,
      data: { added: data.added, skipped_duplicates: data.skipped_duplicates },
    };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcDeleteSlot(token: string, slotId: string): Promise<ApiResult<void>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_delete_slot', {
      p_token: token,
      p_slot_id: slotId,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcDeleteDaySlots(
  token: string,
  meetingId: string,
  date: string
): Promise<ApiResult<{ deleted_count: number }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_delete_day_slots', {
      p_token: token,
      p_meeting_id: meetingId,
      p_date: date,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: { deleted_count: data.deleted_count } };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcDeleteMeeting(
  token: string,
  meetingId: string
): Promise<ApiResult<void>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_delete_meeting', {
      p_token: token,
      p_meeting_id: meetingId,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcUpdateMeeting(
  token: string,
  meetingId: string,
  title: string,
  description: string
): Promise<ApiResult<{ id: string; title: string; description: string | null }>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_update_meeting', {
      p_token: token,
      p_meeting_id: meetingId,
      p_title: title,
      p_description: description,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: data.meeting };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcAddSuggestion(
  token: string,
  meetingId: string,
  content: string
): Promise<ApiResult<Suggestion>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_add_suggestion', {
      p_token: token,
      p_meeting_id: meetingId,
      p_content: content,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true, data: data.suggestion as Suggestion };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function rpcDeleteSuggestion(
  token: string,
  suggestionId: string
): Promise<ApiResult<void>> {
  try {
    const client = ensureClient();
    const { data, error } = await client.rpc('twomeet_delete_suggestion', {
      p_token: token,
      p_suggestion_id: suggestionId,
    });
    if (error) return { ok: false, error: 'NETWORK_ERROR' };
    if (!data?.ok) return { ok: false, error: data?.error || 'GENERIC' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}
