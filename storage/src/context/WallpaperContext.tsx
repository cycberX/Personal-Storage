import React, { createContext, useContext, useEffect, useState } from 'react';

export interface WallpaperPreset {
  id: string;
  name: string;
  url: string;
  thumbnail: string;
  category: 'Abstract' | 'Space' | 'Nature' | 'Minimal';
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'deep-nebula',
    name: 'Cosmic Nebula',
    category: 'Space',
    url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=300&q=70',
  },
  {
    id: 'cyber-horizon',
    name: 'Cyber Horizon',
    category: 'Abstract',
    url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=300&q=70',
  },
  {
    id: 'northern-aurora',
    name: 'Emerald Aurora',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=300&q=70',
  },
  {
    id: 'midnight-ridge',
    name: 'Midnight Mountains',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=300&q=70',
  },
  {
    id: 'minimal-studio',
    name: 'Slate Architecture',
    category: 'Minimal',
    url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=300&q=70',
  },
  {
    id: 'golden-dunes',
    name: 'Golden Desert',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=2560&q=85',
    thumbnail: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=300&q=70',
  },
];

interface WallpaperContextType {
  currentWallpaper: string;
  wallpaperName: string;
  overlayOpacity: number;
  presets: WallpaperPreset[];
  setWallpaper: (url: string, name?: string) => void;
  uploadWallpaper: (file: File) => Promise<void>;
  setOverlayOpacity: (opacity: number) => void;
  resetToDefault: () => void;
}

const STORAGE_KEY = 'bizos-wallpaper';
const OPACITY_KEY = 'bizos-wallpaper-opacity';

const WallpaperContext = createContext<WallpaperContextType | undefined>(undefined);

export const WallpaperProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentWallpaper, setCurrentWallpaper] = useState<string>(() => {
    if (typeof window === 'undefined') return WALLPAPER_PRESETS[0].url;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored || WALLPAPER_PRESETS[0].url;
    } catch {
      return WALLPAPER_PRESETS[0].url;
    }
  });

  const [wallpaperName, setWallpaperName] = useState<string>(() => {
    const match = WALLPAPER_PRESETS.find((p) => p.url === currentWallpaper);
    return match ? match.name : 'Custom Wallpaper';
  });

  const [overlayOpacity, setOverlayOpacityState] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.35;
    try {
      const stored = localStorage.getItem(OPACITY_KEY);
      return stored ? parseFloat(stored) : 0.35;
    } catch {
      return 0.35;
    }
  });

  const setWallpaper = (url: string, name?: string) => {
    setCurrentWallpaper(url);
    const found = WALLPAPER_PRESETS.find((p) => p.url === url);
    setWallpaperName(name || (found ? found.name : 'Custom Wallpaper'));
    try {
      localStorage.setItem(STORAGE_KEY, url);
    } catch {
      // ignore storage error
    }
  };

  const uploadWallpaper = (file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('Please select an image file.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          setWallpaper(result, file.name.replace(/\.[^/.]+$/, ''));
          resolve();
        } else {
          reject(new Error('Failed to read image file.'));
        }
      };
      reader.onerror = () => reject(new Error('Error reading image file.'));
      reader.readAsDataURL(file);
    });
  };

  const setOverlayOpacity = (opacity: number) => {
    const clamped = Math.min(Math.max(opacity, 0), 0.85);
    setOverlayOpacityState(clamped);
    try {
      localStorage.setItem(OPACITY_KEY, clamped.toString());
    } catch {
      // ignore
    }
  };

  const resetToDefault = () => {
    setWallpaper(WALLPAPER_PRESETS[0].url, WALLPAPER_PRESETS[0].name);
    setOverlayOpacity(0.35);
  };

  return (
    <WallpaperContext.Provider
      value={{
        currentWallpaper,
        wallpaperName,
        overlayOpacity,
        presets: WALLPAPER_PRESETS,
        setWallpaper,
        uploadWallpaper,
        setOverlayOpacity,
        resetToDefault,
      }}
    >
      {children}
    </WallpaperContext.Provider>
  );
};

export const useWallpaper = (): WallpaperContextType => {
  const context = useContext(WallpaperContext);
  if (!context) {
    throw new Error('useWallpaper must be used within a WallpaperProvider');
  }
  return context;
};
