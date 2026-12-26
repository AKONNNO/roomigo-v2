// FavoriteButton component — developed by Prince Korankye Akonno
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { useFavorites } from '../context/useFavorites';
import './FavoriteButton.css';

// Heart toggle shown on property cards and details pages. Logged-in students
// save a hostel to their wishlist; guests get a gentle prompt to sign in.
const FavoriteButton = ({ propertyId, variant = 'default' }) => {
  const { isAuthenticated } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [notice, setNotice] = useState('');

  const saved = isFavorite(propertyId);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      setNotice('Sign in as a student to save hostels.');
      window.setTimeout(() => setNotice(''), 2600);
      return;
    }
    toggleFavorite(propertyId);
  };

  return (
    <span className={`fav-wrap ${variant}`}>
      <button
        type="button"
        className={`fav-btn ${saved ? 'saved' : ''}`}
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={saved ? 'Remove from saved hostels' : 'Save to my hostels'}
        title={saved ? 'Remove from saved hostels' : 'Save to my hostels'}
      >
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
      {notice && <span className="fav-notice">{notice}</span>}
    </span>
  );
};

export default FavoriteButton;
