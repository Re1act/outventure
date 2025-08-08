import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { LocationService } from '../utils/locationService';
import { colors, spacing, borderRadius, typography, shadows } from '../utils/theme';

interface HomeZoneSetupProps {
  onComplete: () => void;
  isUpdate?: boolean;
}

export default function HomeZoneSetup({ onComplete, isUpdate = false }: HomeZoneSetupProps) {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'intro' | 'permission' | 'location'>('intro');

  useEffect(() => {
    if (!isUpdate) {
      checkHomeZoneStatus();
    }
  }, [isUpdate]);

  const checkHomeZoneStatus = async () => {
    const isSet = await LocationService.isHomeZoneSet();
    if (isSet) {
      onComplete();
    }
  };

  const handleStartSetup = () => {
    setStep('permission');
    requestLocationPermission();
  };

  const requestLocationPermission = async () => {
    setLoading(true);
    try {
      const granted = await LocationService.requestPermissions();
      if (granted) {
        setStep('location');
        getCurrentLocation();
      } else {
        Alert.alert(
          'Location Permission Required',
          'Outventure needs location access to detect when you step outside your home to complete missions. Please enable location permissions in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Try Again', onPress: () => setStep('intro') }
          ]
        );
        setStep('intro');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request location permission. Please try again.');
      setStep('intro');
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = async () => {
    setLoading(true);
    console.log('HomeZoneSetup: Starting to get current location...');
    try {
      const currentLocation = await LocationService.getCurrentLocation();
      console.log('HomeZoneSetup: Got location:', currentLocation);
      if (currentLocation) {
        const homeZone = {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          radiusMeters: 10,
        };

        console.log('HomeZoneSetup: Saving home zone:', homeZone);
        await LocationService.saveHomeZone(homeZone);
        console.log('HomeZoneSetup: Home zone saved successfully');

        const successMessage = isUpdate
          ? 'Your home zone has been updated successfully!'
          : 'Your home zone has been set up successfully. Outventure will now detect when you step outside to complete missions.';

        console.log('HomeZoneSetup: Showing success alert');
        Alert.alert(
          isUpdate ? 'Home Zone Updated! 🏠' : 'Home Zone Set! 🏠',
          successMessage,
          [{ text: 'Done', onPress: () => {
            console.log('HomeZoneSetup: Done button pressed, calling onComplete');
            setLoading(false);
            onComplete();
          }}]
        );
      } else {
        console.log('HomeZoneSetup: Failed to get location');
        Alert.alert(
          'Location Error',
          'We couldn\'t get your current location. Please make sure you\'re in an area with good GPS signal and try again.',
          [{ text: 'Try Again', onPress: () => {
            setLoading(false);
            setStep('intro');
          }}]
        );
      }
    } catch (error) {
      console.log('HomeZoneSetup: Error getting location:', error);
      Alert.alert(
        'Location Error',
        'We couldn\'t get your current location. Please try again.',
        [{ text: 'Try Again', onPress: () => {
          setLoading(false);
          setStep('intro');
        }}]
      );
    }
  };

  const renderIntro = () => (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>🏠</Text>
          <Text style={styles.title}>
            {isUpdate ? 'Update Home Zone' : 'Welcome to Outventure! 🌟'}
          </Text>
          <Text style={styles.subtitle}>
            {isUpdate ? 'Set your new home location' : 'Let\'s set up your home zone'}
          </Text>
        </View>

        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>
            {isUpdate
              ? 'We\'ll use your current location as your new home zone. This helps us verify when you\'ve actually stepped outside to complete missions.'
              : 'To help you get outside, we need to know where your home is. This helps us verify when you\'ve actually stepped outside to complete missions.'
            }
          </Text>

          <Text style={styles.infoText}>
            Don't worry - your location stays private and is only stored on your device.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleStartSetup}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {isUpdate ? 'Update Home Zone' : 'Set Up Home Zone'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderPermission = () => (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>📍</Text>
          <Text style={styles.title}>Location Permission</Text>
          <Text style={styles.subtitle}>
            We need your location to {isUpdate ? 'update' : 'set up'} your home zone
          </Text>
        </View>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Requesting permission...</Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderLocation = () => (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>🌍</Text>
          <Text style={styles.title}>
            {isUpdate ? 'Updating Your Home Zone' : 'Setting Up Your Home Zone'}
          </Text>
          <Text style={styles.subtitle}>Please wait while we get your current location</Text>
        </View>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Getting your location...</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {step === 'intro' && renderIntro()}
      {step === 'permission' && renderPermission()}
      {step === 'location' && renderLocation()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  infoContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.xxl,
    ...shadows.card,
  },
  infoText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: 24,
  },
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.md,
    minWidth: 200,
    alignItems: 'center',
    ...shadows.button,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.surface,
    fontSize: 18,
    fontWeight: '600' as const,
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    ...typography.body,
    color: colors.textSecondary,
  },
}); 