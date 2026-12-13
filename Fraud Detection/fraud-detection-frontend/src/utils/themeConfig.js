// Comprehensive Theme Configuration
export const themeConfig = {
  // Dark Theme Colors
  dark: {
    primary: {
      bg: '#121212',
      secondary: '#1E1E1E',
      tertiary: '#2A2A2A'
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#B3B3B3',
      muted: '#808080'
    },
    accent: {
      primary: '#BB86FC',
      hover: '#03DAC6',
      secondary: '#9C27B0'
    },
    utility: {
      border: '#2C2C2C',
      error: '#CF6679',
      success: '#4CAF50',
      warning: '#FFA000',
      info: '#2196F3'
    },
    shadows: {
      soft: '0 4px 20px rgba(0, 0, 0, 0.3)',
      medium: '0 8px 32px rgba(0, 0, 0, 0.4)',
      strong: '0 12px 40px rgba(0, 0, 0, 0.6)',
      input: '0 0 0 2px rgba(187, 134, 252, 0.2)'
    },
    gradients: {
      primary: 'linear-gradient(135deg, #BB86FC, #03DAC6)',
      secondary: 'linear-gradient(135deg, #1E1E1E, #2A2A2A)',
      card: 'linear-gradient(135deg, #1E1E1E, #2A2A2A)'
    }
  },
  
  // Light Theme Colors
  light: {
    primary: {
      bg: '#FFFFFF',
      secondary: '#F8F9FA',
      tertiary: '#E9ECEF'
    },
    text: {
      primary: '#212529',
      secondary: '#6C757D',
      muted: '#ADB5BD'
    },
    accent: {
      primary: '#0D6EFD',
      hover: '#0B5ED7',
      secondary: '#6F42C1'
    },
    utility: {
      border: '#DEE2E6',
      error: '#DC3545',
      success: '#198754',
      warning: '#FFC107',
      info: '#0DCAF0'
    },
    shadows: {
      soft: '0 4px 20px rgba(0, 0, 0, 0.1)',
      medium: '0 8px 32px rgba(0, 0, 0, 0.15)',
      strong: '0 12px 40px rgba(0, 0, 0, 0.2)',
      input: '0 0 0 2px rgba(13, 110, 253, 0.2)'
    },
    gradients: {
      primary: 'linear-gradient(135deg, #0D6EFD, #0B5ED7)',
      secondary: 'linear-gradient(135deg, #F8F9FA, #E9ECEF)',
      card: 'linear-gradient(135deg, #F8F9FA, #E9ECEF)'
    }
  }
};

// Theme Manager Class - Always Dark Theme
export class ThemeManager {
  constructor() {
    this.currentTheme = 'dark';
    this.init();
  }

  init() {
    // Always use dark theme
    this.setTheme('dark');
  }

  setTheme(themeName) {
    // Force dark theme regardless of parameter
    const theme = themeConfig.dark;
    
    this.currentTheme = 'dark';
    
    // Apply dark theme to CSS variables
    const root = document.documentElement;
    
    // Primary colors
    root.style.setProperty('--primary-bg', theme.primary.bg);
    root.style.setProperty('--secondary-bg', theme.primary.secondary);
    root.style.setProperty('--tertiary-bg', theme.primary.tertiary);
    
    // Text colors
    root.style.setProperty('--primary-text', theme.text.primary);
    root.style.setProperty('--secondary-text', theme.text.secondary);
    root.style.setProperty('--text-muted', theme.text.muted);
    
    // Accent colors
    root.style.setProperty('--accent-primary', theme.accent.primary);
    root.style.setProperty('--accent-hover', theme.accent.hover);
    root.style.setProperty('--accent-secondary', theme.accent.secondary);
    
    // Utility colors
    root.style.setProperty('--border-color', theme.utility.border);
    root.style.setProperty('--error-color', theme.utility.error);
    root.style.setProperty('--success-color', theme.utility.success);
    root.style.setProperty('--warning-color', theme.utility.warning);
    root.style.setProperty('--info-color', theme.utility.info);
    
    // Shadows
    root.style.setProperty('--shadow-soft', theme.shadows.soft);
    root.style.setProperty('--shadow-medium', theme.shadows.medium);
    root.style.setProperty('--shadow-strong', theme.shadows.strong);
    root.style.setProperty('--input-shadow', theme.shadows.input);
    
    // Gradients
    root.style.setProperty('--primary-gradient', theme.gradients.primary);
    root.style.setProperty('--secondary-gradient', theme.gradients.secondary);
    root.style.setProperty('--card-gradient', theme.gradients.card);
    
    // Update body styles
    document.body.style.backgroundColor = theme.primary.bg;
    document.body.style.color = theme.text.primary;
    
    // Save preference as dark
    localStorage.setItem('theme', 'dark');
    
    // Dispatch theme change event
    window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: 'dark' } }));
  }

  toggleTheme() {
    // Always return dark theme
    return 'dark';
  }

  getCurrentTheme() {
    return 'dark';
  }

  isDark() {
    return true;
  }

  isLight() {
    return false;
  }
}

// Create global theme manager instance
export const themeManager = new ThemeManager();

// Utility functions for theme-aware styling - Always Dark Theme
export const getThemeColor = (colorType, variant = 'primary') => {
  return themeConfig.dark[colorType][variant];
};

export const getThemeShadow = (shadowType = 'medium') => {
  return themeConfig.dark.shadows[shadowType];
};

export const getThemeGradient = (gradientType = 'primary') => {
  return themeConfig.dark.gradients[gradientType];
};

// CSS-in-JS helper for theme-aware styles - Always Dark Theme
export const createThemedStyles = (styles) => {
  return {
    ...styles,
    '--theme-primary-bg': 'var(--primary-bg)',
    '--theme-secondary-bg': 'var(--secondary-bg)',
    '--theme-accent-primary': 'var(--accent-primary)',
    '--theme-text-primary': 'var(--primary-text)',
    '--theme-border-color': 'var(--border-color)'
  };
};

// Export default theme manager
export default themeManager;
