// BookingContext — developed by Prince Korankye Akonno
// Enquiries and bookings persist in localStorage keyed by user id. They were
// previously backed by Postgres (public.enquiries / public.bookings); they now
// live locally so the enquiry -> approval -> payment flow keeps working without
// depending on the hosted Supabase services (see AI_RULES.md). The public
// camelCase shapes are unchanged, so all pages keep working as-is.
import { useState, useEffect, useCallback } from 'react';
import { BookingContext } from './booking-context';
import { useAuth } from './useAuth';
import makeId from '../utils/id';

const ENQUIRIES_KEY = 'roomigo_enquiries';
const BOOKINGS_KEY = 'roomigo_bookings';

const readAll = (key) => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveAll = (key, rows) => {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch (err) {
    // localStorage can be unavailable/quota-limited; keep in-memory working.
    console.warn(`Could not persist ${key} to localStorage:`, err.message);
  }
};

export const BookingProvider = ({ children }) => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState(() => readAll(BOOKINGS_KEY));
  const [enquiries, setEnquiries] = useState(() => readAll(ENQUIRIES_KEY));
  const [loading, setLoading] = useState(false);

  // Persist changes back to localStorage.
  useEffect(() => { saveAll(BOOKINGS_KEY, bookings); }, [bookings]);
  useEffect(() => { saveAll(ENQUIRIES_KEY, enquiries); }, [enquiries]);

  const createBooking = async (bookingData) => {
    const row = {
      id: makeId(),
      propertyId: bookingData.propertyId,
      propertyName: bookingData.propertyName,
      userId: user?.id || 'guest',
      status: 'pending',
      data: bookingData.data || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setBookings(prev => [row, ...prev]);
    return row;
  };

  const createEnquiry = async (enquiryData) => {
    const row = {
      id: makeId(),
      propertyId: enquiryData.propertyId,
      propertyName: enquiryData.propertyName,
      userId: user?.id || 'guest',
      roomType: enquiryData.roomType,
      amount: enquiryData.amount,
      priceType: enquiryData.priceType,
      name: enquiryData.name,
      email: enquiryData.email,
      phone: enquiryData.phone,
      message: enquiryData.message,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    setEnquiries(prev => [row, ...prev]);
    return row;
  };

  const updateBookingStatus = async (bookingId, status) => {
    setBookings(prev => prev.map(b =>
      String(b.id) === String(bookingId) ? { ...b, status, updatedAt: new Date().toISOString() } : b
    ));
  };

  // Set an enquiry's status. Extra fields (e.g. paymentDeadline when
  // approving) are passed through `options` and merged onto the enquiry.
  const updateEnquiryStatus = async (enquiryId, status, options = {}) => {
    setEnquiries(prev => prev.map(e => {
      if (String(e.id) !== String(enquiryId)) return e;
      const next = { ...e, status };
      if (options.approvedAt) next.approvedAt = options.approvedAt;
      if (options.paymentDeadline) next.paymentDeadline = options.paymentDeadline;
      if (options.paymentStatus) next.paymentStatus = options.paymentStatus;
      return next;
    }));
  };

  // Approve an enquiry and start the payment window. The manager supplies the
  // number of hours the student has to complete payment (e.g. 48).
  const approveEnquiry = async (enquiryId, hours = 48) => {
    const approvedAt = new Date().toISOString();
    const paymentDeadline = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    await updateEnquiryStatus(enquiryId, 'approved', {
      approvedAt,
      paymentDeadline,
      paymentStatus: 'pending'
    });
  };

  // Record a payment and mark the enquiry paid (drives the approval banner).
  const recordPayment = async (enquiryId, details = {}) => {
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiryId) ? {
      ...e,
      paymentStatus: 'paid',
      paidAt: new Date().toISOString(),
      paymentMethod: details.method || 'momo',
      paymentProvider: details.provider || '',
      paymentReference: details.reference || 'ROOMIGO-' + Math.random().toString(36).slice(2, 10).toUpperCase()
    } : e));
  };

  // Merge a server-verified enquiry into local state (used by payment flows).
  const syncEnquiryFromServer = useCallback((row) => {
    if (!row) return;
    setEnquiries(prev => {
      const exists = prev.some(e => String(e.id) === String(row.id));
      return exists
        ? prev.map(e => String(e.id) === String(row.id) ? row : e)
        : [row, ...prev];
    });
  }, []);

  // Approved enquiries still waiting for payment (drives the top banner).
  const getUserUnpaidApproved = (userId) =>
    enquiries.filter(e => e.userId === userId && e.status === 'approved' && e.paymentStatus !== 'paid');

  const getUserBookings = (userId) => bookings.filter(b => b.userId === userId);

  const getUserEnquiries = (userId) => enquiries.filter(e => e.userId === userId);

  const getPropertyBookings = (propertyId) => bookings.filter(b => b.propertyId === propertyId);

  const getPropertyEnquiries = (propertyId) => enquiries.filter(e => e.propertyId === propertyId);

  const value = {
    bookings,
    enquiries,
    loading,
    createBooking,
    createEnquiry,
    updateBookingStatus,
    updateEnquiryStatus,
    approveEnquiry,
    recordPayment,
    syncEnquiryFromServer,
    getUserUnpaidApproved,
    getUserBookings,
    getUserEnquiries,
    getPropertyBookings,
    getPropertyEnquiries
  };

  return (
    <BookingContext.Provider value={value}>
      {children}
    </BookingContext.Provider>
  );
};
