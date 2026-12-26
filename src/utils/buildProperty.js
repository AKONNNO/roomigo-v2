// buildProperty helper — developed by Prince Korankye Akonno

// Normalizes a PropertyForm payload into a property record. `defaultManager`
// (optional) fills in manager details the form left blank — e.g. the logged-in
// manager's own name/email on the Manager page.
const buildProperty = (form, defaultManager = {}) => {
  const roomPrices = (form.roomTypes || []).reduce((acc, rt) => {
    const v = Number(form.roomPrices && form.roomPrices[rt]);
    if (!Number.isNaN(v) && v > 0) acc[rt] = v;
    return acc;
  }, {});
  // Per-room-type availability: falls back to the property-level availableRooms
  // when a configuration has no explicit count set.
  const globalAvailable = form.availableRooms !== '' ? (Number(form.availableRooms) || 0) : (Number(form.rooms) || 0);
  const roomAvailability = (form.roomTypes || []).reduce((acc, rt) => {
    const v = Number(form.roomAvailability && form.roomAvailability[rt]);
    acc[rt] = !Number.isNaN(v) && v >= 0 ? v : globalAvailable;
    return acc;
  }, {});
  const firstRoomPrice = roomPrices[(form.roomTypes || [])[0]];
  return {
    name: form.name,
    address: form.address,
    distance: form.distance,
    price: Number(form.price) || firstRoomPrice || 0,
    priceType: form.priceType,
    rooms: Number(form.rooms) || 0,
    availableRooms: globalAvailable,
    roomTypes: form.roomTypes || [],
    roomAvailability,
    roomPrices,
    roomImages: form.roomImages || {},
    gender: form.gender,
    amenities: form.amenities ? form.amenities.split(',').map(s => s.trim()).filter(Boolean) : [],
    description: form.description,
    images: Array.isArray(form.images) ? form.images.filter(Boolean) : (form.images ? form.images.split(',').map(s => s.trim()).filter(Boolean) : undefined),
    manager: {
      name: form.managerName || defaultManager.name || '',
      phone: form.managerPhone || defaultManager.phone || '',
      email: form.managerEmail || defaultManager.email || ''
    }
  };
};

export default buildProperty;
