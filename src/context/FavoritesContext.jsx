// FavoritesContext — developed by Prince Korankye Akonno
import { useState, useEffect, useCallback } from 'react';
import { FavoritesContext } from './favorites-context';
import { useAuth } from './useAuth';

// Read the persisted favorites map { [userId]: [propertyId, ...] } from
// localStorage. Each student gets their own saved list keyed by user id.
const readFavorites = () => {
  try {
    const stored = localStorage.getItem('roomigo_favorites');
    if (!stored) return {};
    const parsed = JSON.parse(stored);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const FavoritesProvider = ({ children }) => {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState(readFavorites);

  useEffect(() => {
    try {
      localStorage.setItem('roomigo_favorites', JSON.stringify(favorites));
    } catch (err) {
      console.warn('Could not persist favorites to localStorage:', err.message);
    }
  }, [favorites]);

  const userId = user?.id || null;
  const favoriteIds = userId ? (favorites[userId] || []) : [];

  const isFavorite = useCallback((propertyId) => {
    if (!userId) return false;
    return favoriteIds.includes(String(propertyId));
  }, [favoriteIds, userId]);

  // Toggles a property in the current student's saved list. Returns true when
  // the action was applied, or false when there is no logged-in user (so the
  // caller can prompt guests to sign in).
  const toggleFavorite = useCallback((propertyId) => {
    if (!userId) return false;
    const id = String(propertyId);
    setFavorites(prev => {
      const list = prev[userId] || [];
      const nextList = list.includes(id)
        ? list.filter(x => x !== id)
        : [...list, id];
      return { ...prev, [userId]: nextList };
    });
    return true;
  }, [userId]);

  const value = {
    favoriteIds,
    favoriteCount: favoriteIds.length,
    isFavorite,
    toggleFavorite
  };

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
};
