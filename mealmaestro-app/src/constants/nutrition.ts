export type MacroKey = 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g';

type ThemeLike = {
  info: string;
  warning: string;
  error: string;
  success: string;
};

export const getMacroColor = (theme: ThemeLike, macro: MacroKey): string => {
  switch (macro) {
    case 'protein_g':
      return theme.info;
    case 'carbs_g':
      return theme.warning;
    case 'fat_g':
      return theme.error;
    case 'fiber_g':
      return theme.success;
    default:
      return theme.info;
  }
};
