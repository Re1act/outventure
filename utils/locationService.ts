import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

export interface HomeZone {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export class LocationService {
  /**
   * Request location permissions
   */
  static async requestPermissions(): Promise<boolean> {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('Error requesting location permissions:', error);
      return false;
    }
  }

  /**
   * Check if location permissions are granted
   */
  static async checkPermissions(): Promise<boolean> {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('Error checking location permissions:', error);
      return false;
    }
  }

  /**
   * Get current location
   */
  static async getCurrentLocation(): Promise<LocationData | null> {
    try {
      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        const granted = await this.requestPermissions();
        if (!granted) {
          throw new Error('Location permission denied');
        }
      }

      console.log('LocationService: Requesting fresh GPS location...');
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 0, // Force fresh location
        distanceInterval: 0, // Force fresh location
        mayShowUserSettingsDialog: true,
      });

      const locationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy || 0,
        timestamp: location.timestamp,
      };

      console.log('LocationService: Fresh GPS location obtained:', locationData);
      return locationData;
    } catch (error) {
      console.error('Error getting current location:', error);
      return null;
    }
  }

  /**
   * Save home zone to local storage
   */
  static async saveHomeZone(homeZone: HomeZone): Promise<void> {
    try {
      await AsyncStorage.setItem('homeZone', JSON.stringify(homeZone));
    } catch (error) {
      console.error('Error saving home zone:', error);
      throw error;
    }
  }

  /**
   * Get home zone from local storage
   */
  static async getHomeZone(): Promise<HomeZone | null> {
    try {
      const stored = await AsyncStorage.getItem('homeZone');
      console.log('LocationService: Retrieved from AsyncStorage:', stored);
      const parsed = stored ? JSON.parse(stored) : null;
      console.log('LocationService: Parsed home zone:', parsed);
      return parsed;
    } catch (error) {
      console.error('Error getting home zone:', error);
      return null;
    }
  }

  /**
   * Check if home zone is set up
   */
  static async isHomeZoneSet(): Promise<boolean> {
    const homeZone = await this.getHomeZone();
    console.log('LocationService: isHomeZoneSet result:', homeZone !== null);
    return homeZone !== null;
  }

  /**
   * Calculate distance between two coordinates in meters
   */
  static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Check if user is outside their home zone (10+ meters away)
   */
  static async isOutsideHomeZone(currentLocation: LocationData): Promise<boolean> {
    const homeZone = await this.getHomeZone();
    console.log('LocationService: isOutsideHomeZone - homeZone:', homeZone);
    console.log('LocationService: isOutsideHomeZone - currentLocation:', currentLocation);
    
    if (!homeZone) return false;
    
    const distance = this.calculateDistance(
      currentLocation.latitude,
      currentLocation.longitude,
      homeZone.latitude,
      homeZone.longitude
    );
    
    console.log('LocationService: isOutsideHomeZone - calculated distance:', distance);
    
    // Must be at least 10 meters away from home zone
    return distance > 10;
  }

  /**
   * Get distance from home zone in meters
   */
  static async getDistanceFromHome(currentLocation: LocationData): Promise<number> {
    const homeZone = await this.getHomeZone();
    console.log('LocationService: getDistanceFromHome - homeZone:', homeZone);
    console.log('LocationService: getDistanceFromHome - currentLocation:', currentLocation);
    
    if (!homeZone) return 0;

    const distance = this.calculateDistance(
      currentLocation.latitude,
      currentLocation.longitude,
      homeZone.latitude,
      homeZone.longitude
    );
    
    console.log('LocationService: getDistanceFromHome - calculated distance:', distance);
    return distance;
  }
} 