// FavoritesContext — developed by Prince Korankye Akonno
// Each student's saved-hostels wishlist persists in Postgres (public.favorites)
// keyed by their Supabase user id. RLS keeps every user to their own rows, so
// the list survives reloads, cache clears and device changes.
import { useState, useEffect, useCallback } from 'react';
import { FavoritesContext } from './favorites-context';
import { useAuth } from './useAuth';
import { supabase } from '../integrations/supabase/client';

export const FavoritesProvider = ({ children }) => {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState([]);

  // Load the logged-in student's saved property ids.
  useEffect(() => {
    if (!user) {
      setFavoriteIds([]);
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from('favorites')
        .select('property_id')
        .eq('user_id', user.id);
      if (!error && data) setFavoriteIds(data.map(r => String(r.property_id)));
    })();
  }, [user]);

  const isFavorite = useCallback((propertyId) => favoriteIds.includes(String(propertyId)), [favoriteIds]);

  // Toggles a property in the current student's saved list. Returns true when
  // the action was applied, or false when there is no logged-in user (so the
  // caller can prompt guests to sign in).
  const toggleFavorite = useCallback(async (propertyId) => {
    if (!user) return false;
    const id = String(propertyId);
    const currentlySaved = favoriteIds.includes(id);
    if (currentlySaved) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('property_id', id);
      if (error) return false;
      setFavoriteIds(prev => prev.filter(x => x !== id));
    } else {
      const { error } = await supabase
        .from('favorites')
        .insert({ user_id: user.id, property_id: id });
      if (error) return false;
      setFavoriteIds(prev => [...prev, id]);
    }
    return true;
  }, [user, favoriteIds]);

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
