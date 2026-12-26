// Receipt page — developed by Prince Korankye Akonno
import { Link, useParams } from 'react-router-dom';
import { Printer, BadgeCheck, ArrowLeft, FileText } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import { providerLabel } from '../utils/payment';
import usePageTitle from '../hooks/usePageTitle';
import './Receipt.css';

// Human-friendly label for the stored payment method id.
const methodLabel = (method) => {
  if (method === 'card') return 'Bank Card';
  if (method === 'momo') return 'Mobile Money';
  return method || '—';
};

const Receipt = () => {
  const { enquiryId } = useParams();
  const { user } = useAuth();
  const { enquiries } = useBooking();
  const { getProperty } = useProperty();

  const enquiry = enquiries.find(e => String(e.id) === String(enquiryId));
  const isOwner = !!enquiry && enquiry.userId === user?.id;
  const property = enquiry ? getProperty(enquiry.propertyId) : null;

  usePageTitle(enquiry && isOwner ? 'Payment Receipt — Roomigo' : 'Receipt — Roomigo');

  if (!enquiry || !isOwner) {
    return (
      <div className="receipt-page">
        <div className="receipt-missing">
          <FileText size={40} />
          <h2>Receipt not available</h2>
          <p>This receipt does not exist or belongs to another account.</p>
          <Link to="/dashboard" className="receipt-btn secondary">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  const isPaid = enquiry.paymentStatus === 'paid';
  const amount = Number(enquiry.amount) || (property?.price || 0);
  const paidAt = enquiry.paidAt ? new Date(enquiry.paidAt) : null;

  return (
    <div className="receipt-page">
      <div className="receipt-container">
        <div className="receipt-actions">
          <Link to="/dashboard" className="receipt-back"><ArrowLeft size={16} /> Dashboard</Link>
          {isPaid && (
            <button onClick={() => window.print()} className="receipt-btn print">
              <Printer size={16} /> Print / Download PDF
            </button>
          )}
        </div>

        <div className="receipt-card">
          <div className="receipt-head">
            <div className="receipt-brand">
              <span className="receipt-logo">R</span>
              <div>
                <h1>roomigo</h1>
                <p>Student Accommodation Marketplace</p>
              </div>
            </div>
            <div className="receipt-title">
              <h2>Payment Receipt</h2>
              <span className={`receipt-status ${isPaid ? 'paid' : 'unpaid'}`}>
                <BadgeCheck size={16} /> {isPaid ? 'PAID' : 'Not paid'}
              </span>
            </div>
          </div>

          <div className="receipt-meta">
            <div>
              <span>Receipt No.</span>
              <strong>{enquiry.paymentReference || 'ROOMIGO-N/A'}</strong>
            </div>
            <div>
              <span>Issued</span>
              <strong>{paidAt ? paidAt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</strong>
            </div>
            <div>
              <span>Student</span>
              <strong>{enquiry.name || user?.name || '—'}</strong>
            </div>
          </div>

          <div className="receipt-body">
            <div className="receipt-property">
              <h3>{property?.name || enquiry.propertyName}</h3>
              <p>{enquiry.message}</p>
              {enquiry.roomType && (
                <span className="receipt-tag">{enquiry.roomType} in a Room</span>
              )}
            </div>

            <table className="receipt-table">
              <thead>
                <tr><th>Description</th><th>Amount</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    Room {enquiry.roomType ? `${enquiry.roomType}-in-a-Room` : 'booking'} at {property?.name || enquiry.propertyName}
                    {enquiry.priceType ? <em> — {enquiry.priceType}</em> : null}
                  </td>
                  <td>GHS {amount.toLocaleString()}</td>
                </tr>
              </tbody>
              {isPaid && (
                <tfoot>
                  <tr>
                    <td>Total paid</td>
                    <td><strong>GHS {amount.toLocaleString()}</strong></td>
                  </tr>
                </tfoot>
              )}
            </table>

            <div className="receipt-payment-info">
              <div><span>Payment method</span><strong>{methodLabel(enquiry.paymentMethod)}</strong></div>
              <div><span>Provider</span><strong>{enquiry.paymentProvider ? (providerLabel(enquiry.paymentProvider) || enquiry.paymentProvider) : '—'}</strong></div>
              <div><span>Reference</span><strong>{enquiry.paymentReference || '—'}</strong></div>
              <div><span>Paid on</span><strong>{paidAt ? paidAt.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</strong></div>
            </div>
          </div>

          <div className="receipt-foot">
            <p>Thank you for using Roomigo. Keep this receipt for your records.</p>
            <p className="receipt-legal">This is a system-generated receipt for the enquiry stored on file. In case of any discrepancy, please contact the hostel manager.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Receipt;
