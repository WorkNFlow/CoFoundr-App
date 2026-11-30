export type FounderRole = 'Founder' | 'Developer' | 'Product' | 'Marketing';

export const AVAILABLE_ROLES: FounderRole[] = [
  'Founder',
  'Developer',
  'Product',
  'Marketing',
];

export const AVAILABLE_INTERESTS = [
  'SaaS',
  'AI/ML',
  'FinTech',
  'Web3',
  'E-commerce',
  'B2B',
  'Mobile',
  'Design',
] as const;

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  project_title: string;
  project_description: string;
  interests: string[];
  avatar_url: string;
  city: string;
  is_onboarded: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  role: string;
  project_title: string;
  project_description: string;
  interests: string[];
  avatar_url: string;
  city: string;
}

export interface FeedCard {
  id: string;
  name: string;
  role: string;
  project_title: string;
  project_description: string;
  interests: string[];
  shared_interests: string[];
  overlap_count: number;
  avatar_url: string;
  city: string;
}

export interface Message {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface Match {
  id: string;
  user: PublicUser;
  last_message?: Message;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface UpdateProfilePayload {
  name: string;
  role: string;
  project_title: string;
  project_description: string;
  interests: string[];
  avatar_url?: string;
  city?: string;
}

export interface SwipeResponse {
  matched: boolean;
  match?: {
    id: string;
    user: PublicUser;
    created_at: string;
  };
}
