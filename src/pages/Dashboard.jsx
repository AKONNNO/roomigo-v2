// Dashboard page — developed by Prince Korankye Akonno
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Home, MessageSquare, User, Settings, LogOut, Check, Clock, X, CreditCard, BadgeCheck, Timer, FileText, Heart, Sparkles, Search } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import { useFavorites } from '../context/useFavorites';
import { useNotifications } from '../context/useNotifications';
import PropertyCard from '../components/PropertyCard';
import { isExpired, formatCountdown, providerLabel } from '../utils/payment';
import useCountdown from '../hooks/useCountdown';
import usePageTitle from '../hooks/usePageTitle';
import './Dashboard.css';

// Individual enquiry card. Extracted so the live payment countdown hook can be
// called per-enquiry (hooks cannot run inside a .map() loop).
const EnquiryCard = ({ enquiry }) => {
  const remaining = useCountdown(enquiry.paymentDeadline || null);
  const enquiryExpired = isExpired(enquiry);
  const isPaid = enquiry.paymentStatus === 'paid';

  return (
    <div className="enquiry-card">
      <div className="enquiry-header">
        <h3>{enquiry.propertyName}</h3>
        <span className={`status-badge ${enquiry.status}${isPaid ? ' paid' : ''}`}>
          {enquiry.status === 'pending' && <Clock size={14} />}
          {enquiry.status === 'approved' && !isPaid && <Check size={14} />}
          {enquiry.status === 'approved' && isPaid && <BadgeCheck size={14} />}
          {enquiry.status === 'rejected' && <X size={14} />}
          {isPaid ? 'Paid' : enquiry.status}
        </span>
      </div>
      <p className="enquiry-message">{enquiry.message}</p>
      <div className="enquiry-meta">
        <span>Submitted: {new Date(enquiry.createdAt).toLocaleDateString()}</span>
        {enquiry.approvedAt && (
          <span>Approved: {new Date(enquiry.approvedAt).toLocaleDateString()}</span>
        )}
      </div>

      {enquiry.status === 'approved' && !isPaid && (
        <div className={`payment-box${enquiryExpired ? ' expired' : ''}`}>
          <div className="payment-box-info">
            {enquiryExpired ? (
              <>
                <Timer size={16} />
                <span><strong>Payment window expired.</strong> Please contact the manager.</span>
              </>
            ) : (
              <>
                <Timer size={16} />
                <span>Pay <strong>GHS {Number(enquiry.amount || 0).toLocaleString()}</strong> within <strong>{remaining != null ? formatCountdown(remaining) : '—'}</strong></span>
              </>
            )}
          </div>
          {!enquiryExpired && (
            <Link to={`/pay/${enquiry.id}`} className="pay-now-btn">
              <CreditCard size={15} /> Pay Now
            </Link>
          )}
        </div>
      )}

      {isPaid && (
        <div className="payment-box paid">
          <div className="payment-box-info">
            <BadgeCheck size={16} />
            <span>Paid — thank you!{enquiry.paymentProvider ? ` via ${providerLabel(enquiry.paymentProvider)}` : ''}</span>
          </div>
          <Link to={`/receipt/${enquiry.id}`} className="receipt-link">
            <FileText size={15} /> View Receipt
          </Link>
        </div>
      )}
    </div>
  );
};

