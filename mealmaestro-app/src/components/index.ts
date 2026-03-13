/**
 * MealMaestro Components - Barrel Export
 *
 * @updated 2026-02-07 - Ajout ErrorBoundary, Typography, consolidation Skeletons
 */

// ===========================================
// CORE COMPONENTS
// ===========================================

export { default as RecipeCard } from './RecipeCard';
export { default as AnimatedButton } from './AnimatedButton';
export { default as Toast } from './Toast';
export type { ToastType } from './Toast';
export { default as ErrorBoundary } from './ErrorBoundary';
export { default as Typography } from './Typography';
export type { TypographyVariant } from './Typography';

// ===========================================
// DESIGN SYSTEM COMPONENTS
// ===========================================

export { default as GlassCard } from './GlassCard';
export { default as GradientBackground } from './GradientBackground';
export { default as GradientHeader } from './GradientHeader';
export { default as EmptyStateCard } from './EmptyStateCard';
export { default as LoadingOverlay, Skeleton, SkeletonCard } from './LoadingOverlay';
export { default as AccessibleTouchable } from './AccessibleTouchable';
export { default as CustomTabBar } from './CustomTabBar';
export { NutritionChart } from './NutritionChart';

// ===========================================
// BUSINESS COMPONENTS
// ===========================================

export { default as ImagePicker } from './ImagePicker';
export { default as ShareButton } from './ShareButton';
export { default as AIReadyPlaceholder } from './AIReadyPlaceholder';
export { default as ResponsiveGrid } from './ResponsiveGrid';
export { default as NutritionRing } from './NutritionRing';
export { default as WeeklyNutritionChart } from './WeeklyNutritionChart';
export { default as NutritionDashboard } from './NutritionDashboard';
export { default as DayNutritionSummary } from './DayNutritionSummary';
export { default as PriceInput } from './PriceInput';
export { default as BudgetProgressBar } from './BudgetProgressBar';
export { default as BudgetSummaryCard } from './BudgetSummaryCard';
export { default as ChildModeBadge } from './ChildModeBadge';

// ===========================================
// SKELETONS (specialized variants from Skeleton.tsx)
// ===========================================

export {
    default as SkeletonLegacy,
    RecipeCardSkeleton,
    ListItemSkeleton,
    PlanningDaySkeleton,
} from './Skeleton';
export { default as RecipeSelectorModal } from './RecipeSelectorModal';
export { default as ManualAddModal } from './ManualAddModal';
export { default as PlanningSlotPickerModal } from './PlanningSlotPickerModal';
export { default as AIActionModal } from './AIActionModal';
export { default as AIResultModal } from './AIResultModal';
