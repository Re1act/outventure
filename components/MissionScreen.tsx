import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  Animated,
} from 'react-native';
import { missionService } from '../utils/missionService';
import { Mission, DailyMissions, UserProgress } from '../utils/apiService';
import { colors, spacing, borderRadius, typography, shadows, animations } from '../utils/theme';
import { apiService } from '../utils/apiService';

interface MissionScreenProps {
  userId: string;
}

export default function MissionScreen({ userId }: MissionScreenProps) {
  const [missions, setMissions] = useState<DailyMissions | null>(null);
  const [userProgress, setUserProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [completingMission, setCompletingMission] = useState<string | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    loadData();
    setupNotifications();
    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: animations.normal,
      useNativeDriver: true,
    }).start();
  }, [userId]);

  const testConnection = async () => {
    try {
      console.log('🔍 DEBUG: Testing connection...');
      
      // First test ping
      const pingResult = await apiService.ping();
      console.log('🔍 DEBUG: Ping result:', pingResult);
      
      if (!pingResult) {
        Alert.alert('Connection Test', '❌ Server not reachable. Check if FastAPI is running and IP is correct.');
        return;
      }
      
      // Then test full connection
      const result = await apiService.testConnection();
      console.log('🔍 DEBUG: Connection test successful:', result);
      Alert.alert('Connection Test', '✅ Connection successful!');
    } catch (error) {
      console.log('🔍 DEBUG: Connection test failed:', error);
      Alert.alert('Connection Test', `❌ Connection failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const setupNotifications = async () => {
    await missionService.setupNotifications();
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [missionsData, progressData] = await Promise.all([
        missionService.getDailyMissions(userId),
        missionService.getUserProgress(userId),
      ]);
      setMissions(missionsData);
      setUserProgress(progressData);
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load missions. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleMissionComplete = async (mission: Mission) => {
    setCompletingMission(mission.id);
    
    try {
      const result = await missionService.completeMission(userId, mission.id, mission);
      
      if (result.success) {
        Alert.alert(
          'Mission Completed! 🎉',
          `${result.message}\n\nCurrent Streak: ${result.streak} days\nBest Streak: ${result.bestStreak} days`,
          [{ text: 'Awesome!', onPress: () => loadData() }]
        );
      } else {
        Alert.alert('Mission Failed', result.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to complete mission. Please try again.');
    } finally {
      setCompletingMission(null);
    }
  };

  const renderMissionCard = (mission: Mission, difficulty: string) => {
    const isCompleting = completingMission === mission.id;
    const isCompleted = mission.is_completed || false;
    const difficultyColor = missionService.getDifficultyColor(mission.difficulty_level);
    const categoryEmoji = missionService.getCategoryEmoji(mission.category);

    return (
      <Animated.View 
        key={mission.id} 
        style={[
          styles.missionCard,
          isCompleted && styles.completedMissionCard,
          { opacity: fadeAnim }
        ]}
      >
        <View style={styles.missionHeader}>
          <View style={styles.difficultyContainer}>
            <View style={[styles.difficultyBadge, { backgroundColor: difficultyColor }]}>
              <Text style={styles.difficultyText}>{difficulty}</Text>
            </View>
            <Text style={styles.categoryEmoji}>{categoryEmoji}</Text>
            {isCompleted && (
              <View style={styles.completedBadge}>
                <Text style={styles.completedBadgeText}>✓ Completed</Text>
              </View>
            )}
          </View>
          <Text style={styles.estimatedTime}>~{mission.estimated_duration_minutes}m</Text>
        </View>

        <Text style={styles.missionTitle}>{mission.title}</Text>
        <Text style={styles.missionDescription}>{mission.description}</Text>

        <TouchableOpacity
          style={[
            styles.completeButton,
            isCompleting && styles.completingButton,
            isCompleted && styles.completedButton,
          ]}
          onPress={() => handleMissionComplete(mission)}
          disabled={isCompleting || isCompleted}
          activeOpacity={0.8}
        >
          {isCompleting ? (
            <ActivityIndicator color={colors.surface} size="small" />
          ) : isCompleted ? (
            <Text style={styles.completedButtonText}>Completed! 🎉</Text>
          ) : (
            <Text style={styles.completeButtonText}>I Did It! 🎯</Text>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const renderStreakSection = () => {
    if (!userProgress) return null;

    return (
      <Animated.View style={[styles.streakSection, { opacity: fadeAnim }]}>
        <Text style={styles.streakTitle}>Your Progress</Text>
        <View style={styles.streakContainer}>
          <View style={styles.streakItem}>
            <Text style={styles.streakNumber}>{userProgress.current_streak}</Text>
            <Text style={styles.streakLabel}>Current Streak</Text>
          </View>
          <View style={styles.streakDivider} />
          <View style={styles.streakItem}>
            <Text style={styles.streakNumber}>{userProgress.best_streak}</Text>
            <Text style={styles.streakLabel}>Best Streak</Text>
          </View>
          <View style={styles.streakDivider} />
          <View style={styles.streakItem}>
            <Text style={styles.streakNumber}>{userProgress.total_missions_completed}</Text>
            <Text style={styles.streakLabel}>Total Missions</Text>
          </View>
        </View>
      </Animated.View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your missions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Today's Missions 🌟</Text>
          <TouchableOpacity style={styles.testButton} onPress={testConnection}>
            <Text style={styles.testButtonText}>Test Connection</Text>
          </TouchableOpacity>
        </View>

        {renderStreakSection()}

        <View style={styles.missionsContainer}>
          {missions && (
            <>
              {missions.easy_mission && renderMissionCard(missions.easy_mission, 'Easy')}
              {missions.medium_mission && renderMissionCard(missions.medium_mission, 'Medium')}
              {missions.hard_mission && renderMissionCard(missions.hard_mission, 'Hard')}
            </>
          )}
        </View>

        <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
          <Text style={styles.footerText}>
            🌟 Remember: You need to be at least 10 meters from your home zone to complete missions!
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    ...typography.body,
    color: colors.textSecondary,
  },
  header: {
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSecondary,
  },
  headerTitle: {
    ...typography.h1,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  headerSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  streakSection: {
    padding: spacing.xl,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  streakTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  streakContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  streakItem: {
    alignItems: 'center',
    flex: 1,
  },
  streakNumber: {
    ...typography.h1,
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  streakLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  streakDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.surfaceSecondary,
  },
  missionsContainer: {
    padding: spacing.xl,
  },
  missionCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  completedMissionCard: {
    opacity: 0.7,
    backgroundColor: colors.surfaceSecondary,
  },
  missionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  difficultyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  difficultyBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    marginRight: spacing.sm,
  },
  difficultyText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  categoryEmoji: {
    fontSize: 20,
  },
  completedBadge: {
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginLeft: spacing.sm,
  },
  completedBadgeText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  estimatedTime: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  missionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  missionDescription: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  completeButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    ...shadows.button,
  },
  completingButton: {
    backgroundColor: colors.textTertiary,
  },
  completedButton: {
    backgroundColor: colors.textTertiary,
    opacity: 0.7,
  },
  completeButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '600' as const,
  },
  completedButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '600' as const,
  },
  footer: {
    padding: spacing.xl,
    backgroundColor: colors.surface,
    marginTop: spacing.sm,
  },
  footerText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  testButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  testButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '600' as const,
  },
}); 