const Dashboard = () => {
  const { user, logout, clearSavedSearch } = useAuth();
  const { enquiries } = useBooking();
  const { propertiesList } = useProperty();
  const { favoriteIds } = useFavorites();
  const { studentUnreadCount, markSeen } = useNotifications();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'saved' ? 'saved'
    : searchParams.get('tab') === 'matches' ? 'matches'
    : 'enquiries';
  const [tab, setTab] = useState(initialTab);
  const savedSearch = user?.savedSearch;

  // Visiting the dashboard clears the student's unread "approved" marker.
  useEffect(() => {
    markSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userEnquiries = enquiries.filter(e => e.userId === user?.id);
  const pendingEnquiries = userEnquiries.filter(e => e.status === 'pending');
  const approvedEnquiries = userEnquiries.filter(e => e.status === 'approved');
  const paidEnquiries = userEnquiries.filter(e => e.paymentStatus === 'paid');

  // Saved hostels (wishlist) resolved against the live catalogue.
  const savedProperties = propertiesList.filter(p => favoriteIds.includes(String(p.id)));

  // Hostels that match the student's saved search / budget profile.
  const matchesProfile = (p) => {
    if (!savedSearch) return false;
    const withinBudget = !savedSearch.maxBudget || (Number(p.price) || 0) <= savedSearch.maxBudget;
    const inLocation = !savedSearch.location || savedSearch.location === 'All Locations' || String(p.address || '').includes(savedSearch.location);
    return withinBudget && inLocation;
  };
  const matchingProperties = propertiesList.filter(matchesProfile);
  const hasSavedSearch = !!savedSearch;

  usePageTitle(user ? `My Dashboard — ${user.name}` : 'My Dashboard — Roomigo');

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="dashboard">
      <aside className="dashboard-sidebar">
        <div className="sidebar-header">
          <h2>🏠 Roomigo</h2>
          <p>Student Dashboard</p>
        </div>

        <nav className="sidebar-nav">
          <Link to="/" className="nav-item"><Home size={20} /> Home</Link>
          <Link to="/search" className="nav-item"><Home size={20} /> Find Hostel</Link>
          <Link to="/dashboard" className="nav-item active">
            <User size={20} /> My Dashboard
            {studentUnreadCount > 0 && <span className="nav-badge">{studentUnreadCount}</span>}
          </Link>
          <button type="button" className={`nav-item nav-btn ${tab === 'saved' ? 'active' : ''}`} onClick={() => setTab('saved')}>
            <Heart size={20} /> Saved Hostels
            {savedProperties.length > 0 && <span className="nav-count">{savedProperties.length}</span>}
          </button>
          {hasSavedSearch && (
            <button type="button" className={`nav-item nav-btn ${tab === 'matches' ? 'active' : ''}`} onClick={() => setTab('matches')}>
              <Sparkles size={20} /> Budget Matches
              {matchingProperties.length > 0 && <span className="nav-count">{matchingProperties.length}</span>}
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <button onClick={handleLogout} className="logout-btn"><LogOut size={18} /> Logout</button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Hello, {user?.name || 'Student'}!</h1>
            <p>Manage your hostel enquiries and bookings</p>
            <span className="role-badge student">🎓 You are signed in as a Student</span>
          </div>
        </header>

        <div className="dashboard-stats">
          <div className="stat-card">
            <div className="stat-icon pending"><Clock size={24} /></div>
            <div className="stat-info">
              <span className="stat-value">{pendingEnquiries.length}</span>
              <span className="stat-label">Pending Enquiries</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon approved"><Check size={24} /></div>
            <div className="stat-info">
              <span className="stat-value">{approvedEnquiries.length}</span>
              <span className="stat-label">Approved Bookings</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon paid"><BadgeCheck size={24} /></div>
            <div className="stat-info">
              <span className="stat-value">{paidEnquiries.length}</span>
              <span className="stat-label">Paid Enquiries</span>
            </div>
          </div>
        </div>

        {hasSavedSearch && tab !== 'saved' && (
          <div className="profile-banner">
            <div className="profile-banner-text">
              <Sparkles size={18} />
              <span>
                Your saved search: <strong>{savedSearch.location || 'Anywhere'}</strong>
                {savedSearch.maxBudget ? ` • max GHS ${Number(savedSearch.maxBudget).toLocaleString()}` : ''} — {matchingProperties.length} hostel{matchingProperties.length === 1 ? '' : 's'} match.
              </span>
            </div>
            <button type="button" className="profile-banner-btn" onClick={() => setTab('matches')}>
              View matches
            </button>
          </div>
        )}

        {tab === 'saved' && (
          <section className="enquiries-section">
            <h2><Heart size={20} /> Saved Hostels
              {savedProperties.length > 0 && <span className="section-count">{savedProperties.length}</span>}
            </h2>
            {savedProperties.length > 0 ? (
              <div className="saved-grid">
                {savedProperties.map(p => (
                  <PropertyCard key={p.id} property={p} />
                ))}
              </div>
            ) : (
              <div className="no-enquiries">
                <p>You haven't saved any hostels yet. Tap the heart on any hostel to keep it here.</p>
                <Link to="/search" className="search-btn">Browse Hostels</Link>
              </div>
            )}
          </section>
        )}

        {tab === 'matches' && (
          <section className="enquiries-section">
            <h2><Sparkles size={20} /> Hostels matching your budget profile
              {matchingProperties.length > 0 && <span className="section-count">{matchingProperties.length}</span>}
            </h2>
            <p className="matches-hint">
              Based on your saved search {savedSearch?.location && <>for <strong>{savedSearch.location}</strong></>}
              {savedSearch?.maxBudget ? <> with a max budget of <strong>GHS {Number(savedSearch.maxBudget).toLocaleString()}</strong></> : ''}.
            </p>
            {matchingProperties.length > 0 ? (
              <div className="saved-grid">
                {matchingProperties.map(p => (
                  <div className="matches-wrap" key={p.id}>
                    <span className="matches-flag"><Sparkles size={13} /> matches your profile</span>
                    <PropertyCard property={p} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-enquiries">
                <p>No hostels currently match your saved search. Try broadening your budget or location.</p>
                <Link to="/search" className="search-btn"><Search size={15} /> Update Search</Link>
              </div>
            )}
            <div className="matches-clear">
              <button type="button" onClick={clearSavedSearch} className="clear-search-btn">Clear saved search</button>
            </div>
          </section>
        )}

        {tab === 'enquiries' && (
          <section className="enquiries-section">
            <h2><MessageSquare size={20} /> My Enquiries</h2>

            {userEnquiries.length > 0 ? (
              <div className="enquiries-list">
                {userEnquiries.map(enquiry => (
                  <EnquiryCard key={enquiry.id} enquiry={enquiry} />
                ))}
              </div>
            ) : (
              <div className="no-enquiries">
                <p>You haven't made any enquiries yet.</p>
                <Link to="/search" className="search-btn">Find a Hostel</Link>
              </div>
            )}
          </section>
        )}

        <section className="profile-section">
          <h2><Settings size={20} /> Profile Information</h2>
          <div className="profile-card">
            <div className="profile-field"><label>Name:</label><span>{user?.name || 'Not set'}</span></div>
            <div className="profile-field"><label>Email:</label><span>{user?.email || 'Not set'}</span></div>
            <div className="profile-field"><label>Role:</label><span className="role-badge student">🎓 Student</span></div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
