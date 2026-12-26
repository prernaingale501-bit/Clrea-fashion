import React, { useEffect, useRef, useId } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, Trash2, AlertCircle, X } from 'lucide-react';
import './confirm.css';

export default function ConfirmDialog({
  title,
  description,
  kind,
  action,
  onCancel,
  onConfirm,
}) {
  const ref = useRef(null);
  const id = useId();
  const Icon =
    kind === 'logout' ? LogOut : kind === 'delete' ? Trash2 : AlertCircle;
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('.confirm-cancel').focus();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      className={'staff-confirm ' + kind}
      ref={ref}
      aria-labelledby={id}
      aria-describedby={id + '-body'}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
    >
      <section>
        <button
          type="button"
          className="confirm-dismiss"
          aria-label="Close dialog"
          onClick={onCancel}
        >
          <X size={18} />
        </button>
        <div className="confirm-icon">
          <Icon size={26} />
        </div>
        <h2 id={id}>{title}</h2>
        <p id={id + '-body'}>{description}</p>
        <div className="confirm-options">
          <button type="button" className="confirm-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="confirm-accept" onClick={onConfirm}>
            {action}
          </button>
        </div>
      </section>
    </dialog>,
    document.body,
  );
}
