/**
 * Design tokens for CookCam
 * Shared by style mixins and the style index.
 */

export const Colors = {
  brand: {
    primary: "#FF6B35",
    chef: "#4CAF50",
  },
  text: {
    primary: "#1A1A1A",
    secondary: "#666666",
    tertiary: "#8E8E93",
    inverse: "#FFFFFF",
    disabled: "#B0B0B0",
  },
  background: {
    primary: "#FFFFFF",
    secondary: "#F5F5F5",
    card: "#FFFFFF",
    tertiary: "#F7F7F7",
    accent: "#FFF4EE",
    overlay: "rgba(0,0,0,0.45)",
    overlayLight: "rgba(0,0,0,0.25)",
  },
  border: {
    primary: "#E0E0E0",
    focus: "#FF6B35",
  },
  status: {
    success: "#4CAF50",
    warning: "#FF9800",
    error: "#F44336",
  },
  difficulty: {
    easy: "#4CAF50",
    medium: "#FF9800",
    hard: "#F44336",
  },
  favorite: "#E91E63",
  leaderboard: "#FFD700",
  discover: "#2196F3",
} as const;

export const Typography = {
  fontSize: {
    xs: 10,
    sm: 12,
    base: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 28,
    display: 32,
  },
  fontWeight: {
    regular: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
} as const;

export const BorderRadius = {
  small: 4,
  medium: 8,
  large: 12,
  xl: 16,
  pill: 999,
} as const;

export const Shadow = {
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;
