// Payment page — developed by Prince Korankye Akonno
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Smartphone, CreditCard, Lock, BadgeCheck, ArrowLeft, ShieldCheck, Timer } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useBooking } from '../context/useBooking';
import { useProperty } from '../context/useProperty';
import { isExpired, formatCountdown, MOMO_PROVIDERS } from '../utils/payment';
import useCountdown from '../hooks/useCountdown';
import usePageTitle from '../hooks/usePageTitle';
import './Payment.css';

// Hosted Paystack payment page the student is sent to for payment. Fixed
// constant — never derived from user input (avoids open-redirect issues).
const PAYSTACK_SHOP_URL = 'https://paystack.shop/pay/015uyko2mg';

const Payment = () => {
  const { enquiryId } = useParams();
  const { user } = useAuth();
  const { enquiries, loading } = useBooking();
  const { getProperty } = useProperty();

  const enquiry = enquiries.find(e => String(e.id) === String(enquiryId));
  const property = enquiry ? getProperty(enquiry.propertyId) : null;

  const [method, setMethod] = useState(null); // 'momo' | 'card'
  const [provider, setProvider] = useState(null);
  const [phone, setPhone] = useState(user?.phone || '');
  const [error, setError] = useState('');

  // Live countdown to the payment deadline (ticks every second).
  const remaining = useCountdown(enquiry?.paymentDeadline);
  usePageTitle(enquiry ? `Pay for ${enquiry.propertyName}` : 'Secure Payment — Roomigo');

  if (!enquiry) {
    return (
      <div className="payment-page">
        <div className="payment-not-found">
          <h2>{loading ? 'Loading...' : 'Payment link not found'}</h2>
          <p>{loading ? 'Fetching your enquiry details…' : 'This enquiry no longer exists or the payment link is invalid.'}</p>
          <Link to="/dashboard" className="payment-btn-secondary">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  const expired = isExpired(enquiry);
  const alreadyPaid = enquiry.paymentStatus === 'paid';
  const amount = Number(enquiry.amount) || (property?.price || 0);

  const handleProceed = () => {
    if (!method) {
      setError('Please choose a payment method first.');
      return;
    }
    if (method === 'momo' && !provider) {
      setError('Please choose your mobile money network.');
      return;
    }
    if (method === 'momo' && (!phone || phone.replace(/\D/g, '').length < 9)) {
      setError('Please enter a valid mobile money number.');
      return;
    }
    setError('');
    // NOTE: the amount is intentionally NOT passed to the payment page. The
    // Paystack shop link is a fixed merchant checkout configured on the
    // Paystack dashboard, so the price is controlled there.
    // Opens in a new tab so the student can return to Roomigo afterwards.
    window.open(PAYSTACK_SHOP_URL, '_blank', 'noopener,noreferrer');
  };

  const renderStatus = () => {
    if (alreadyPaid) {
      return (
        <div className="payment-alert paid">
          <BadgeCheck size={20} />
          <span>This enquiry has already been paid. Thank you!</span>
        </div>
      );
    }
    if (expired) {
      return (
        <div className="payment-alert expired">
          <Timer size={20} />
          <span>The payment deadline for this enquiry has passed. Please contact the hostel manager.</span>
        </div>
      );
    }
    if (enquiry.status === 'approved') {
      return (
        <div className="payment-alert approved">
          <Timer size={20} />
          <span>Your enquiry was approved! Please complete payment within <strong>{remaining != null ? formatCountdown(remaining) : '—'}</strong>.</span>
        </div>
      );
    }
    return (
      <div className="payment-alert warning">
        <Timer size={20} />
        <span>This enquiry has not been approved yet. You can only pay after a manager approves it.</span>
      </div>
    );
  };

  return (
    <div className="payment-page">
      <div className="payment-container">
        <Link to="/dashboard" className="payment-back"><ArrowLeft size={16} /> Back to Dashboard</Link>

        <div className="payment-card">
          <div className="payment-card-header">
            <div className="payment-icon"><Smartphone size={28} /></div>
            <div>
              <h1>Secure Payment</h1>
              <p>{property?.name || enquiry.propertyName}</p>
            </div>
            <div className="payment-amount">
              <span className="amount-label">Amount due</span>
              <span className="amount-value">GHS {amount.toLocaleString()}</span>
              {enquiry.priceType && <span className="amount-type">{enquiry.priceType}{enquiry.roomType ? ` • ${enquiry.roomType} in a room` : ''}</span>}
            </div>
          </div>

          {renderStatus()}

          {!alreadyPaid && !expired && enquiry.status === 'approved' && (
            <>
              <fieldset className="payment-step">
                <legend><span className="step-num">1</span> Choose payment method</legend>
                <div className="method-grid">
                  <button
                    type="button"
                    className={`method-card ${method === 'momo' ? 'selected' : ''}`}
                    onClick={() => { setMethod('momo'); setError(''); }}
                  >
                    <Smartphone size={26} />
                    <span className="method-title">Mobile Money</span>
                    <span className="method-desc">MTN, Telecel or AirtelTigo</span>
                  </button>
                  <button
                    type="button"
                    className={`method-card ${method === 'card' ? 'selected' : ''}`}
                    onClick={() => { setMethod('card'); setError(''); }}
                  >
                    <CreditCard size={26} />
                    <span className="method-title">Bank Card</span>
                    <span className="method-desc">Visa, Mastercard, Verve</span>
                  </button>
                </div>
              </fieldset>

              {method === 'momo' && (
                <fieldset className="payment-step">
                  <legend><span className="step-num">2</span> Choose your mobile money network</legend>
                  <div className="provider-grid">
                    {MOMO_PROVIDERS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        className={`provider-card ${provider === p.id ? 'selected' : ''}`}
                        onClick={() => { setProvider(p.id); setError(''); }}
                      >
                        <span className="provider-logo" style={{ background: p.color, color: p.text }}>
                          {p.icon}
                        </span>
                        <span className="provider-label">{p.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="phone-field">
                    <label>Mobile money number</label>
                    <input
                      type="tel"
                      placeholder="e.g. 024 123 4567"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </fieldset>
              )}

              {method === 'card' && (
                <fieldset className="payment-step">
                  <legend><span className="step-num">2</span> Card payment</legend>
                  <p className="card-hint">
                    <CreditCard size={16} /> You will be taken to the secure Paystack checkout to enter your card details.
                  </p>
                </fieldset>
              )}

              {error && <div className="payment-error">{error}</div>}

              <div className="payment-actions">
                <button onClick={handleProceed} className="paystack-btn">
                  <Lock size={16} /> Proceed to Paystack
                </button>
                <p className="secure-note">
                  <ShieldCheck size={14} /> Secured by Paystack. Your payment details are encrypted.
                </p>
              </div>
            </>
          )}

          {alreadyPaid && (
            <div className="payment-actions">
              <Link to="/dashboard" className="paystack-btn">Go to Dashboard</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Payment;
