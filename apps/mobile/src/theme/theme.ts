import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';

const lightColors = {
  primary: '#2E7D32', // Green - represents agriculture/farming
  onPrimary: '#FFFFFF',
  primaryContainer: '#A5D6A7',
  onPrimaryContainer: '#1B5E20',
  
  secondary: '#FF8F00', // Orange - represents harvest/productivity
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FFE0B2',
  onSecondaryContainer: '#E65100',
  
  tertiary: '#1976D2', // Blue - represents technology/digital
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#BBDEFB',
  onTertiaryContainer: '#0D47A1',
  
  error: '#D32F2F',
  onError: '#FFFFFF',
  errorContainer: '#FFCDD2',
  onErrorContainer: '#B71C1C',
  
  background: '#FAFAFA',
  onBackground: '#1C1B1F',
  
  surface: '#FFFFFF',
  onSurface: '#1C1B1F',
  surfaceVariant: '#F5F5F5',
  onSurfaceVariant: '#49454F',
  
  outline: '#79747E',
  outlineVariant: '#CAC4D0',
  
  shadow: '#000000',
  scrim: '#000000',
  
  inverseSurface: '#313033',
  inverseOnSurface: '#F4EFF4',
  inversePrimary: '#A5D6A7',
  
  elevation: {
    level0: 'transparent',
    level1: '#F7F2FA',
    level2: '#F1EDF7',
    level3: '#ECE6F0',
    level4: '#EAE7F0',
    level5: '#E6E0E9',
  },
  
  surfaceDisabled: '#1C1B1F1F',
  onSurfaceDisabled: '#1C1B1F61',
  backdrop: '#32283B99',
};

const darkColors = {
  primary: '#A5D6A7',
  onPrimary: '#1B5E20',
  primaryContainer: '#2E7D32',
  onPrimaryContainer: '#C8E6C9',
  
  secondary: '#FFB74D',
  onSecondary: '#E65100',
  secondaryContainer: '#FF8F00',
  onSecondaryContainer: '#FFE0B2',
  
  tertiary: '#90CAF9',
  onTertiary: '#0D47A1',
  tertiaryContainer: '#1976D2',
  onTertiaryContainer: '#E3F2FD',
  
  error: '#F48FB1',
  onError: '#B71C1C',
  errorContainer: '#D32F2F',
  onErrorContainer: '#FFCDD2',
  
  background: '#121212',
  onBackground: '#E6E1E5',
  
  surface: '#1E1E1E',
  onSurface: '#E6E1E5',
  surfaceVariant: '#2C2C2C',
  onSurfaceVariant: '#CAC4D0',
  
  outline: '#938F99',
  outlineVariant: '#49454F',
  
  shadow: '#000000',
  scrim: '#000000',
  
  inverseSurface: '#E6E1E5',
  inverseOnSurface: '#313033',
  inversePrimary: '#2E7D32',
  
  elevation: {
    level0: 'transparent',
    level1: '#252525',
    level2: '#2C2C2C',
    level3: '#333333',
    level4: '#363636',
    level5: '#3A3A3A',
  },
  
  surfaceDisabled: '#E6E1E51F',
  onSurfaceDisabled: '#E6E1E561',
  backdrop: '#32283B99',
};

export const lightTheme = {
  ...MD3LightTheme,
  colors: lightColors,
  fonts: {
    ...MD3LightTheme.fonts,
    // Custom fonts can be added here
  },
};

export const darkTheme = {
  ...MD3DarkTheme,
  colors: darkColors,
  fonts: {
    ...MD3DarkTheme.fonts,
    // Custom fonts can be added here
  },
};

// Export light theme as default for now
export const theme = lightTheme;

// Custom spacing and sizing constants
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  round: 999,
};

export const elevation = {
  sm: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.18,
    shadowRadius: 1.0,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.30,
    shadowRadius: 4.65,
    elevation: 8,
  },
};