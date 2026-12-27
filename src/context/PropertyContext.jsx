// PropertyContext — developed by Prince Korankye Akonno
// Hostel listings persist in Postgres (public.properties) as a JSONB document
// per row, and student reviews live in public.reviews. The site catalogue is
// seeded into the database; a fresh/offline database falls back to the bundled
// catalogue in src/data so browsing always works. Student reviews are blended
// into each listing's seed rating/count (same maths as the previous local
// build). RLS means only the property's owner or an admin can edit a listing;
// students can insert/update their own reviews.
import { useState, useEffect, useCallback, useMemo } from 'react';
import properties from '../data/properties';
import { additionalProperties } from '../data/additionalProperties';
import { PropertyContext } from './property-context';
import { useAuth } from './useAuth';
import { supabase } from '../integrations/supabase/client';
import makeId from '../utils/id';

const allInitial = [...properties, ...additionalProperties];

// Normalize one property: backfill room-configuration fields for listings saved
// before those features existed, using the bundled seed as the source of truth.
const normalize = (p, seed) => {
  const hasRoomTypes = Array.isArray(p.roomTypes) && p.roomTypes.length > 0;
  const hasRoomPrices = p.roomPrices && typeof p.roomPrices === 'object' && Object.keys(p.roomPrices).length > 0;
  const types = hasRoomTypes ? p.roomTypes : (seed.roomTypes || []);
  const seededAvailability = seed.roomAvailability || {};
  const rawAvailability = (p.roomAvailability && typeof p.roomAvailability === 'object')
    ? p.roomAvailability
    : { ...seededAvailability };
  const roomAvailability = {};
  types.forEach(rt => {
    const value = Number(rawAvailability[rt]);
    roomAvailability[rt] = !Number.isNaN(value) && value >= 0 ? value : (Number(p.availableRooms) || 0);
  });
  return {
    ...p,
    id: String(p.id),
    roomTypes: types,
    roomPrices: hasRoomPrices ? p.roomPrices : (seed.roomPrices || {}),
    roomAvailability,
    roomImages: p.roomImages && typeof p.roomImages === 'object'
      ? { ...p.roomImages }
      : (seed.roomImages || {}),
    availableRooms: Number(p.availableRooms) || 0,
    // Seed baseline kept intact; student reviews are merged in buildList().
    reviewsList: []
  };
};

// Build the render-ready property list by blending each listing's seed baseline
// rating/count with the student reviews stored in public.reviews.
const buildList = (baseList, reviews) =>
  baseList.map(p => {
    const studentReviews = reviews.filter(r => String(r.propertyId) === String(p.id)) || [];
    const baselineReviews = Number(p.reviews) || 0;
    const baselineRating = Number(p.rating) || 0;
    const studentSum = studentReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
    const totalReviews = baselineReviews + studentReviews.length;
    const totalRating = totalReviews > 0
      ? (baselineRating * baselineReviews + studentSum) / totalReviews
      : 0;
    return {
      ...p,
      reviewsList: [...studentReviews],
      reviews: totalReviews,
      rating: Math.round(totalRating * 10) / 10
    };
  });

