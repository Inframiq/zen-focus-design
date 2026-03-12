import { useAuth } from '@/lib/auth-context';
import { useCallback } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface ApiOptions extends RequestInit {
  headers?: Record<string, string>;
}

export function useApi() {
  const { session } = useAuth();

  const call = useCallback(
    async <T,>(endpoint: string, options: ApiOptions = {}): Promise<T> => {
      const url = `${apiUrl}${endpoint}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...options.headers,
      };

      // Add authorization header if session exists
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(error.detail || error.message || `API error: ${response.status}`);
      }

      return response.json();
    },
    [session]
  );

  return { call };
}
