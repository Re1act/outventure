import { apiService, Mission, DailyMissions, MissionCompletion, UserProgress } from './apiService';
import { LocationService, LocationData } from './locationService';
import { notificationService } from './notificationService';

export class MissionService {
  private static instance: MissionService;

  static getInstance(): MissionService {
    if (!MissionService.instance) {
      MissionService.instance = new MissionService();
    }
    return MissionService.instance;
  }

  async getDailyMissions(userId: string): Promise<DailyMissions> {
    try {
      const missions = await apiService.getDailyMissions(userId);
      return missions;
    } catch (error) {
      console.error('Error fetching daily missions:', error);
      throw error;
    }
  }

  async completeMission(
    userId: string,
    missionId: string,
    mission: Mission
  ): Promise<{ success: boolean; message: string; streak?: number; bestStreak?: number }> {
    try {
      console.log('MissionService: Starting mission completion...');
      
      // Get current location
      const currentLocation = await LocationService.getCurrentLocation();
      console.log('MissionService: Current location obtained:', currentLocation);
      if (!currentLocation) {
        throw new Error('Unable to get current location');
      }

      // Get home zone
      const homeZone = await LocationService.getHomeZone();
      console.log('MissionService: Home zone obtained:', homeZone);
      if (!homeZone) {
        throw new Error('Home zone not set up');
      }

      // Check if user is outside home zone
      const isOutside = await LocationService.isOutsideHomeZone(currentLocation);
      console.log('MissionService: Is outside home zone:', isOutside);
      if (!isOutside) {
        const distance = await LocationService.getDistanceFromHome(currentLocation);
        console.log('MissionService: Distance from home:', distance);
        throw new Error(`You need to be at least 10 meters from home. Current distance: ${distance.toFixed(1)}m`);
      }

      // Complete mission via API
      const completion: MissionCompletion = {
        user_id: userId,
        mission_id: missionId,
        completion_location_lat: currentLocation.latitude,
        completion_location_lng: currentLocation.longitude,
        home_zone_lat: homeZone.latitude,
        home_zone_lng: homeZone.longitude,
      };

      console.log('MissionService: Sending completion to API:', completion);
      const response = await apiService.completeMission(completion);

      // Check for streak milestones and send notifications
      const previousStreak = await this.getUserProgress(userId);
      if (response.current_streak > previousStreak.current_streak) {
        await this.handleStreakMilestone(response.current_streak);
      }

      return {
        success: true,
        message: response.message,
        streak: response.current_streak,
        bestStreak: response.best_streak,
      };
    } catch (error) {
      console.error('Error completing mission:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to complete mission',
      };
    }
  }

  async getUserProgress(userId: string): Promise<UserProgress> {
    try {
      const progress = await apiService.getUserProgress(userId);
      return progress;
    } catch (error) {
      console.error('Error fetching user progress:', error);
      // Return default progress if API fails
      return {
        user_id: userId,
        current_streak: 0,
        best_streak: 0,
        total_missions_completed: 0,
        last_mission_date: null,
      };
    }
  }

  private async handleStreakMilestone(streakCount: number): Promise<void> {
    const milestones = [3, 7, 14, 30, 100];
    if (milestones.includes(streakCount)) {
      await notificationService.scheduleStreakNotification(streakCount);
    }
  }

  getDifficultyColor(difficulty: number): string {
    switch (difficulty) {
      case 1:
      case 2:
        return '#4CAF50'; // Green for easy
      case 3:
        return '#FF9800'; // Orange for medium
      case 4:
      case 5:
        return '#F44336'; // Red for hard
      default:
        return '#9E9E9E'; // Gray for unknown
    }
  }

  getDifficultyLabel(difficulty: number): string {
    switch (difficulty) {
      case 1:
      case 2:
        return 'Easy';
      case 3:
        return 'Medium';
      case 4:
      case 5:
        return 'Hard';
      default:
        return 'Unknown';
    }
  }

  getCategoryEmoji(category: string): string {
    switch (category) {
      case 'movement':
        return '🚶';
      case 'sensory':
        return '👁️';
      case 'creative':
        return '🎨';
      case 'social':
        return '👋';
      default:
        return '🌟';
    }
  }

  async setupNotifications(): Promise<void> {
    try {
      await notificationService.registerForPushNotifications();
      await notificationService.scheduleDailyNotification();
    } catch (error) {
      console.error('Error setting up notifications:', error);
    }
  }
}

export const missionService = MissionService.getInstance(); 