export type Role = "user" | "admin";

export type SubmissionStatus =
  | "pending"
  | "processing"
  | "accepted"
  | "rejected";

export interface Profile {
  id: string;
  team_id: string | null;
  email: string;
  role: Role;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  name: string;
  submissions_count: number;
  best_score: number;
  creator_id: string | null;
  github_repo_link: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  email: string;
  role: Role;
  created_at: string;
}

export interface Submission {
  id: string;
  user_id: string;
  team_id: string | null;
  s3_key: string | null;
  status: SubmissionStatus;
  size: number;
  latency: number;
  accuracy: number;
  final_score: number;
  created_at: string;
}

export interface PaginatedSubmissions {
  data: Submission[];
  total: number;
  page: number;
  page_size: number;
}

// Leaderboard types
export interface LeaderboardEntry {
  rank: number;
  best_score: number;
  team_name: string | null;
}

export interface LeaderboardResponse {
  competition_start: string | null;
  competition_end: string | null;
  blind_start: string | null;
  is_blind: boolean;
  leaderboard: LeaderboardEntry[];
}

// Admin types
export interface AdminAnalytics {
  total_users: number;
  total_teams: number;
  total_submissions: number;
  accepted_submissions: number;
  rejected_submissions: number;
  jobs_in_queue: number;
}

export interface SubmissionBucket {
  hour: string;
  total: number;
  accepted: number;
  rejected: number;
}

export interface SubmissionsOverTimeResponse {
  buckets: SubmissionBucket[];
}

export interface AdminTeamEntry {
  id: string;
  name: string;
  best_score: number;
  submissions_count: number;
  github_repo_link: string | null;
  member_count: number;
  created_at: string;
}
