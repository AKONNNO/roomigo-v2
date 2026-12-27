// BookingContext — developed by Prince Korankye Akonno
// Enquiries and bookings now live in Postgres (public.enquiries / public.bookings)
// with RLS: students read/write their own, managers manage their own
// properties' enquiries, admins can do everything.
import { useState, useEffect, useCallback } from 'react';
import { BookingContext } from './booking-context';
import { supabase } from '../integrations/supabase/client';
import { useAuth } from './useAuth';
import makeId from '../utils/id';

// Map a DB row back to the camelCase shape the UI has always used.
const mapEnquiryRow = (row) => ({
  id: row.id,
  propertyId: row.property_id,
  propertyName: row.property_name,
  userId: row.user_id || 'guest',
  roomType: row.room_type,
  amount: row.amount,
  priceType: row.price_type,
  name: row.name,
  email: row.email,
  phone: row.phone,
  message: row.message,
  status: row.status,
  approvedAt: row.approved_at,
  paymentDeadline: row.payment_deadline,
  paymentStatus: row.payment_status,
  paymentMethod: row.payment_method,
  paymentProvider: row.payment_provider,
  paymentReference: row.payment_reference,
  paidAt: row.paid_at,
  createdAt: row.created_at
});

const mapBookingRow = (row) => ({
  id: row.id,
  propertyId: row.property_id,
  propertyName: row.property_name,
  userId: row.user_id || 'guest',
  status: row.status,
  data: row.data,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const BookingProvider = ({ children }) => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load the enquiries/bookings this user is allowed to see (RLS enforced).
  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setLoading(false);
      return () => { active = false; };
    }
    (async () => {
      const [eRes, bRes] = await Promise.all([
        supabase.from('enquiries').select('*').order('created_at', { ascending: true }),
        supabase.from('bookings').select('*').order('created_at', { ascending: true })
      ]);
      if (!active) return;
      setEnquiries((eRes.data || []).map(mapEnquiryRow));
      setBookings((bRes.data || []).map(mapBookingRow));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [user?.id]);

  const createBooking = async (bookingData) => {
    const row = {
      id: makeId(),
      property_id: bookingData.propertyId,
      property_name: bookingData.propertyName,
      user_id: user?.id || null,
      status: 'pending',
      data: bookingData.data || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase.from('bookings').insert(row).select().single();
    if (error) {
      console.warn('Could not create booking:', error.message);
      return null;
    }
    const mapped = mapBookingRow(data);
    setBookings(prev => [mapped, ...prev]);
    return mapped;
  };

  const createEnquiry = async (enquiryData) => {
    const row = {
      id: makeId(),
      property_id: enquiryData.propertyId,
      property_name: enquiryData.propertyName,
      user_id: user?.id || null,
      name: enquiryData.name,
      email: enquiryData.email,
      phone: enquiryData.phone,
      message: enquiryData.message,
      room_type: enquiryData.roomType,
      amount: enquiryData.amount,
      price_type: enquiryData.priceType,
      status: 'pending',
      created_at: new Date().toISOString()
    };
    const { data, error } = await supabase.from('enquiries').insert(row).select().single();
    if (error) {
      console.warn('Could not create enquiry:', error.message);
      return null;
    }
    const mapped = mapEnquiryRow(data);
    setEnquiries(prev => [mapped, ...prev]);
    return mapped;
  };

  const updateBookingStatus = async (bookingId, status) => {
    const { data, error } = await supabase
      .from('bookings')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', bookingId)
      .select()
      .single();
    if (error) {
      console.warn('Could not update booking:', error.message);
      return;
    }
    setBookings(prev => prev.map(b => String(b.id) === String(bookingId) ? mapBookingRow(data) : b));
  };

  // Set an enquiry's status. Extra fields (e.g. paymentDeadline when
  // approving) are passed through `options` and merged onto the enquiry.
  const updateEnquiryStatus = async (enquiryId, status, options = {}) => {
    const updates = { status };
    if (options.approvedAt) updates.approved_at = options.approvedAt;
    if (options.paymentDeadline) updates.payment_deadline = options.paymentDeadline;
    if (options.paymentStatus) updates.payment_status = options.paymentStatus;
    const { data, error } = await supabase
      .from('enquiries')
      .update(updates)
      .eq('id', enquiryId)
      .select()
      .single();
    if (error) {
      console.warn('Could not update enquiry:', error.message);
      return;
    }
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiryId) ? mapEnquiryRow(data) : e));
  };

  // Approve an enquiry and start the payment window. The manager supplies the
  // number of hours the student has to complete payment (e.g. 48).
  const approveEnquiry = async (enquiryId, hours = 48) => {
    const approvedAt = new Date();
    const paymentDeadline = new Date(approvedAt.getTime() + hours * 60 * 60 * 1000).toISOString();
    await updateEnquiryStatus(enquiryId, 'approved', {
      approvedAt: approvedAt.toISOString(),
      paymentDeadline,
      paymentStatus: 'pending'
    });
  };

  // DEMO-ONLY payment recorder: marks an enquiry paid straight from the client.
  // In the live path this method is never called — payment is recorded only by
  // the paystack-verify Edge Function after server-side verification.
  const recordPayment = async (enquiryId, details = {}) => {
    const updates = {
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
      payment_method: details.method || 'momo',
      payment_provider: details.provider || '',
      payment_reference: details.reference || 'ROOMIGO-' + Math.random().toString(36).slice(2, 10).toUpperCase()
    };
    const { data, error } = await supabase
      .from('enquiries')
      .update(updates)
      .eq('id', enquiryId)
      .select()
      .single();
    if (error) {
      console.warn('Could not record payment:', error.message);
      return;
    }
    setEnquiries(prev => prev.map(e => String(e.id) === String(enquiryId) ? mapEnquiryRow(data) : e));
  };

  // Merge a server-verified enquiry (returned by the paystack-verify Edge
  // Function) into local state. This is the ONLY path that reflects a paid
  // status for live Paystack payments.
  const syncEnquiryFromServer = useCallback((row) => {
    if (!row) return;
    const mapped = mapEnquiryRow(row);
    setEnquiries(prev => {
      const exists = prev.some(e => String(e.id) === String(row.id));
      return exists
        ? prev.map(e => String(e.id) === String(row.id) ? mapped : e)
        : [mapped, ...prev];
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
