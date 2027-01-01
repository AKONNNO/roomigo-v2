// Manager page — developed by Prince Korankye Akonno
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Check, X, Eye, MessageSquare, LogOut, ClipboardList, Package, Timer, BadgeCheck } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import PropertyForm from '../components/PropertyForm';
import ApproveModal from '../components/ApproveModal';
import buildProperty from '../utils/buildProperty';
import { isExpired } from '../utils/payment';
import useCountdown from '../hooks/useCountdown';
import usePageTitle from '../hooks/usePageTitle';
import './Manager.css';

// Renders one enquiry row. Extracted so the live payment countdown hook can run
// per-row (hooks cannot be called inside a .map() loop).
const ManagerEnquiryRow = ({ e, updateEnquiryStatus, markAsPaid, onApprove }) => {
  const remaining = useCountdown(e.paymentDeadline || null);
  const expired = isExpired(e);
  const awaitingPayment = e.status === 'approved' && e.paymentStatus !== 'paid';

  const handleMarkPaid = () => {
    if (window.confirm(`Mark ${e.name}'s payment for ${e.propertyName} as paid?`)) {
      markAsPaid(e.id);
    }
  };

  const renderStatus = () => {
    if (e.paymentStatus === 'paid') return <span className="status approved">Paid</span>;
    if (awaitingPayment && expired) return <span className="status expired">Expired</span>;
    if (awaitingPayment) return <span className="status approved">Awaiting payment</span>;
    return <span className={`status ${e.status}`}>{e.status}</span>;
  };

  return (
    <tr key={e.id}>
      <td>{e.propertyName}</td>
      <td>{e.name}</td>
      <td>{e.email}</td>
      <td className="msg-cell">{e.message}</td>
      <td>
        {renderStatus()}
        {awaitingPayment && !expired && remaining != null && (
          <span className="pay-deadline">Window: {Math.floor(remaining / 3600000)}h {Math.floor((remaining % 3600000) / 60000)}m left</span>
        )}
      </td>
      <td>
        {e.status === 'pending' && (
          <>
            <button onClick={() => onApprove(e.id)} className="action-btn approve" title="Approve (set payment window)"><Check size={16} /></button>
            <button onClick={() => updateEnquiryStatus(e.id, 'rejected')} className="action-btn reject"><X size={16} /></button>
          </>
        )}
        {awaitingPayment && expired && (
          <button onClick={() => onApprove(e.id)} className="action-btn approve" title="Re-approve with a fresh payment window">
            <Timer size={16} /> Re-approve
          </button>
        )}
        {awaitingPayment && (
          <button onClick={handleMarkPaid} className="action-btn approve" title="Mark as paid (confirmed outside Roomigo)">
            <BadgeCheck size={16} />
          </button>
        )}
      </td>
    </tr>
  );
};

