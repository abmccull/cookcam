import { Animated } from "react-native";
import type { AppNavigation, AppRoute } from "../types/navigation";
/**
 * CookMode Types and Interfaces
 * Shared types for cooking mode functionality
 */

export interface CookingStep {
  id: number;
  instruction: string;
  duration?: number; // in seconds
  completed: boolean;
  tips?: string;
  temperature?: string;
  time?: number; // in minutes
}

export interface CookModeScreenProps {
  navigation: AppNavigation;
  route: AppRoute;
}

export interface Recipe {
  id?: string;
  title?: string;
  instructions?: Array<string | { step?: number; instruction?: string; time?: number; tips?: string; temperature?: string }>;
  ingredients?: Array<string | { amount?: string; unit?: string; name?: string }>;
  isGenerated?: boolean;
}

export interface CookingTip {
  emoji: string;
  tip: string;
}

export interface CookModeHeaderProps {
  onBack: () => void;
  recipeTitle?: string;
  currentStepData?: CookingStep;
  timeRemaining: number;
  isPlaying: boolean;
  voiceEnabled: boolean;
  onPlayPause: () => void;
  onToggleVoice: () => void;
  formatTime: (_seconds: number) => string;
}

export interface ProgressSectionProps {
  currentStep: number;
  totalSteps: number;
  completedSteps: number;
  progress: number;
  progressAnim: Animated.Value;
}

export interface StepCardProps {
  currentStepData?: CookingStep;
  currentStep: number;
  totalSteps: number;
  stepTranslateX: Animated.Value;
  onShowIngredients: () => void;
  onShowAllSteps: () => void;
  nextStepPreview?: string;
}

export interface NavigationControlsProps {
  currentStep: number;
  totalSteps: number;
  currentStepData?: CookingStep;
  cookingTip?: CookingTip;
  onPrevious: () => void;
  onNext: () => void;
  onComplete: () => void;
  potentialXP: number;
}

export interface IngredientsModalProps {
  visible: boolean;
  ingredients?: Array<string | { amount?: string; unit?: string; name?: string }>;
  onClose: () => void;
}

export interface AllStepsModalProps {
  visible: boolean;
  steps: CookingStep[];
  currentStep: number;
  onClose: () => void;
  onStepSelect: (_stepIndex: number) => void;
}
