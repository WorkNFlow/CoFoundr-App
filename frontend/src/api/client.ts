import type {
  AuthResponse,
  FeedCard,
  Match,
  Message,
  SwipeResponse,
  UpdateProfilePayload,
  User,
} from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '');

export const TOKEN_STORAGE_KEY = 'cofoundr_token';

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorizedCallback = handler;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    onUnauthorizedCallback?.();
    throw new ApiError('Сессия истекла. Войдите снова.', 401);
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Ошибка запроса (${response.status})`;
    throw new ApiError(errMsg, response.status);
  }

  return data as T;
}

export const api = {
  getStats(): Promise<{ users_count: number }> {
    return request<{ users_count: number }>('/api/stats', {}, false);
  },

  register(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      false
    );
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      false
    );
  },

  getMe(): Promise<User> {
    return request<User>('/api/me');
  },

  updateMe(payload: UpdateProfilePayload): Promise<User> {
    return request<User>('/api/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getFeed(limit = 20): Promise<{ profiles: FeedCard[] }> {
    return request<{ profiles: FeedCard[] }>(`/api/feed?limit=${limit}`);
  },

  swipe(targetId: string, direction: 'left' | 'right'): Promise<SwipeResponse> {
    return request<SwipeResponse>('/api/swipe', {
      method: 'POST',
      body: JSON.stringify({ target_id: targetId, direction }),
    });
  },

  getMatches(): Promise<{ matches: Match[] }> {
    return request<{ matches: Match[] }>('/api/matches');
  },

  getMatchMessages(matchId: string): Promise<{ messages: Message[] }> {
    return request<{ messages: Message[] }>(`/api/matches/${encodeURIComponent(matchId)}/messages`);
  },

  sendMessageHttp(matchId: string, content: string): Promise<Message> {
    return request<Message>(`/api/matches/${encodeURIComponent(matchId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },
};
