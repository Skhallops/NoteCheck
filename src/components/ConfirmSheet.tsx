import { useEffect, useRef } from "react";
import { useBackToClose } from "../hooks/useBackToClose";
import { useDialogFocus } from "../hooks/useDialogFocus";

export type ConfirmAction = {
  label: string;
  tone?: "primary" | "danger" | "ghost";
  onSelect: () => void;
};

interface Props {
  title: string;
  body?: string;
  actions: ConfirmAction[];
  onCancel: () => void;
}

export default function ConfirmSheet({ title, body, actions, onCancel }: Props) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useDialogFocus(panelRef);
  useBackToClose(true, onCancel);

  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cancelRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className="modal-backdrop confirm-backdrop"
      data-modal-open
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div ref={panelRef} className="modal confirm-sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" tabIndex={-1}>
        <div className="modal-header confirm-header">
          <h2 id="confirm-title">{title}</h2>
        </div>
        {body && (
          <div className="modal-body confirm-body">
            <p>{body}</p>
          </div>
        )}
        <div className="modal-footer confirm-footer">
          <button type="button" className="ghost-btn" onClick={onCancel}>Cancel</button>
          <div className="footer-actions">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                className={a.tone === "danger" ? "danger-btn" : a.tone === "ghost" ? "ghost-btn" : "primary-btn"}
                onClick={a.onSelect}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
