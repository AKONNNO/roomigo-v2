// Navbar component — coded by Prince Korankye Akonno
import { Link, useNavigate } from 'react-router-dom';
import { User, LogOut, Menu, X, Shield, Bell, CreditCard, Clock, Heart } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import { useFavorites } from '../context/useFavorites';
import { useNotifications } from '../context/useNotifications';
import { isExpired, timeLeft, formatCountdown } from '../utils/payment';
import siteLogo from '../assets/photo_3_2026-11-27_16-58-08.jpg';
import './Navbar.css';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isManager, logout } = useAuth();
  const { enquiries } = useBooking();
  const { propertiesList } = useProperty();
  const { favoriteCount } = useFavorites();
  const { studentUnreadCount } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  // Managers (and admins acting on their behalf) count pending enquiries against
  // the properties they own, matched by manager email like the Manager page.
  const managedPropertyIds = isManager
    ? propertiesList.filter(p => p.manager?.email === user.email).map(p => p.id)
    : [];
  const managerPendingCount = managedPropertyIds.length
    ? enquiries.filter(e => managedPropertyIds.includes(e.propertyId) && e.status === 'pending').length
    : 0;
  const adminPendingCount = isAdmin
    ? enquiries.filter(e => e.status === 'pending').length
    : 0;

  // Approved enquiries awaiting payment (students only)
  const unpaidApprovals = (isAuthenticated && user?.role === 'student')
    ? enquiries.filter(e => e.userId === user.id && e.status === 'approved' && e.paymentStatus !== 'paid')
    : [];
  const activeApprovals = unpaidApprovals.filter(e => !isExpired(e));
  const expiredApprovals = unpaidApprovals.filter(e => isExpired(e));
  const notificationCount = activeApprovals.length + expiredApprovals.length;

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileMenuOpen(false);
  };

  return (
    <>
      {notificationCount > 0 && (
        <div className="approval-banner">
          <div className="approval-banner-inner">
            <Bell size={18} />
            <div className="approval-banner-text">
              {activeApprovals.length > 0 && (
                <span>
                  {activeApprovals.length > 1
                    ? `${activeApprovals.length} of your hostel enquiries have been approved. `
                    : `Your enquiry for ${activeApprovals[0].propertyName} has been approved. `}
                  Please complete payment within <strong>{formatCountdown(timeLeft(activeApprovals[0]))}</strong>.
                </span>
              )}
              {expiredApprovals.length > 0 && (
                <span className="banner-expired">
                  {activeApprovals.length > 0 ? ' ' : ''}
                  {expiredApprovals.length} payment {expiredApprovals.length > 1 ? 'windows have expired' : 'window has expired'} — please contact the manager.
                </span>
              )}
            </div>
            <div className="banner-actions">
              <Link to="/dashboard" className="banner-link"><Clock size={15} /> View details</Link>
              {activeApprovals.length > 0 && (
                <Link to={`/pay/${activeApprovals[0].id}`} className="banner-pay-btn">
                  <CreditCard size={15} /> Pay Now
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo">
          <img src={siteLogo} alt="Roomigo logo" className="site-logo-img" />
          <span className="logo-text">roomigo</span>
        </Link>

        <div className="navbar-links desktop-only">
          <Link to="/search" className="nav-link">Browse hostels</Link>
          <Link to="/#how-it-works" className="nav-link">How it works</Link>
          {isAuthenticated && user?.role === 'student' && (
            <Link to="/dashboard" className="nav-link">
              Dashboard
              {studentUnreadCount > 0 && <span className="nav-notify-badge">{studentUnreadCount}</span>}
            </Link>
          )}
          {isAuthenticated && user?.role !== 'student' && (
            <Link to="/dashboard" className="nav-link">Dashboard</Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="nav-link admin-link">
              <Shield size={16} /> Admin
              {adminPendingCount > 0 && <span className="nav-notify-badge pending">{adminPendingCount}</span>}
            </Link>
          )}
          {isManager && (
            <Link to="/manager" className="nav-link">
              Manager Panel
              {managerPendingCount > 0 && <span className="nav-notify-badge pending">{managerPendingCount}</span>}
            </Link>
          )}
        </div>

        <div className="navbar-actions desktop-only">
          {isAuthenticated ? (
            <>
              {user?.role === 'student' && (
                <Link to="/dashboard?tab=saved" className="nav-fav" title="Saved hostels" aria-label="Saved hostels">
                  <Heart size={19} />
                  {favoriteCount > 0 && <span className="nav-fav-badge">{favoriteCount}</span>}
                </Link>
              )}
              <div className="user-menu">
                <span className="user-name">
                  <User size={16} /> {user?.name || user?.email?.split('@')[0]}
                </span>
                {isManager && <span className="role-badge manager">🏢 Manager</span>}
                {isAdmin && <span className="role-badge admin">🛡️ Admin</span>}
                <button onClick={handleLogout} className="btn-logout">
                  <LogOut size={16} /> Logout
                </button>
              </div>
            </>
          ) : (
            <div className="auth-buttons">
              <Link to="/login" className="btn-login">Login</Link>
              <Link to="/register" className="btn-register">Sign Up</Link>
            </div>
          )}
        </div>

        <button 
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="mobile-menu">
          <Link to="/search" onClick={() => setMobileMenuOpen(false)}>Browse hostels</Link>
          <Link to="/#how-it-works" onClick={() => setMobileMenuOpen(false)}>How it works</Link>
          {isAuthenticated && user?.role === 'student' && (
            <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>
              Dashboard
              {studentUnreadCount > 0 && <span className="nav-notify-badge">{studentUnreadCount}</span>}
            </Link>
          )}
          {isAuthenticated && user?.role === 'student' && favoriteCount > 0 && (
            <Link to="/dashboard?tab=saved" onClick={() => setMobileMenuOpen(false)}>
              Saved Hostels <span className="nav-count-badge">{favoriteCount}</span>
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" onClick={() => setMobileMenuOpen(false)}>
              Admin Panel
              {adminPendingCount > 0 && <span className="nav-notify-badge pending">{adminPendingCount}</span>}
            </Link>
          )}
          {isManager && (
            <Link to="/manager" onClick={() => setMobileMenuOpen(false)}>
              Manager Panel
              {managerPendingCount > 0 && <span className="nav-notify-badge pending">{managerPendingCount}</span>}
            </Link>
          )}
          {isAuthenticated ? (
            <button onClick={handleLogout} className="mobile-logout">Logout</button>
          ) : (
            <>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Sign Up</Link>
            </>
          )}
        </div>
      )}
    </nav>
    </>
  );
};

export default Navbar;
