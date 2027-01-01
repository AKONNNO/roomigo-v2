// BookingContext — developed by Prince Korankye Akonno
// Enquiries and bookings persist in Postgres (public.enquiries / public.bookings)
// through the Supabase client, so they survive reloads, cache clears and device
// changes. RLS restricts each user to their own rows (and property owners/admins
// to the rows on their listings). Payments are recorded server-side via the
// paystack-verify edge function (a student cannot update their own enquiry row
// directly). The public camelCase shapes are unchanged, so all pages keep
// working as-is.
import { useState, useEffect, useCallback } from 'react';
import { BookingContext } from './booking-context';
import { useAuth } from './useAuth';
import { supabase } from '../integrations/supabase/client';
import makeId from '../utils/id';

const EDGE_URL = 'https://jjojzlvshkfwxgtwwpmt.supabase.co/functions/v1/paystack-verify';

const mapEnquiry = (row) => ({
  id: row.id,
  propertyId: row.property_id,
  propertyName: row.property_name,
  userId: row.user_id || 'guest',
  roomType: row.room_type,
  amount: row.amount == null ? null : Number(row.amount),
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

const mapBooking = (row) => ({
  id: row.id,
  propertyId: row.property_id,
  propertyName: row.property_name,
  userId: row.user_id || 'guest',
  status: row.status,
  data: row.data || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const BookingProvider = ({ children }) => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  // (Re)load every row the current user is allowed to see — RLS decides what
  // comes back (own rows, rows on owned listings for managers, all rows for
  // admins), so a plain SELECT is enough.
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: bRows, error: bErr }, { data: eRows, error: eErr }] = await Promise.all([
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('enquiries').select('*').order('created_at', { ascending: false })
      ]);
      if (!bErr) setBookings((bRows || []).map(mapBooking));
      if (!eErr) setEnquiries((eRows || []).map(mapEnquiry));
    } catch {
      // Offline: leave the lists empty rather than crashing the app.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, user?.id]);

  const createBooking = async (bookingData) => {
    const row = {
      id: makeId(),
      property_id: bookingData.propertyId,
      property_name: bookingData.propertyName,
      user_id: user?.id || null,
      status: 'pending',
      data: bookingData.data || null
    };
    const { data, error } = await supabase.from('bookings').insert(row).select().single();
    if (error) return { success: false, message: error.message };
    const mapped = mapBooking(data);
    setBookings(prev => [mapped, ...prev]);
    return { success: true, booking: mapped };
  };

  const createEnquiry = async (enquiryData) => {
    if (!user) {
      return { success: false, message: 'Please sign in to send an enquiry.' };
    }
    const row = {
      id: makeId(),
      property_id: enquiryData.propertyId,
      property_name: enquiryData.propertyName,
      user_id: user.id,
      room_type: enquiryData.roomType != null ? Number(enquiryData.roomType) : null,
      amount: (enquiryData.amount != null && !Number.isNaN(Number(enquiryData.amount)))
        ? Number(enquiryData.amount) : null,
      price_type: enquiryData.priceType || null,
      name: enquiryData.name || user.name || '',
      email: enquiryData.email || user.email || '',
      phone: enquiryData.phone || user.phone || '',
      message: enquiryData.message || '',
      status: 'pending',
      payment_status: 'pending'
    };
    const { data, error } = await supabase.from('enquiries').insert(row).select().single();
    if (error) return { success: false, message: error.message };
    const mapped = mapEnquiry(data);
    setEnquiries(prev => [mapped, ...prev]);
    return { success: true, enquiry: mapped };
  };

  const updateBookingStatus = async (bookingId, status) => {
    const { error } = await supabase
      .from('bookings')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', String(bookingId));
    if (error) return { success: false, message: error.message };
    setBookings(prev => prev.map(b =>
      String(b.id) === String(bookingId) ? { ...b, status, updatedAt: new Date().toISOString() } : b
    ));
    return { success: true };
  };

  // Set an enquiry's status. Extra fields (e.g. paymentDeadline when
  // approving) are passed through `options` and merged onto the enquiry.
  const updateEnquiryStatus = async (enquiryId, status, options = {}) => {
    const patch = { status };
    if (options.approvedAt) patch.approved_at = options.approvedAt;
    if (options.paymentDeadline) patch.payment_deadline = options.paymentDeadline;
    if (options.paymentStatus) patch.payment_status = options.paymentStatus;
    const { error } = await supabase
      .from('enquiries')
      .update(patch)
      .eq('id', String(enquiryId));
    if (error) return { success: false, message: error.message };
    setEnquiries(prev => prev.map(e => {
      if (String(e.id) !== String(enquiryId)) return e;
      const next = { ...e, status };
      if (options.approvedAt) next.approvedAt = options.approvedAt;
      if (options.paymentDeadline) next.paymentDeadline = options.paymentDeadline;
      if (options.paymentStatus) next.paymentStatus = options.paymentStatus;
      return next;
    }));
    return { success: true };
  };

  // Approve an enquiry and start the payment window. The manager supplies the
  // number of hours the student has to complete payment (e.g. 48).
  const approveEnquiry = async (enquiryId, hours = 48) => {
    const approvedAt = new Date().toISOString();
    const paymentDeadline = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    return updateEnquiryStatus(enquiryId, 'approved', {
      approvedAt,
      paymentDeadline,
      paymentStatus: 'pending'
    });
  };

  // Record a payment through the server-side verification function. The enquiry
  // is only marked paid after the edge function confirms the charge (or the
  // local demo path — reference "DEMO" without a live Paystack key).
  const recordPayment = async (enquiryId, details = {}) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const reference = details.reference || '';
      const res = await fetch(EDGE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: session ? `Bearer ${session.access_token}` : ''
        },
        body: JSON.stringify({
          enquiryId: String(enquiryId),
          reference,
          method: details.method || 'momo',
          provider: details.provider || '',
          phone: details.phone || '',
          demo: reference === 'DEMO'
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.ok) {
        return { success: false, message: payload.error || 'Could not record the payment.' };
      }
      if (payload.enquiry) syncEnquiryFromServer(mapEnquiry(payload.enquiry));
      return { success: true, enquiry: payload.enquiry ? mapEnquiry(payload.enquiry) : null };
    } catch (err) {
      return { success: false, message: err?.message || 'Could not reach the payment service.' };
    }
  };

  // Manually mark an enquiry as paid. Used when the student pays through the
  // external Paystack shop link — the app cannot verify that charge itself, so
  // the property owner/manager confirms it after checking their Paystack
  // dashboard. Records the payment fields directly on the enquiry.
  const markAsPaid = async (enquiryId, meta = {}) => {
    const paidAt = new Date().toISOString();
    const paymentMethod = meta.paymentMethod || 'manual';
    const paymentReference = meta.paymentReference || '';
    const { error } = await supabase
      .from('enquiries')
      .update({
        payment_status: 'paid',
        paid_at: paidAt,
        payment_method: paymentMethod,
        payment_reference: paymentReference
      })
      .eq('id', String(enquiryId));
    if (error) return { success: false, message: error.message };
    setEnquiries(prev => prev.map(e =>
      String(e.id) === String(enquiryId)
        ? { ...e, paymentStatus: 'paid', paidAt, paymentMethod, paymentReference }
        : e
    ));
    return { success: true };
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
    markAsPaid,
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
