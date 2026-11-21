import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { WallpaperProvider } from './context/WallpaperContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import { MainLayout } from './components/layout/MainLayout';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <WallpaperProvider>
        <ToastProvider>
          <AuthProvider>
            <NavigationProvider>
              <MainLayout />
            </NavigationProvider>
          </AuthProvider>
        </ToastProvider>
      </WallpaperProvider>
    </ThemeProvider>
  );
};

export default App;
