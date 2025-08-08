// Nature-Inspired Calm Color Scheme
export const colors = {
  // Primary Colors
  primary: '#4A90E2', // Sky blue - calming, trustworthy
  secondary: '#7ED321', // Fresh grass - growth, nature
  accent: '#F5A623', // Sunset - warmth, energy
  
  // Background Colors
  background: '#F8F9FA', // Light gray - clean, minimal
  surface: '#FFFFFF', // White for cards
  surfaceSecondary: '#F0F2F5', // Slightly darker for sections
  
  // Text Colors
  textPrimary: '#2C3E50', // Dark blue-gray - readable, sophisticated
  textSecondary: '#6C757D', // Medium gray for subtitles
  textTertiary: '#ADB5BD', // Light gray for captions
  
  // Status Colors
  success: '#7ED321', // Green for completed missions
  warning: '#F5A623', // Orange for medium difficulty
  error: '#E74C3C', // Red for errors (use sparingly)
  
  // Gradients
  primaryGradient: ['#4A90E2', '#357ABD'],
  secondaryGradient: ['#7ED321', '#6BC017'],
  sunsetGradient: ['#F5A623', '#F39C12'],
  
  // Shadows
  shadowLight: '0 2px 8px rgba(74, 144, 226, 0.1)',
  shadowMedium: '0 4px 16px rgba(74, 144, 226, 0.15)',
  shadowHeavy: '0 8px 32px rgba(74, 144, 226, 0.2)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  round: 50,
};

export const typography = {
  h1: {
    fontSize: 32,
    fontWeight: 'bold' as const,
    lineHeight: 40,
  },
  h2: {
    fontSize: 24,
    fontWeight: '600' as const,
    lineHeight: 32,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600' as const,
    lineHeight: 28,
  },
  body: {
    fontSize: 16,
    fontWeight: 'normal' as const,
    lineHeight: 24,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: 'normal' as const,
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: 'normal' as const,
    lineHeight: 16,
  },
};

export const shadows = {
  card: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  button: {
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
};

// Animation durations
export const animations = {
  fast: 200,
  normal: 300,
  slow: 500,
};

// Z-index values
export const zIndex = {
  base: 0,
  card: 1,
  button: 2,
  modal: 10,
  overlay: 100,
}; 