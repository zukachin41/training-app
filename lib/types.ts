export type UserRole = 'athlete' | 'coach';

export interface AppUser {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface TrainingRecord {
  record_id: string;
  user_id: string;
  record_date: string;
  sleep_hours: number | null;
  fatigue_level: number | null;
  condition: string | null;
  running_distance: number | null;
  training_content: string | null;
  feelings: string | null;
}

export interface MealPhoto {
  photo_id: string;
  record_id: string;
  photo_url: string;
  created_at: string;
}

export type CoachAthleteRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export interface CoachAthleteRequest {
  request_id: string;
  status: CoachAthleteRequestStatus;
  direction: 'sent' | 'received';
  other_user_id: string;
  other_name: string;
  other_email: string | null;
  created_at: string;
  responded_at: string | null;
}

export type CoachAthleteUnlinkRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected';

export interface CoachAthleteUnlinkRequest {
  request_id: string;
  status: CoachAthleteUnlinkRequestStatus;
  direction: 'sent' | 'received';
  other_user_id: string;
  other_name: string;
  other_email: string;
  created_at: string;
  responded_at: string | null;
}

export interface AthleteSearchResult {
  athlete_id: string;
  athlete_name: string;
}
