export type Status = 'draft' | 'pending' | 'needs_info' | 'active' | 'suspended' | 'banned' | 'refused';
export type Role = 'member' | 'moderator' | 'admin';

export interface Profile {
  id: string;
  display_name: string;
  birthdate: string;
  gender: string;
  orientation: string | null;
  pronouns: string | null;
  bio: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  looking_for: string[];
  relationship_status: 'solo' | 'en_relation';
  partners_count: number;
  partners_informed: 'oui' | 'non' | 'sans_objet';
  relationship_style: string[];
  experience: string;
  scenario_answer: string;
  motivation: string;
  boundaries: string;
  charter_accepted_at: string | null;
  sensitive_data_consent_at: string | null;
  terms_accepted_at: string | null;
  status: Status;
  suspended_until: string | null;
  role: Role;
  verified: boolean;
  review_flags: string[];
  auto_flagged_at: string | null;
  moderator_message: string | null;
  submitted_at: string | null;
  activated_at: string | null;
  match_enabled: boolean;
  hidden: boolean;
  pref_min_age: number;
  pref_max_age: number;
  pref_distance_km: number;
  pref_looking_for: string[];
  pref_genders: string[];
  pref_situation: string | null;
  theme: 'light' | 'dark' | null;
  created_at: string;
  last_seen_at: string;
}

export interface MemberCard {
  id: string;
  display_name: string;
  age: number;
  gender: string;
  orientation: string | null;
  pronouns: string | null;
  bio: string;
  boundaries: string;
  city: string;
  country: string;
  looking_for: string[];
  relationship_status: string;
  partners_count: number;
  relationship_style: string[];
  experience: string;
  verified: boolean;
  match_enabled: boolean;
  is_team: boolean;
  activated_at: string | null;
  photo_path: string | null;
}

export interface DiscoverRow {
  id: string;
  display_name: string;
  age: number;
  gender: string;
  orientation: string | null;
  pronouns: string | null;
  city: string;
  distance_km: number;
  bio: string;
  looking_for: string[];
  relationship_status: string;
  relationship_style: string[];
  experience: string;
  verified: boolean;
  photo_path: string | null;
}

export interface Photo {
  id: string;
  user_id: string;
  path: string;
  position: number;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  created_at: string;
}

export interface MatchRow {
  match_id: string;
  other_id: string;
  display_name: string;
  photo_path: string | null;
  verified: boolean;
  created_at: string;
  last_message: string | null;
  last_message_at: string | null;
  last_sender_id: string | null;
  unread: number;
}

export interface Message {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface FeedPost {
  id: string;
  author_id: string;
  author_name: string;
  author_photo: string | null;
  author_verified: boolean;
  author_team: boolean;
  group_id: string | null;
  group_name: string | null;
  group_slug: string | null;
  body: string;
  image_path: string | null;
  created_at: string;
  edited_at: string | null;
  reactions: number;
  my_reaction: boolean;
  comments: number;
}

export interface PostComment {
  id: string;
  author_id: string;
  author_name: string;
  author_photo: string | null;
  author_verified: boolean;
  author_team: boolean;
  body: string;
  created_at: string;
}

export interface Group {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: 'theme' | 'region';
  archived: boolean;
}

export interface Notice {
  id: string;
  user_id: string;
  kind: string;
  message: string;
  created_at: string;
  read_at: string | null;
  appeal: string | null;
  appeal_at: string | null;
  appeal_status: 'pending' | 'accepted' | 'rejected' | null;
  appeal_answer: string | null;
}

export interface Report {
  id: string;
  reporter_id: string | null;
  target_type: 'profile' | 'photo' | 'message' | 'post' | 'comment';
  target_id: string;
  target_user_id: string | null;
  reason: string;
  details: string;
  severity: number;
  snapshot: Record<string, unknown>;
  status: 'open' | 'resolved' | 'dismissed';
  resolution: string | null;
  created_at: string;
}
