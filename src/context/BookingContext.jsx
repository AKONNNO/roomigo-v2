// BookingContext — developed by Prince Korankye Akonno
import { useState } from 'react';
import { BookingContext } from './booking-context';
import makeId from '../utils/id';

// Read a persisted array from localStorage, falling back to `fallback` when
// the stored value is missing or malformed so the app never white-screens.
const readStoredList = (key, fallback = []) => {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return fallback;
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

export const BookingProvider = ({ children }) => {
  const [bookings, setBookings] = useState(() => readStoredList('roomigo_bookings'));

  const [enquiries, setEnquiries] = useState(() => readStoredList('roomigo_enquiries'));

  const createBooking = (bookingData) => {
    const newBooking = {
      id: makeId(),
      ...bookingData,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedBookings = [...bookings, newBooking];
    setBookings(updatedBookings);
    try {
      localStorage.setItem('roomigo_bookings', JSON.stringify(updatedBookings));
    } catch (err) {
      console.warn('Could not persist bookings to localStorage:', err.message);
    }

    return newBooking;
  };

  const createEnquiry = (enquiryData) => {
    const newEnquiry = {
      id: makeId(),
      ...enquiryData,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    const updatedEnquiries = [...enquiries, newEnquiry];
    setEnquiries(updatedEnquiries);
    try {
      localStorage.setItem('roomigo_enquiries', JSON.stringify(updatedEnquiries));
    } catch (err) {
      console.warn('Could not persist enquiries to localStorage:', err.message);
    }

    return newEnquiry;
  };

  const updateBookingStatus = (bookingId, status) => {
    const updatedBookings = bookings.map(booking =>
      booking.id === bookingId
        ? { ...booking, status, updatedAt: new Date().toISOString() }
        : booking
    );
    setBookings(updatedBookings);
    localStorage.setItem('roomigo_bookings', JSON.stringify(updatedBookings));
  };

  // Set an enquiry's status. Extra fields (e.g. paymentDeadline when
  // approving) can be passed through `options` and are merged onto the enquiry.
  const updateEnquiryStatus = (enquiryId, status, options = {}) => {
    const updatedEnquiries = enquiries.map(enquiry =>
      String(enquiry.id) === String(enquiryId) ? { ...enquiry, status, ...options } : enquiry
    );
    setEnquiries(updatedEnquiries);
    localStorage.setItem('roomigo_enquiries', JSON.stringify(updatedEnquiries));
  };

  // Approve an enquiry and start the payment window. The manager supplies the
  // number of hours the student has to complete payment (e.g. 48).
  const approveEnquiry = (enquiryId, hours = 48) => {
    const approvedAt = new Date();
    const paymentDeadline = new Date(approvedAt.getTime() + hours * 60 * 60 * 1000).toISOString();
    updateEnquiryStatus(enquiryId, 'approved', {
      approvedAt: approvedAt.toISOString(),
      paymentDeadline,
      paymentStatus: 'pending'
    });
  };

  // Record a successful Paystack payment against the enquiry.
  const recordPayment = (enquiryId, details = {}) => {
    const updatedEnquiries = enquiries.map(enquiry =>
      String(enquiry.id) === String(enquiryId)
        ? {
            ...enquiry,
            paymentStatus: 'paid',
            paidAt: new Date().toISOString(),
            paymentMethod: details.method || enquiry.paymentMethod || 'Mobile Money',
            paymentProvider: details.provider || enquiry.paymentProvider || '',
            paymentReference: details.reference || 'ROOMIGO-' + Math.random().toString(36).slice(2, 10).toUpperCase()
          }
        : enquiry
    );
    setEnquiries(updatedEnquiries);
    localStorage.setItem('roomigo_enquiries', JSON.stringify(updatedEnquiries));
  };

  // Approved enquiries still waiting for payment (drives the top banner).
  const getUserUnpaidApproved = (userId) =>
    enquiries.filter(e => e.userId === userId && e.status === 'approved' && e.paymentStatus !== 'paid');

  const getUserBookings = (userId) => {
    return bookings.filter(booking => booking.userId === userId);
  };

  const getUserEnquiries = (userId) => {
    return enquiries.filter(enquiry => enquiry.userId === userId);
  };

  const getPropertyBookings = (propertyId) => {
    return bookings.filter(booking => booking.propertyId === propertyId);
  };

  const getPropertyEnquiries = (propertyId) => {
    return enquiries.filter(enquiry => enquiry.propertyId === propertyId);
  };

  const value = {
    bookings,
    enquiries,
    createBooking,
    createEnquiry,
    updateBookingStatus,
    updateEnquiryStatus,
    approveEnquiry,
    recordPayment,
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