const Manager = () => {
  const { user, logout } = useAuth();
  const { enquiries, bookings, updateEnquiryStatus, approveEnquiry, markAsPaid, updateBookingStatus } = useBooking();
  const { propertiesList, addProperty, updateProperty, updateInventory, updateRoomAvailability } = useProperty();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('properties');
  const [editing, setEditing] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [approveId, setApproveId] = useState(null);

  usePageTitle(user ? `${user.name}'s Manager Portal — Roomigo` : 'Manager Portal — Roomigo');

  if (!user) return null;

  // The manager only sees the properties they own (matched by manager email).
  // No fallback: an unset-up manager sees an empty list plus the setup banner.
  const managedProperties = propertiesList.filter(p => p.manager?.email === user.email);
  const ids = managedProperties.map(p => p.id);
  const managedEnquiries = enquiries.filter(e => ids.includes(e.propertyId) || managedProperties.some(p => p.name === e.propertyName));
  const managedBookings = bookings.filter(b => ids.includes(b.propertyId) || managedProperties.some(p => p.name === b.propertyName));

  // New/edit listings fall back to the logged-in manager's name + email when
  // the form leaves the manager fields blank.
  const defaultManager = { name: user.name, email: user.email };

  const handleAdd = async (form) => {
    const res = await addProperty(buildProperty(form, defaultManager));
    if (res && !res.success) { window.alert(res.message || 'Could not save your listing.'); return; }
    setShowAddForm(false);
  };
  const handleEdit = async (form) => {
    const res = await updateProperty(editing.id, buildProperty(form, defaultManager));
    if (res && !res.success) { window.alert(res.message || 'Could not save your changes.'); return; }
    setEditing(null);
  };
  const handleInventoryChange = (id, value) => {
    updateInventory(id, value).then(res => {
      if (res && !res.success) window.alert(res.message || 'Could not update inventory.');
    });
  };
  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <div className="manager-dashboard">
      <header className="manager-header">
        <div className="manager-header-content">
          <div className="manager-logo"><Building2 size={26} /><span>Manager Portal</span></div>
          <div className="manager-header-actions">
            <span className="manager-name">{user.name} <span className="role-badge manager">🏢 Hostel Manager</span></span>
            <button onClick={() => navigate('/')} className="back-to-site"><Eye size={18} /> View Site</button>
            <button onClick={handleLogout} className="manager-logout"><LogOut size={18} /> Logout</button>
          </div>
        </div>
      </header>

      <div className="manager-container">
        <div className="manager-greeting">
          <h1>Welcome, {user.name} 👋</h1>
          <p>Oversee your property listings, audit room availability, and process student reservation requests.</p>
          {managedProperties.length === 0 && (
            <div className="manager-setup-banner">
              <p><strong>Set up your hostel!</strong> Add your hostel name, images, room spaces and amenities to start receiving student enquiries.</p>
              <button onClick={() => { setActiveTab('properties'); setShowAddForm(true); }} className="add-property-btn">+ Add My Hostel</button>
            </div>
          )}
        </div>

        <div className="manager-tabs">
          <button className={`tab-btn ${activeTab === 'properties' ? 'active' : ''}`} onClick={() => setActiveTab('properties')}><Building2 size={18} /> My Properties ({managedProperties.length})</button>
          <button className={`tab-btn ${activeTab === 'enquiries' ? 'active' : ''}`} onClick={() => setActiveTab('enquiries')}><MessageSquare size={18} /> Enquiries ({managedEnquiries.filter(e => e.status === 'pending').length})</button>
          <button className={`tab-btn ${activeTab === 'bookings' ? 'active' : ''}`} onClick={() => setActiveTab('bookings')}><ClipboardList size={18} /> Reservations ({managedBookings.length})</button>
        </div>

        <div className="manager-content">
          {activeTab === 'properties' && (
            <div className="manager-properties">
              <div className="section-toolbar">
                <h3>Property Listings & Inventory</h3>
                <button className="add-property-btn" onClick={() => { setShowAddForm(!showAddForm); setEditing(null); }}>{showAddForm ? 'Close Form' : '+ Add New Listing'}</button>
              </div>

              {showAddForm && (
                <div className="form-panel">
                  <h4>New Property Listing</h4>
                  <PropertyForm onSubmit={handleAdd} onCancel={() => setShowAddForm(false)} submitLabel="Create Listing" />
                </div>
              )}

              {editing && (
                <div className="form-panel">
                  <h4>Edit: {editing.name}</h4>
                  <PropertyForm initialData={editing} onSubmit={handleEdit} onCancel={() => setEditing(null)} submitLabel="Save Changes" />
                </div>
              )}

              <div className="manager-prop-list">
                {managedProperties.map(p => {
                  const onEdit = () => setEditing(p);
                  const onView = () => navigate(`/property/${p.id}`);
                  const onInv = (e) => handleInventoryChange(p.id, e.target.value);
                  const roomTypes = Array.isArray(p.roomTypes) ? p.roomTypes : [];
                  const availabilityFor = (rt) => {
                    const value = Number(p.roomAvailability && p.roomAvailability[rt]);
                    return !Number.isNaN(value) ? value : (Number(p.availableRooms) || 0);
                  };

                  return (
                    <div key={p.id} className="manager-prop-card">
                      <img src={p.images?.[0]} alt={p.name} className="prop-thumb" loading="lazy" />
                      <div className="prop-details">
                        <div className="prop-title-row">
                          <h4>{p.name}</h4>
                          {p.verified ? <span className="verify-flag yes"><Check size={12} /> Verified</span> : <span className="verify-flag no">Unverified</span>}
                        </div>
                        <p className="prop-address">{p.address} • {p.distance}</p>
                        <p className="prop-price">GHS {p.price.toLocaleString()} <small>{p.priceType}</small></p>
                        <div className="inventory-row">
                          <label><Package size={14} /> Available Rooms:</label>
                          <input type="number" min="0" max={p.rooms} value={p.availableRooms} onChange={onInv} className="inventory-input" />
                          <span className="of-total">of {p.rooms}</span>
                        </div>
                        {roomTypes.length > 0 && (
                          <div className="room-type-inventory">
                            <label className="room-type-label">Rooms available per type:</label>
                            <div className="room-type-grid">
                              {roomTypes.map(rt => (
                                <div className="room-type-field" key={rt}>
                                  <span className="room-type-name">{rt}-in-a-room</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max={p.rooms}
                                    value={availabilityFor(rt)}
                                    onChange={(e) => {
                                      updateRoomAvailability(p.id, rt, Number(e.target.value)).then(res => {
                                        if (res && !res.success) window.alert(res.message || 'Could not update availability.');
                                      });
                                    }}
                                    className="inventory-input"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="prop-actions">
                        <button onClick={onEdit} className="edit-btn">Edit</button>
                        <button onClick={onView} className="view-btn">View</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}


          {activeTab === 'enquiries' && (
            <div className="manager-table">
              <h3>Student Enquiries for Your Properties</h3>
              {managedEnquiries.length > 0 ? (
                <table>
                  <thead><tr><th>Property</th><th>Student</th><th>Email</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {managedEnquiries.map(e => (
                      <ManagerEnquiryRow key={e.id} e={e} updateEnquiryStatus={updateEnquiryStatus} markAsPaid={markAsPaid} onApprove={setApproveId} />
                    ))}
                  </tbody>
                </table>
              ) : <p className="no-data">No enquiries for your properties yet.</p>}
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="manager-table">
              <h3>Reservation Requests</h3>
              {managedBookings.length > 0 ? (
                <table>
                  <thead><tr><th>Property</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
                  <tbody>
                    {managedBookings.map(b => (
                      <tr key={b.id}>
                        <td>{b.propertyName || 'N/A'}</td>
                        <td><span className={`status ${b.status}`}>{b.status}</span></td>
                        <td>{new Date(b.createdAt).toLocaleDateString()}</td>
                        <td>
                          {b.status === 'pending' && (
                            <>
                              <button onClick={() => updateBookingStatus(b.id, 'approved')} className="action-btn approve"><Check size={16} /></button>
                              <button onClick={() => updateBookingStatus(b.id, 'rejected')} className="action-btn reject"><X size={16} /></button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="no-data">No reservation requests yet.</p>}
            </div>
          )}
        </div>
      </div>

      {approveId != null && (
        <ApproveModal
          onConfirm={(hours) => { approveEnquiry(approveId, hours); setApproveId(null); }}
          onClose={() => setApproveId(null)}
        />
      )}
    </div>
  );
};

export default Manager;
