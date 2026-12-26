// MapEmbed component — developed by Prince Korankye Akonno
import './MapEmbed.css';

// Fallback anchor around KNUST, Kumasi.
const KNUST = 'KNUST, Kumasi, Ghana';

// Lightweight Google Maps embed that needs no API key. It centers on a free
// text query built from the property's address / distance so we keep drawing
// each listing from the data we already store.
const MapEmbed = ({ query, name, height = 260 }) => {
  const q = query || KNUST;
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&t=m&output=embed`;
  return (
    <div className="map-embed" style={{ height }}>
      <iframe
        title={`Map: ${name || q}`}
        src={src}
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  );
};

export default MapEmbed;
