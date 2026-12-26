// Shared id helper — developed by Prince Korankye Akonno

// Unique id for new records. Uses crypto.randomUUID() when available and
// falls back to a timestamp + random string on older browsers.
const makeId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export default makeId;
