export interface UserPublic {
  id: string;
  username: string;
  display_name: string;
  department?: string | null;
  avatar_color: string;
  working_days?: number[];
  is_guest?: boolean;
  created_at?: string;
}

export type Visibility = 'public' | 'private';

export interface MeetingSummary {
  id: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  granularity_minutes: 15 | 30;
  created_at: string;
  creator: UserPublic;
  slot_count: number;
  participant_count: number;
  min_date: string | null;
  max_date: string | null;
  has_voted: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  description: string | null;
  creator_id: string;
  visibility: Visibility;
  granularity_minutes: 15 | 30;
  created_at: string;
  creator: UserPublic;
}

export interface Slot {
  id: string;
  meeting_id: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  created_at?: string;
}

export interface Vote {
  id: string;
  slot_id: string;
  user_id: string;
  created_at: string;
  user: UserPublic;
}

export interface Suggestion {
  id: string;
  meeting_id: string;
  user_id: string;
  content: string;
  created_at: string;
  user: UserPublic;
}

export interface MeetingDetail {
  meeting: Meeting;
  slots: Slot[];
  votes: Vote[];
  suggestions: Suggestion[];
}

export interface SlotInput {
  date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
}

export interface ApiResult<T> {
  ok: boolean;
  error?: string;
  data?: T;
  remaining_attempts?: number;
  retry_after_seconds?: number;
  locked_until?: string;
}
