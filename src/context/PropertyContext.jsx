// PropertyContext — developed by Prince Korankye Akonno
import { useState, useEffect } from 'react';
import properties from '../data/properties';
import { additionalProperties } from '../data/additionalProperties';
import { PropertyContext } from './property-context';
import makeId from '../utils/id';

const allInitial = [...properties, ...additionalProperties];

export const PropertyProvider = ({ children }) => {
  const [propertiesList, setPropertiesList] = useState(() => {
    let parsed;
    try {
      const stored = localStorage.getItem('roomigo_properties');
      parsed = stored ? JSON.parse(stored) : allInitial;
    } catch {
      // Malformed/missing data — fall back to the seed catalogue.
      parsed = allInitial;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) parsed = allInitial;
    // Backfill roomTypes for properties saved before the room-type feature
    // was added, using the seed data as the source of truth.
    return parsed.map(p => {
      const seed = allInitial.find(s => s.id === p.id) || {};
      const hasRoomTypes = p.roomTypes && p.roomTypes.length > 0;
      const hasRoomPrices = p.roomPrices && Object.keys(p.roomPrices).length > 0;
      // Per-room-type availability: default each configuration to the
      // property-level availableRooms count when the map is missing so older
      // listings keep working until a manager fine-tunes them.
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
        roomTypes: types,
        roomPrices: hasRoomPrices ? p.roomPrices : (seed.roomPrices || {}),
        roomAvailability,
        // Per-room-configuration photos saved by the manager/seed data.
        roomImages: p.roomImages && typeof p.roomImages === 'object'
          ? { ...p.roomImages }
          : (seed.roomImages || {}),
        // Student-submitted reviews persist on the property in localStorage.
        reviewsList: Array.isArray(p.reviewsList) ? [...p.reviewsList] : []
      };
    });
  });

  useEffect(() => {
    try {
      localStorage.setItem('roomigo_properties', JSON.stringify(propertiesList));
    } catch (err) {
      // Data-URL images can exceed the browser's localStorage quota. Keep the
      // in-memory state working and surface a clear warning instead of crashing.
      console.warn('Could not persist properties to localStorage:', err.message);
    }
  }, [propertiesList]);

  // Normalize both sides to string so numeric seed ids (1) and the
  // string param from the URL ("1") always match.
  const getProperty = (id) => propertiesList.find(p => String(p.id) === String(id));

  const addProperty = (data) => {
    // images may arrive as an array (Admin/Manager buildProperty) or a
    // comma-separated string (Registration form) - normalize to an array.
    const rawImages = Array.isArray(data.images)
      ? data.images
      : typeof data.images === 'string'
        ? data.images.split(',')
        : [];
    const cleanImages = rawImages.map(s => String(s).trim()).filter(Boolean);
    const newProperty = {
      id: makeId(),
      images: cleanImages.length ? cleanImages : [
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'
      ],
      rating: 0,
      reviews: 0,
      verified: false,
      ...data
    };
    setPropertiesList([newProperty, ...propertiesList]);
    return newProperty;
  };

  const updateProperty = (id, updates) => {
    setPropertiesList(propertiesList.map(p =>
      String(p.id) === String(id) ? { ...p, ...updates } : p
    ));
  };

  const deleteProperty = (id) => {
    setPropertiesList(propertiesList.filter(p => String(p.id) !== String(id)));
  };

  const toggleVerified = (id) => {
    setPropertiesList(propertiesList.map(p =>
      String(p.id) === String(id) ? { ...p, verified: !p.verified } : p
    ));
  };

  const updateInventory = (id, availableRooms) => {
    setPropertiesList(propertiesList.map(p =>
      String(p.id) === String(id) ? { ...p, availableRooms: Number(availableRooms) } : p
    ));
  };

  // Set availability for a single room configuration (e.g. roomAvailability = { 1: 2 }).
  const updateRoomAvailability = (id, roomType, count) => {
    setPropertiesList(propertiesList.map(p => {
      if (String(p.id) !== String(id)) return p;
      const roomAvailability = { ...(p.roomAvailability || {}) };
      roomAvailability[roomType] = Math.max(0, Number(count) || 0);
      return { ...p, roomAvailability };
    }));
  };

  // Add (or update) a student's review for a property and recompute the
  // aggregate rating. Seed properties carry a baseline rating + review count;
  // any new student rating is blended into that weighted average so the
  // displayed rating "adds up" with every student.
  const addReview = (id, review) => {
    if (!review || !review.userId) return null;
    setPropertiesList(propertiesList.map(p => {
      if (String(p.id) !== String(id)) return p;

      const reviewsList = Array.isArray(p.reviewsList) ? [...p.reviewsList] : [];
      const existingIdx = reviewsList.findIndex(r => r.userId === review.userId);
      const normalized = {
        id: review.id || makeId(),
        userId: review.userId,
        userName: review.userName || 'Student',
        rating: Math.max(1, Math.min(5, Number(review.rating) || 0)),
        comment: review.comment ? String(review.comment).trim() : '',
        createdAt: review.createdAt || new Date().toISOString()
      };

      if (existingIdx >= 0) reviewsList[existingIdx] = normalized;
      else reviewsList.push(normalized);

      const baselineReviews = Number(p.reviews) || 0;
      const baselineRating = Number(p.rating) || 0;
      const studentSum = reviewsList.reduce((sum, r) => sum + Number(r.rating || 0), 0);
      const totalReviews = baselineReviews + reviewsList.length;
      const totalRating = totalReviews > 0
        ? (baselineRating * baselineReviews + studentSum) / totalReviews
        : 0;

      return {
        ...p,
        reviewsList,
        reviews: totalReviews,
        rating: Math.round(totalRating * 10) / 10
      };
    }));
  };

  const value = {
    propertiesList,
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
