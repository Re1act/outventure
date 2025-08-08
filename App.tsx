import 'react-native-url-polyfill/auto'
import { useState, useEffect } from 'react'
import { supabase } from './auth/supabase'
import Auth from './components/Auth'
import HomeZoneSetup from './components/HomeZoneSetup'
import MissionScreen from './components/MissionScreen'
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native'
import { Session } from '@supabase/supabase-js'
import * as Linking from 'expo-linking'
import { LocationService } from './utils/locationService'
import { colors, spacing, borderRadius, typography, shadows } from './utils/theme'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [homeZoneSet, setHomeZoneSet] = useState<boolean | null>(null)
  const [showHomeZoneUpdate, setShowHomeZoneUpdate] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })

    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    // Handle deep links for email confirmation
    const handleDeepLink = (url: string) => {
      if (url.includes('access_token') || url.includes('refresh_token')) {
        const parsed = Linking.parse(url)
        const access_token = parsed.queryParams?.access_token as string
        const refresh_token = parsed.queryParams?.refresh_token as string

        if (access_token) {
          supabase.auth.setSession({
            access_token,
            refresh_token,
          })
        }
      }
    }

    // Listen for incoming links
    const subscription = Linking.addEventListener('url', ({ url }: { url: string }) => {
      handleDeepLink(url)
    })

    // Handle initial URL if app was opened via deep link
    Linking.getInitialURL().then((url: string | null) => {
      if (url) {
        handleDeepLink(url)
      }
    })

    return () => {
      subscription?.remove()
    }
  }, [])

  useEffect(() => {
    if (session && session.user) {
      checkHomeZoneStatus()
    }
  }, [session])

  const checkHomeZoneStatus = async () => {
    const isSet = await LocationService.isHomeZoneSet()
    setHomeZoneSet(isSet)
  }

  const handleHomeZoneComplete = () => {
    console.log('App: handleHomeZoneComplete called')
    setHomeZoneSet(true)
    setShowHomeZoneUpdate(false)
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    setHomeZoneSet(null)
    setShowHomeZoneUpdate(false)
  }

  const handleUpdateHomeZone = () => {
    setShowHomeZoneUpdate(true)
  }

  // Show auth screen if not logged in
  if (!session || !session.user) {
    return <Auth />
  }

  // Show home zone setup if logged in but home zone not set
  if (homeZoneSet === false) {
    return <HomeZoneSetup onComplete={handleHomeZoneComplete} />
  }

  // Show home zone update if user wants to update
  if (showHomeZoneUpdate) {
    return <HomeZoneSetup onComplete={handleHomeZoneComplete} isUpdate={true} />
  }

  // Show main app with missions if logged in and home zone is set
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.welcomeText}>
            Welcome back! 🌿
          </Text>
          <Text style={styles.userEmail}>
            {session.user.email}
          </Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={handleUpdateHomeZone}
          >
            <Text style={styles.headerButtonText}>Update Home Zone</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerButton, styles.signOutButton]}
            onPress={handleSignOut}
          >
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      <MissionScreen userId={session.user.id} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceSecondary,
  },
  headerContent: {
    marginBottom: spacing.md,
  },
  welcomeText: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  userEmail: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  headerButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    flex: 0.48,
    alignItems: 'center',
    ...shadows.button,
  },
  headerButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  signOutButton: {
    backgroundColor: colors.error,
  },
  signOutButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '600' as const,
  },
});