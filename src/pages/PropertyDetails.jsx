// PropertyDetails page — developed by Prince Korankye Akonno
import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { MapPin, Star, Wifi, Shield, Check, Phone, Mail, ArrowLeft, ChevronLeft, ChevronRight, Users, ChevronRight as BreadcrumbSep } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import FavoriteButton from '../components/FavoriteButton';
import MapEmbed from '../components/MapEmbed';
import PropertyCard from '../components/PropertyCard';
import usePageTitle from '../hooks/usePageTitle';
import './PropertyDetails.css';

const PropertyDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isStudent } = useAuth();
  const { createEnquiry } = useBooking();
  const { propertiesList, getProperty, addReview, loading } = useProperty();
  const property = getProperty(id);
  const roomTypes = property?.roomTypes || [];
  const [currentImage, setCurrentImage] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [selectedRoomType, setSelectedRoomType] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: '', message: 'I am interested in booking a room.' });
  const activeRoomType = roomTypes.includes(selectedRoomType) ? selectedRoomType : (roomTypes[0] || null);

  // Availability for one room configuration, falling back to the property-level
  // list when per-type data is missing (backfilled in PropertyContext).
  const availabilityFor = (rt) => {
    if (!property) return 0;
    const roomAvailability = property.roomAvailability || {};
    const value = Number(roomAvailability[rt]);
    return !Number.isNaN(value) && value >= 0 ? value : (Number(property.availableRooms) || 0);
  };
  const activeSoldOut = activeRoomType != null && availabilityFor(activeRoomType) <= 0;

  // 2-3 other hostels in the same area or a close price band.
  const similarHostels = useMemo(() => {
    if (!property || !propertiesList) return [];
    const areaToken = String(property.address || '').split(',').pop()?.trim();
    const priceBand = Math.max(0.3 * (Number(property.price) || 0), 500);
    return propertiesList
      .filter(p => String(p.id) !== String(property.id))
      .map(p => {
        const sameArea = !!areaToken && String(p.address || '').includes(areaToken);
        const priceDiff = Math.abs(Number(p.price || 0) - Number(property.price || 0));
        const score = (sameArea ? 0 : 2) + (priceDiff <= priceBand ? 0 : 1);
        return { p, score };
      })
      .sort((a, b) => a.score - b.score || (Number(b.p.rating) || 0) - (Number(a.p.rating) || 0))
      .slice(0, 3)
      .map(x => x.p);
  }, [property, propertiesList]);

  // Room-type photos: when the manager uploaded photos for the selected room
  // configuration, the gallery shows those instead of the hostel's general
  // gallery. Falls back to property.images when there are no room photos.
  const roomPhotos = (activeRoomType != null && property?.roomImages && property.roomImages[activeRoomType]) || [];
  const displayImages = roomPhotos.length ? roomPhotos : (property?.images || []);

  // Student reviews & ratings
  const reviewsList = property?.reviewsList || [];
  const initialMine = reviewsList.find(r => r.userId === user?.id);
  const hasUserReviewed = !!initialMine;
  const [reviewRating, setReviewRating] = useState(initialMine ? initialMine.rating : 0);
  const [reviewText, setReviewText] = useState(initialMine ? initialMine.comment || '' : '');
  const [reviewNote, setReviewNote] = useState('');

  // Auto-advance the image gallery every 4 seconds
  useEffect(() => {
    if (displayImages.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentImage((prev) => (prev + 1) % displayImages.length);
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, activeRoomType, displayImages.length]);

  // Jump back to the first photo whenever the selection switches room types.
  useEffect(() => {
    setCurrentImage(0);
  }, [activeRoomType, id]);

  usePageTitle(property ? `${property.name} — Roomigo` : 'Property Details — Roomigo');

  if (!property) {
    if (loading) {
      return <div className="not-found"><h2>Loading…</h2><p>Fetching hostel details.</p></div>;
    }
    return <div className="not-found"><h2>Property Not Found</h2><button onClick={() => navigate('/search')}>Back to Search</button></div>;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    // Never allow an enquiry for a sold-out room configuration.
    if (activeSoldOut || activeRoomType == null) {
      setReviewNote('');
      return;
    }
    createEnquiry({
      ...form,
      propertyId: property.id,
      propertyName: property.name,
      userId: user?.id || 'guest',
      roomType: activeRoomType,
      amount: Number(activeRoomType ? priceFor(activeRoomType) : property.price) || 0,
      priceType: property.priceType
    });
    setSubmitted(true);
    setTimeout(() => { setShowForm(false); setSubmitted(false); }, 3000);
  };

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (!isStudent || !user) {
      setReviewNote('Please sign in as a student to leave a review.');
      return;
    }
    if (!reviewRating) {
      setReviewNote('Please choose a star rating before submitting.');
      return;
    }
    addReview(property.id, {
      userId: user.id,
      userName: user.name || 'Student',
      rating: reviewRating,
      comment: reviewText.trim()
    });
    setReviewNote('Thank you! Your review has been added and the hostel rating updated.');
    setTimeout(() => setReviewNote(''), 5000);
  };

  // Price for a room type: use the explicit per-room-type price when
  // defined, otherwise fall back to the property's headline price.
  const priceFor = (rt) => (
    property.roomPrices && property.roomPrices[rt] != null
      ? property.roomPrices[rt]
      : property.price
  );

  // Whether the manager uploaded photos for this room configuration.
  const hasRoomPhotos = (rt) => !!(property.roomImages && property.roomImages[rt] && property.roomImages[rt].length);


  return (
    <div className="property-details">
      <div className="container">
        <div className="details-topbar">
          <button className="back-btn" onClick={() => navigate('/search')}><ArrowLeft size={20} /> Back to Search</button>
          <nav className="breadcrumb">
            <Link to="/">Home</Link> <BreadcrumbSep size={14} />
            <Link to="/search">Browse hostels</Link> <BreadcrumbSep size={14} />
            <span>{property.name}</span>
          </nav>
        </div>
        <div className="image-gallery">
          <img src={displayImages[currentImage] || displayImages[0]} alt={property.name} loading="lazy" />
          {displayImages.length > 1 && (
            <>
              <button className="gallery-btn prev" onClick={() => setCurrentImage((prev) => (prev - 1 + displayImages.length) % displayImages.length)}><ChevronLeft size={30} /></button>
              <button className="gallery-btn next" onClick={() => setCurrentImage((prev) => (prev + 1) % displayImages.length)}><ChevronRight size={30} /></button>
            </>
          )}
          {roomPhotos.length > 0 && activeRoomType != null && (
            <div className="gallery-label"><Users size={15} /> {activeRoomType} in a Room photos</div>
          )}
          {property.verified && <div className="verified-badge"><Check size={16} /> Verified</div>}
        </div>
        <div className="details-layout">
          <div className="details-main">
            <div className="property-header">
              <div><h1>{property.name}</h1><p className="property-address"><MapPin size={18} /> {property.address}</p></div>
              <div className="details-header-actions">
                <div className="property-rating"><Star size={20} fill="#f1c40f" color="#f1c40f" /><span>{property.rating}</span><span className="review-count">({property.reviews})</span></div>
                <FavoriteButton propertyId={property.id} variant="details" />
              </div>
            </div>
            <div className="property-info">
              <span className="info-badge">{property.gender}</span>
              <span className="info-badge">{property.distance}</span>
              <span className="info-badge">{property.availableRooms} rooms</span>
            </div>
            <div className="rooms-prices-section">
              <h2>Rooms and prices</h2>
              {(roomTypes.length > 0 ? (
                <div className="rooms-table">
                  <div className="rooms-row rooms-head">
                    <span>Room type</span><span>Price ({property.priceType.replace('per ', '')})</span><span>Availability</span>
                  </div>
                  {roomTypes.map(rt => {
                    const typeCount = availabilityFor(rt);
                    const typeSoldOut = typeCount <= 0;
                    return (
                      <button
                        key={rt}
                        type="button"
                        className={`rooms-row rooms-item ${rt === activeRoomType ? 'selected' : ''} ${typeSoldOut ? 'sold-out' : ''}`}
                        onClick={() => { if (!typeSoldOut) setSelectedRoomType(rt); }}
                        disabled={typeSoldOut}
                      >
                        <span>
                          <Users size={16} /> {rt} in a room
                          {hasRoomPhotos(rt) && <em className="room-photo-chip">📷 photos</em>}
                          {typeSoldOut && <em className="room-photo-chip soldout-chip">Full</em>}
                        </span>
                        <span>GH₵ {priceFor(rt).toLocaleString()}</span>
                        <span className={typeCount <= 5 ? 'low' : ''}>
                          {typeCount > 0 ? `${typeCount} rooms left` : 'Full'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="no-roomtypes">Room options not specified.</p>
              ))}
              {activeRoomType && (
                <p className={`room-type-selection-note ${activeSoldOut ? 'sold-out-note' : ''}`}>
                  {activeSoldOut ? (
                    <>The <strong>{activeRoomType}-in-a-Room</strong> configuration is currently full. Please pick another room type.</>
                  ) : (
                    <>You've selected a <strong>{activeRoomType}-in-a-Room</strong> room. This will be included in your enquiry.</>
                  )}
                </p>
              )}
            </div>
            <div className="property-description"><h2>About</h2><p>{property.description}</p></div>
            <div className="property-amenities"><h2>Amenities</h2>
              <div className="amenities-grid">
                {property.amenities.map((a, i) => <div key={i} className="amenity-item">{a === 'WiFi' ? <Wifi size={24} /> : <Shield size={24} />}<span>{a}</span></div>)}
              </div>
            </div>

            <div className="property-location">
              <h2>Location</h2>
              <p className="location-distance"><MapPin size={16} /> {property.distance} from campus — {property.address}</p>
              <MapEmbed query={property.address} name={property.name} height={300} />
            </div>

            <div className="reviews-section">
              <h2>Student Reviews &amp; Ratings</h2>
              <div className="reviews-summary">
                <div className="reviews-score">
                  <span className="reviews-score-value">{property.rating}</span>
                  <div className="reviews-stars">
                    {[1, 2, 3, 4, 5].map(n => (
                      <Star key={n} size={18} fill={n <= Math.round(property.rating) ? '#f1c40f' : '#dce4ec'} color={n <= Math.round(property.rating) ? '#f1c40f' : '#dce4ec'} />
                    ))}
                  </div>
                  <span className="reviews-total">based on {property.reviews} rating{property.reviews === 1 ? '' : 's'}</span>
                </div>

                {isStudent && user ? (
                  <form className="review-form" onSubmit={handleReviewSubmit}>
                    <h3>{hasUserReviewed ? 'Update your review' : 'Rate this hostel'}</h3>
                    <div className="review-star-input">
                      {[1, 2, 3, 4, 5].map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setReviewRating(n)}
                          aria-label={`${n} star${n > 1 ? 's' : ''}`}
                          title={`${n} star${n > 1 ? 's' : ''}`}
                        >
                          <Star size={26} fill={n <= reviewRating ? '#f1c40f' : '#dce4ec'} color={n <= reviewRating ? '#f1c40f' : '#dce4ec'} />
                        </button>
                      ))}
                      <span>{reviewRating ? `${reviewRating}/5` : 'Tap a star to rate'}</span>
                    </div>
                    <textarea
                      rows="3"
                      placeholder="Share your experience (optional)"
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                    />
                    <div className="review-form-actions">
                      <button type="submit" className="review-submit-btn">{hasUserReviewed ? 'Update Review' : 'Submit Review'}</button>
                    </div>
                    {reviewNote && <p className="review-note">{reviewNote}</p>}
                    <p className="review-once-hint">{hasUserReviewed ? 'You have already reviewed this hostel — submitting again updates your review and rating.' : 'You can submit one review per hostel (submitting again will update it).'}</p>
                  </form>
                ) : isAuthenticated ? (
                  <p className="review-gate">Only students can leave a review on this hostel.</p>
                ) : (
                  <p className="review-gate">Sign in as a student to rate and review this hostel. <Link to="/login">Sign in</Link></p>
                )}
              </div>

              <div className="reviews-list">
                {[...reviewsList].reverse().map(r => (
                  <div className="review-card" key={r.id || `${r.userId}-${r.createdAt}`}>
                    <div className="review-card-head">
                      <span className="review-author">{r.userName || 'Student'}</span>
                      <div className="reviews-stars">
                        {[1, 2, 3, 4, 5].map(n => (
                          <Star key={n} size={13} fill={n <= r.rating ? '#f1c40f' : '#dce4ec'} color={n <= r.rating ? '#f1c40f' : '#dce4ec'} />
                        ))}
                      </div>
                      <span className="review-date">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ''}</span>
                    </div>
                    <p className="review-comment">{r.comment || 'No written comment.'}</p>
                  </div>
                ))}
                {reviewsList.length === 0 && (
                  <p className="review-empty">No student reviews yet — be the first to rate this hostel!</p>
                )}
              </div>
            </div>

            {similarHostels.length > 0 && (
              <div className="similar-hostels">
                <h2>Similar hostels you might like</h2>
                <p className="similar-hint">Other hostels nearby or within a similar price band.</p>
                <div className="similar-grid">
                  {similarHostels.map(p => (
                    <PropertyCard key={p.id} property={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
          <aside className="details-sidebar">
            <div className="booking-card">
              <div className="price-section"><span className="price">GHS {(activeRoomType ? priceFor(activeRoomType) : property.price).toLocaleString()}</span><span className="price-type">{property.priceType}{activeRoomType ? ` • ${activeRoomType} in a room` : ''}</span></div>
              <div className="manager-info"><h3>Manager: {property.manager.name}</h3>
                <div className="contact-buttons">
                  <a href={`tel:${property.manager.phone}`} className="contact-btn phone"><Phone size={18} /> Call</a>
                  <a href={`mailto:${property.manager.email}`} className="contact-btn email"><Mail size={18} /> Email</a>
                </div>
              </div>
              {activeSoldOut ? (
                <div className="sold-out-bar">This room configuration is full — please choose a different room type.</div>
              ) : (
                <button className="enquiry-btn" onClick={() => isAuthenticated ? setShowForm(true) : navigate('/login')}>Send Enquiry</button>
              )}
            </div>
            {showForm && (
              <div className="enquiry-form">
                <h3>Send Enquiry</h3>
                {submitted ? <div className="success-message"><Check size={24} /><p>Enquiry sent!</p></div> : (
                  <form onSubmit={handleSubmit}>
                    <input type="text" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                    <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                    <input type="tel" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                    <textarea placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
                    <button type="submit" className="submit-btn">Submit</button>
                  </form>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default PropertyDetails;
