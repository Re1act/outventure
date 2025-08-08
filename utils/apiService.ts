import { supabase } from '../auth/supabase';

// Use environment variable for development IP or fallback to localhost
// Note: EXPO_PUBLIC_ prefix makes this visible in client code
// For production, use a proper API URL instead of local IP
const DEVELOPMENT_IP = process.env.EXPO_PUBLIC_DEVELOPMENT_IP;
console.log('🔍 DEBUG: DEVELOPMENT_IP from env:', DEVELOPMENT_IP);

const API_BASE_URL = __DEV__ 
  ? (DEVELOPMENT_IP ? `http://${DEVELOPMENT_IP}:8000` : 'http://localhost:8000')
  : 'https://your-production-api.com'; // Production URL (update this later)

console.log('🔍 DEBUG: API_BASE_URL constructed as:', API_BASE_URL);

export interface Mission {
  id: string;
  title: string;
  description: string;
  category: 'movement' | 'sensory' | 'creative' | 'social';
  difficulty_level: number;
  estimated_duration_minutes: number;
  is_completed?: boolean;
  completed_at?: string;
}

export interface DailyMissions {
  easy_mission: Mission;
  medium_mission: Mission;
  hard_mission: Mission;
  assigned_date: string;
}

export interface MissionCompletion {
  user_id: string;
  mission_id: string;
  completion_location_lat: number;
  completion_location_lng: number;
  home_zone_lat: number;
  home_zone_lng: number;
}

export interface UserProgress {
  user_id: string;
  current_streak: number;
  best_streak: number;
  total_missions_completed: number;
  last_mission_date: string | null;
}

export interface CompletionResponse {
  message: string;
  distance_from_home: string;
  current_streak: number;
  best_streak: number;
}

class ApiService {
  private async makeRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
    try {
      const fullUrl = `${API_BASE_URL}${endpoint}`;
      console.log('🔍 DEBUG: Making request to:', fullUrl);
      
      const response = await fetch(fullUrl, {
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
        ...options,
      });

      console.log('🔍 DEBUG: Response status:', response.status);
      console.log('🔍 DEBUG: Response ok:', response.ok);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.log('🔍 DEBUG: Error response data:', errorData);
        throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('🔍 DEBUG: Response data:', data);
      return data;
    } catch (error) {
      console.error('🔍 DEBUG: API request failed:', error);
      console.error('🔍 DEBUG: Error type:', typeof error);
      console.error('🔍 DEBUG: Error message:', error instanceof Error ? error.message : String(error));
      throw error;
    }
  }

  async getDailyMissions(userId: string): Promise<DailyMissions> {
    return this.makeRequest<DailyMissions>(`/missions/daily/${userId}`);
  }

  async completeMission(completion: MissionCompletion): Promise<CompletionResponse> {
    return this.makeRequest<CompletionResponse>('/missions/complete', {
      method: 'POST',
      body: JSON.stringify(completion),
    });
  }

  async getUserProgress(userId: string): Promise<UserProgress> {
    return this.makeRequest<UserProgress>(`/users/${userId}/progress`);
  }

  async assignDailyMissions(): Promise<{ message: string }> {
    return this.makeRequest<{ message: string }>('/missions/assign-daily', {
      method: 'POST',
    });
  }

  // Debug method to test connection
  async testConnection(): Promise<{ message: string }> {
    return this.makeRequest<{ message: string }>('/');
  }

  // Simple ping test
  async ping(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response.ok;
    } catch (error) {
      console.error('🔍 DEBUG: Ping failed:', error);
      return false;
    }
  }
}

export const apiService = new ApiService(); 