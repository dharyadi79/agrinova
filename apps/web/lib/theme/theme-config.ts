export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  neutral: string;
  background: string;
  foreground: string;
  muted: string;
  border: string;
}

export interface ThemeConfig {
  id: string;
  name: string;
  description: string;
  colors: {
    light: ThemeColors;
    dark: ThemeColors;
  };
  preview: {
    primary: string;
    secondary: string;
    accent: string;
  };
}

// Agricultural-themed color schemes for AgrInova
export const THEME_CONFIGS: Record<string, ThemeConfig> = {
  emerald: {
    id: 'emerald',
    name: 'Palm Green',
    description: 'Fresh green inspired by palm fronds',
    colors: {
      light: {
        primary: '142.1 76.2% 36.3%', // emerald-600
        secondary: '210 40% 98%',
        accent: '210 40% 98%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '142.1 70.6% 45.3%', // emerald-500 for dark
        secondary: '217.2 32.6% 17.5%',
        accent: '217.2 32.6% 17.5%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#16a34a',
      secondary: '#f8fafc',
      accent: '#f1f5f9',
    },
  },
  sky: {
    id: 'sky',
    name: 'Clear Sky',
    description: 'Blue tones inspired by clear tropical skies',
    colors: {
      light: {
        primary: '200.4 98% 39.4%', // sky-500
        secondary: '210 40% 98%',
        accent: '204 100% 97.1%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '200.4 98% 39.4%', // sky-500
        secondary: '217.2 32.6% 17.5%',
        accent: '215.3 25% 26.7%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#0ea5e9',
      secondary: '#f8fafc',
      accent: '#e0f2fe',
    },
  },
  earth: {
    id: 'earth',
    name: 'Earth Tone',
    description: 'Warm browns and oranges like fertile soil',
    colors: {
      light: {
        primary: '25 95% 53%', // orange-500
        secondary: '210 40% 98%',
        accent: '33 100% 96.5%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '25 95% 53%', // orange-500
        secondary: '217.2 32.6% 17.5%',
        accent: '20.5 90.2% 48.2%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#f97316',
      secondary: '#f8fafc',
      accent: '#fed7aa',
    },
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset',
    description: 'Warm reds and oranges like tropical sunsets',
    colors: {
      light: {
        primary: '0 84.2% 60.2%', // red-500
        secondary: '210 40% 98%',
        accent: '0 100% 97%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '0 84.2% 60.2%', // red-500
        secondary: '217.2 32.6% 17.5%',
        accent: '0 62.8% 30.6%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#ef4444',
      secondary: '#f8fafc',
      accent: '#fef2f2',
    },
  },
  violet: {
    id: 'violet',
    name: 'Tropical Violet',
    description: 'Purple tones inspired by tropical flowers',
    colors: {
      light: {
        primary: '258.3 89.5% 58.4%', // violet-500
        secondary: '210 40% 98%',
        accent: '270 100% 98%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '258.3 89.5% 58.4%', // violet-500
        secondary: '217.2 32.6% 17.5%',
        accent: '255.1 91.7% 76.3%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#8b5cf6',
      secondary: '#f8fafc',
      accent: '#f3e8ff',
    },
  },
  teal: {
    id: 'teal',
    name: 'Ocean Teal',
    description: 'Teal blues like ocean depths',
    colors: {
      light: {
        primary: '173 80.4% 40%', // teal-600
        secondary: '210 40% 98%',
        accent: '180 100% 97%',
        neutral: '215.4 16.3% 46.9%',
        background: '0 0% 100%',
        foreground: '222.2 84% 4.9%',
        muted: '210 40% 98%',
        border: '214.3 31.8% 91.4%',
      },
      dark: {
        primary: '172.2 66% 50.4%', // teal-500
        secondary: '217.2 32.6% 17.5%',
        accent: '175 84% 32%',
        neutral: '215 20.2% 65.1%',
        background: '222.2 84% 4.9%',
        foreground: '210 40% 98%',
        muted: '217.2 32.6% 17.5%',
        border: '217.2 32.6% 17.5%',
      },
    },
    preview: {
      primary: '#0d9488',
      secondary: '#f8fafc',
      accent: '#ccfbf1',
    },
  },
};

export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorScheme = keyof typeof THEME_CONFIGS;

export interface AppearanceSettings {
  mode: ThemeMode;
  colorScheme: ColorScheme;
  fontSize: 'small' | 'medium' | 'large';
  density: 'compact' | 'comfortable' | 'spacious';
  borderRadius: 'none' | 'small' | 'medium' | 'large';
  reducedMotion: boolean;
  sidebarBehavior: 'auto' | 'expanded' | 'collapsed';
  animations: boolean;
  compactMode: boolean;
}

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  mode: 'system',
  colorScheme: 'emerald',
  fontSize: 'medium',
  density: 'comfortable',
  borderRadius: 'medium',
  reducedMotion: false,
  sidebarBehavior: 'auto',
  animations: true,
  compactMode: false,
};

export const FONT_SIZE_CONFIG = {
  small: {
    name: 'Small',
    value: '14px',
    className: 'text-sm',
    preview: 'Aa',
  },
  medium: {
    name: 'Medium',
    value: '16px',
    className: 'text-base',
    preview: 'Aa',
  },
  large: {
    name: 'Large',
    value: '18px',
    className: 'text-lg',
    preview: 'Aa',
  },
};

export const DENSITY_CONFIG = {
  compact: {
    name: 'Compact',
    description: 'More content in less space',
    spacing: 'tight',
    padding: 'p-2',
  },
  comfortable: {
    name: 'Comfortable',
    description: 'Balanced spacing',
    spacing: 'normal',
    padding: 'p-4',
  },
  spacious: {
    name: 'Spacious',
    description: 'Extra breathing room',
    spacing: 'loose',
    padding: 'p-6',
  },
};

export const BORDER_RADIUS_CONFIG = {
  none: {
    name: 'None',
    value: '0px',
    className: 'rounded-none',
    preview: '⬜',
  },
  small: {
    name: 'Small',
    value: '4px',
    className: 'rounded-sm',
    preview: '▢',
  },
  medium: {
    name: 'Medium',
    value: '8px',
    className: 'rounded-md',
    preview: '◾',
  },
  large: {
    name: 'Large',
    value: '12px',
    className: 'rounded-lg',
    preview: '●',
  },
};

// Helper function to generate CSS variables from theme config
export function generateThemeVariables(
  colorScheme: ColorScheme,
  mode: 'light' | 'dark'
): Record<string, string> {
  const theme = THEME_CONFIGS[colorScheme];
  if (!theme) return {};

  const colors = theme.colors[mode];
  
  return {
    '--primary': colors.primary,
    '--primary-foreground': mode === 'light' ? '355.7 100% 97.3%' : '144.9 80.4% 10%',
    '--secondary': colors.secondary,
    '--secondary-foreground': colors.foreground,
    '--accent': colors.accent,
    '--accent-foreground': colors.foreground,
    '--muted': colors.muted,
    '--muted-foreground': colors.neutral,
    '--background': colors.background,
    '--foreground': colors.foreground,
    '--border': colors.border,
    '--input': colors.border,
    '--ring': colors.primary,
    '--ring-offset-background': colors.background,
    '--ring-offset-width': '2px',
    '--card': colors.background,
    '--card-foreground': colors.foreground,
    '--popover': colors.background,
    '--popover-foreground': colors.foreground,
    '--destructive': '0 84.2% 60.2%',
    '--destructive-foreground': mode === 'light' ? '210 40% 98%' : '0 0% 98%',
    
    // Add sidebar specific variables
    '--sidebar-background': mode === 'light' ? '0 0% 98%' : '240 5.9% 10%',
    '--sidebar-foreground': mode === 'light' ? '240 5.3% 26.1%' : '240 4.8% 95.9%',
    '--sidebar-primary': mode === 'light' ? '240 5.9% 10%' : '224.3 76.3% 48%',
    '--sidebar-primary-foreground': mode === 'light' ? '0 0% 98%' : '0 0% 100%',
    '--sidebar-accent': mode === 'light' ? '240 4.8% 95.9%' : '240 3.7% 15.9%',
    '--sidebar-accent-foreground': mode === 'light' ? '240 5.9% 10%' : '240 4.8% 95.9%',
    '--sidebar-border': mode === 'light' ? '220 13% 91%' : '240 3.7% 15.9%',
    '--sidebar-ring': '217.2 91.2% 59.8%',
  };
}

// Helper to get system theme preference
export function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Storage keys
export const STORAGE_KEYS = {
  APPEARANCE_SETTINGS: 'agrinova-appearance-settings',
  THEME_MODE: 'agrinova-theme-mode',
  COLOR_SCHEME: 'agrinova-color-scheme',
} as const;