export const PropertyProvider = ({ children }) => {
  const { user } = useAuth();
  const [baseList, setBaseList] = useState([]);   // raw listing documents
  const [reviews, setReviews] = useState([]);     // all student review rows
  const [loading, setLoading] = useState(true);

  const propertiesList = useMemo(() => buildList(baseList, reviews), [baseList, reviews]);

  const refreshReviews = useCallback(async () => {
    try {
      const { data } = await supabase.from('reviews').select('*').order('created_at');
      setReviews((data || []).map(r => ({
        id: r.id,
        propertyId: r.property_id,
        userId: r.user_id,
        userName: r.user_name,
        rating: Number(r.rating),
        comment: r.comment || '',
        createdAt: r.created_at
      })));
    } catch {
      // Offline: keep whatever reviews are already loaded.
    }
  }, []);

  // Load listings from the database, falling back to the bundled catalogue when
  // it is empty or unreachable.
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      let base = allInitial.map(seed => normalize(seed, seed));
      try {
        const { data: rows, error } = await supabase
          .from('properties')
          .select('*')
          .order('created_at');
        const rowsOk = !error && Array.isArray(rows) && rows.length > 0;
        if (rowsOk) {
          base = rows.map(r => {
            const seed = allInitial.find(s => String(s.id) === String(r.id)) || {};
            return normalize({ ...r.data, id: String(r.id) }, seed);
          });
        }
      } catch {
        // Offline: fall back to the bundled catalogue so browsing still works.
      }
      if (!active) return;
      setBaseList(base);
      await refreshReviews();
      if (!active) return;
      setLoading(false);
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getProperty = (id) => propertiesList.find(p => String(p.id) === String(id));

  const addProperty = async (data, ownerId) => {
    const rawImages = Array.isArray(data.images)
      ? data.images
      : typeof data.images === 'string'
        ? data.images.split(',')
        : [];
    const cleanImages = rawImages.map(s => String(s).trim()).filter(Boolean);
    const id = makeId();
    const newProperty = normalize({
      id,
      images: cleanImages.length ? cleanImages : [
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'
      ],
      rating: 0,
      reviews: 0,
      verified: false,
      ...data
    }, {});
    const { error } = await supabase
      .from('properties')
      .insert({ id, owner_id: ownerId || user?.id || null, data: newProperty });
    if (error) return { success: false, message: error.message };
    setBaseList(prev => [newProperty, ...prev]);
    return { success: true, property: newProperty };
  };

  const updateProperty = async (id, updates) => {
    const current = baseList.find(p => String(p.id) === String(id));
    if (!current) return { success: false, message: 'Property not found.' };
    const next = { ...current, ...updates, id: String(current.id) };
    const { error } = await supabase
      .from('properties')
      .update({ data: next, updated_at: new Date().toISOString() })
      .eq('id', String(id));
    if (error) return { success: false, message: error.message };
    setBaseList(prev => prev.map(p => String(p.id) === String(id) ? next : p));
    return { success: true };
  };

  const deleteProperty = async (id) => {
    const { error } = await supabase.from('properties').delete().eq('id', String(id));
    if (error) return { success: false, message: error.message };
    setBaseList(prev => prev.filter(p => String(p.id) !== String(id)));
    setReviews(prev => prev.filter(r => String(r.propertyId) !== String(id)));
    return { success: true };
  };

  const toggleVerified = (id) => {
    const current = baseList.find(p => String(p.id) === String(id));
    if (!current) return { success: false };
    return updateProperty(id, { verified: !current.verified });
  };

  const updateInventory = (id, availableRooms) => {
    return updateProperty(id, { availableRooms: Number(availableRooms) });
  };

  // Set availability for a single room configuration (e.g. roomAvailability = { 1: 2 }).
  const updateRoomAvailability = (id, roomType, count) => {
    const current = baseList.find(p => String(p.id) === String(id));
    if (!current) return { success: false };
    const roomAvailability = { ...(current.roomAvailability || {}) };
    roomAvailability[roomType] = Math.max(0, Number(count) || 0);
    return updateProperty(id, { roomAvailability });
  };

  // Add (or update) a student's review for a property, stored in public.reviews
  // (a student may only write their own). The aggregate rating is recomputed on
  // the fly in propertiesList.
  const addReview = async (id, review) => {
    if (!review || !review.userId) return { success: false, message: 'Missing review details.' };
    const row = {
      id: review.id || makeId(),
      property_id: String(id),
      user_id: review.userId,
      user_name: review.userName || 'Student',
      rating: Math.max(1, Math.min(5, Number(review.rating) || 0)),
      comment: review.comment ? String(review.comment).trim() : '',
      created_at: review.createdAt || new Date().toISOString()
    };
    const { data: existing } = await supabase
      .from('reviews')
      .select('id')
      .eq('property_id', String(id))
      .eq('user_id', review.userId)
      .maybeSingle();

    const { error } = existing
      ? await supabase.from('reviews').update(row).eq('id', existing.id)
      : await supabase.from('reviews').insert(row);

    if (error) return { success: false, message: error.message };
    await refreshReviews();
    return { success: true };
  };

  const value = {
    propertiesList,
    loading,
    getProperty,
    addProperty,
    updateProperty,
    deleteProperty,
    toggleVerified,
    updateInventory,
    updateRoomAvailability,
    addReview
  };

  return (
    <PropertyContext.Provider value={value}>
      {children}
    </PropertyContext.Provider>
  );
};
