// Search page — developed by Prince Korankye Akonno
import { useState, useMemo } from 'react';
import { Search as SearchIcon, BadgeCheck, ArrowUpDown, LayoutGrid, Map as MapIcon, MapPin, Heart, Check, LogIn } from 'lucide-react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import PropertyCard from '../components/PropertyCard';
import SearchFilters from '../components/SearchFilters';
import MapEmbed from '../components/MapEmbed';
import { useProperty } from '../context/useProperty';
import { useAuth } from '../context/useAuth';
import usePageTitle from '../hooks/usePageTitle';
import './Search.css';

// Parse a property's "X km from campus" distance into a sortable number.
const parseDistance = (d) => {
  const match = String(d || '').match(/([\d.]+)/);
  return match ? parseFloat(match[1]) : Infinity;
};

const Search = () => {
  const [searchParams] = useSearchParams();
  // Remount the content whenever the URL query changes so filters re-seed cleanly
  return <SearchContent key={searchParams.toString()} searchParams={searchParams} />;
};

const SearchContent = ({ searchParams }) => {
  const { propertiesList } = useProperty();
  const { user, isAuthenticated, saveSearch } = useAuth();
  const navigate = useNavigate();

  // Read footer/hero/popular-area links' query params: ?gender, ?budget, ?location
  const genderParam = searchParams.get('gender');
  const budgetParam = searchParams.get('budget');
  const locationParam = searchParams.get('location');

  const initialGender = genderParam === 'female'
    ? 'Female Only'
    : genderParam === 'male'
      ? 'Male Only'
      : 'All';
  const initialPriceMax = budgetParam ? parseInt(budgetParam, 10) : Infinity;
  const initialLocation = locationParam || 'All Locations';

  const [filters, setFilters] = useState({
    location: initialLocation,
    priceMin: 0,
    priceMax: initialPriceMax,
    gender: initialGender,
    amenities: [],
    roomTypes: [],
    search: ''
  });
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('recommended');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'

  const allProperties = propertiesList;

  usePageTitle('Search Hostels — Roomigo');

  const filteredProperties = useMemo(() => {
    const base = allProperties.filter(property => {
      // Search text filter
      if (filters.search && !property.name.toLowerCase().includes(filters.search.toLowerCase()) &&
          !property.address.toLowerCase().includes(filters.search.toLowerCase())) {
        return false;
      }

      // Location filter
      if (filters.location !== 'All Locations' && !property.address.includes(filters.location)) {
        return false;
      }

      // Price filter
      if (property.price < filters.priceMin || property.price > filters.priceMax) {
        return false;
      }

      // Gender filter
      if (filters.gender !== 'All' && property.gender !== filters.gender) {
        return false;
      }

      // Amenities filter
      if (filters.amenities.length > 0) {
        const hasAllAmenities = filters.amenities.every(amenity =>
          property.amenities.includes(amenity)
        );
        if (!hasAllAmenities) return false;
      }

      // Room type filter (property must offer every selected configuration)
      if (filters.roomTypes.length > 0) {
        const available = property.roomTypes || [];
        const hasAllRoomTypes = filters.roomTypes.every(rt => available.includes(rt));
        if (!hasAllRoomTypes) return false;
      }

      return true;
    });

    // "Verified only" — restrict results to listings verified by the admin.
    let results = verifiedOnly ? base.filter(p => p.verified) : base;

    // Sort controls: price (both directions), rating, or distance.
    if (sortBy === 'priceAsc') {
      results = [...results].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortBy === 'priceDesc') {
      results = [...results].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    } else if (sortBy === 'rating') {
      results = [...results].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0)
        || (Number(b.reviews) || 0) - (Number(a.reviews) || 0));
    } else if (sortBy === 'distance') {
      results = [...results].sort((a, b) => parseDistance(a.distance) - parseDistance(b.distance));
    }

    return results;
  }, [filters, allProperties, verifiedOnly, sortBy]);

  // --- Saved search / budget profile (logged-in students) ---
  const savedSearch = user?.savedSearch;
  const currentMaxBudget = filters.priceMax === Infinity ? 0 : filters.priceMax;
  const isCurrentSearchSaved =
    !!savedSearch &&
    (savedSearch.location || 'All Locations') === (filters.location || 'All Locations') &&
    (Number(savedSearch.maxBudget) || 0) === currentMaxBudget;

  const handleSaveSearch = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    saveSearch({ location: filters.location, maxBudget: currentMaxBudget });
  };

  return (
    <div className="search-page">
      <div className="search-header">
        <div className="container">
          <h1>Find Your Perfect Hostel</h1>
          <div className="search-bar">
            <SearchIcon size={20} />
            <input
              type="text"
              placeholder="Search by name or location..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="search-content">
        <div className="container">
          <div className="search-layout">
            <aside className="filters-sidebar">
              <SearchFilters filters={filters} setFilters={setFilters} />
            </aside>

            <main className="results">
              <div className="results-header">
                <p className="results-count">
                  Found <strong>{filteredProperties.length}</strong> hostels
                </p>
                <button
                  type="button"
                  onClick={handleSaveSearch}
                  className={`save-search-btn ${isCurrentSearchSaved ? 'saved' : ''}`}
                  title={isAuthenticated ? 'Save this location + budget to your student profile' : 'Log in to save this search'}
                >
                  {!isAuthenticated ? <LogIn size={15} />
                    : isCurrentSearchSaved ? <Check size={15} /> : <Heart size={15} />}
                  {isCurrentSearchSaved ? 'Search saved' : 'Save this search'}
                </button>
                <div className="results-controls">
                  <div className="view-toggle" role="group" aria-label="Result view">
                    <button
                      type="button"
                      className={`view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
                      onClick={() => setViewMode('list')}
                      aria-pressed={viewMode === 'list'}
                    >
                      <LayoutGrid size={15} /> List
                    </button>
                    <button
                      type="button"
                      className={`view-toggle-btn ${viewMode === 'map' ? 'active' : ''}`}
                      onClick={() => setViewMode('map')}
                      aria-pressed={viewMode === 'map'}
                    >
                      <MapIcon size={15} /> Map
                    </button>
                  </div>
                  <label className="verified-check">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => setVerifiedOnly(e.target.checked)}
                    />
                    <BadgeCheck size={15} /> Verified only
                  </label>
                  <div className="sort-control">
                    <ArrowUpDown size={15} />
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort hostels">
                      <option value="recommended">Recommended</option>
                      <option value="priceAsc">Price: Low to High</option>
                      <option value="priceDesc">Price: High to Low</option>
                      <option value="rating">Highest rated</option>
                      <option value="distance">Closest to campus</option>
                    </select>
                  </div>
                </div>
              </div>

              {filteredProperties.length > 0 ? (
                viewMode === 'map' ? (
                  <div className="map-results">
                    {filteredProperties.map(property => (
                      <div className="map-result-card" key={property.id}>
                        <div className="map-result-info">
                          <h3>{property.name}</h3>
                          <p className="map-result-meta">
                            <MapPin size={14} /> {property.address}
                          </p>
                          <p className="map-result-meta"><span>{property.distance} from campus</span> <span className="map-result-price">GHS {Number(property.price).toLocaleString()}{property.priceType ? ` / ${property.priceType}` : ''}</span></p>
                        </div>
                        <MapEmbed query={property.address} name={property.name} height={220} />
                      </div>
                    ))}
                    <p className="map-hint">Each listing shows its location on campus — open a hostel for the full details.</p>
                  </div>
                ) : (
                  <div className="properties-grid">
                    {filteredProperties.map(property => (
                      <PropertyCard key={property.id} property={property} />
                    ))}
                  </div>
                )
              ) : (
                <div className="no-results">
                  <h3>No hostels found</h3>
                  <p>Try adjusting your filters or search terms</p>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Search;
