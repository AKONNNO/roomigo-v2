// ApproveModal component — developed by Prince Korankye Akonno
import { useState } from 'react';
import { Check, AlarmClock } from 'lucide-react';
import './Modal.css';

// Shared "Approve enquiry & set payment window" modal used by both the Admin
// and Manager portals. Holds its own hours input and validates inline.
const ApproveModal = ({ onConfirm, onClose }) => {
  const [hours, setHours] = useState('48');
  const [error, setError] = useState('');

  const confirm = () => {
    const value = Number(hours);
    if (!value || value <= 0) {
      setError('Please enter a valid number of hours for the payment window.');
      return;
    }
    onConfirm(value);
  };

  return (
    <div className="approve-modal-overlay" onClick={onClose}>
      <div className="approve-modal" onClick={(ev) => ev.stopPropagation()}>
        <div className="approve-modal-icon"><AlarmClock size={28} /></div>
        <h4>Approve Enquiry &amp; Set Payment Window</h4>
        <p>How many hours does the student have to complete payment after approval?</p>
        <div className="approve-input-row">
          <input
            type="number"
            min="1"
            value={hours}
            onChange={(e) => { setHours(e.target.value); setError(''); }}
            placeholder="e.g. 48"
          />
          <span className="approve-unit">hours</span>
        </div>
        {error && <p className="approve-error">{error}</p>}
        <div className="approve-modal-actions">
          <button onClick={onClose} className="approve-cancel">Cancel</button>
          <button onClick={confirm} className="approve-confirm"><Check size={16} /> Approve</button>
        </div>
      </div>
    </div>
  );
};

export default ApproveModal;
