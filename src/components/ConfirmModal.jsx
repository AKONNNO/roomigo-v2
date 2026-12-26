// ConfirmModal component — developed by Prince Korankye Akonno
import { AlertTriangle, Check } from 'lucide-react';
import './Modal.css';

// Styled in-app confirmation dialog (replaces window.confirm). Renders a
// danger-styled confirm action when `danger` is true.
const ConfirmModal = ({ title, message, confirmLabel = 'Confirm', danger = true, onConfirm, onClose }) => (
  <div className="confirm-modal-overlay" onClick={onClose}>
    <div className="confirm-modal" onClick={(ev) => ev.stopPropagation()}>
      <div className={`confirm-modal-icon${danger ? ' danger' : ''}`}>
        <AlertTriangle size={28} />
      </div>
      <h4>{title}</h4>
      {message && <p>{message}</p>}
      <div className="confirm-modal-actions">
        <button onClick={onClose} className="confirm-cancel">Cancel</button>
        <button onClick={onConfirm} className={danger ? 'confirm-danger' : 'approve-confirm'}>
          {!danger && <Check size={16} />} {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export default ConfirmModal;
