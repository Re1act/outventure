import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export class NotificationService {
  private static instance: NotificationService;
  private expoPushToken: string | null = null;

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  async requestPermissions(): Promise<boolean> {
    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        console.log('Failed to get push token for push notification!');
        return false;
      }
      
      return true;
    } else {
      console.log('Must use physical device for Push Notifications');
      return false;
    }
  }

  async registerForPushNotifications(): Promise<string | null> {
    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) return null;

      const token = await Notifications.getExpoPushTokenAsync({
        projectId: 'your-expo-project-id', // Replace with your Expo project ID
      });

      this.expoPushToken = token.data;
      console.log('Expo push token:', this.expoPushToken);

      if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
        });
      }

      return this.expoPushToken;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return null;
    }
  }

  async scheduleDailyNotification(): Promise<void> {
    try {
      // Cancel any existing daily notifications
      await Notifications.cancelAllScheduledNotificationsAsync();

      // Schedule daily notification at 7 AM
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "Your Daily Mission is Ready! 🌟",
          body: "Time to step outside and complete your adventure.",
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: {
          hour: 7,
          minute: 0,
          repeats: true,
        },
      });

      console.log('Daily notification scheduled for 7 AM');
    } catch (error) {
      console.error('Error scheduling daily notification:', error);
    }
  }

  async scheduleStreakNotification(streakCount: number): Promise<void> {
    try {
      const messages = {
        3: "🔥 3-day streak! You're building a great habit!",
        7: "🎉 Week streak! You're amazing!",
        14: "🌟 Two weeks strong! You're unstoppable!",
        30: "🏆 Month streak! You're a legend!",
        100: "👑 Century club! You're absolutely incredible!",
      };

      const message = messages[streakCount as keyof typeof messages];
      if (!message) return;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "Streak Milestone! 🎊",
          body: message,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      console.error('Error scheduling streak notification:', error);
    }
  }

  async sendLocalNotification(title: string, body: string): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: 'default',
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      console.error('Error sending local notification:', error);
    }
  }

  async cancelAllNotifications(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  getExpoPushToken(): string | null {
    return this.expoPushToken;
  }
}

export const notificationService = NotificationService.getInstance(); 