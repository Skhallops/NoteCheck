import { useEffect, useRef } from "react";
import type { NoteType } from "../types";
import { NOTE_TEMPLATES, type NoteTemplate } from "../data/templates";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { useBackToClose } from "../hooks/useBackToClose";
import { useSheetDrag } from "../hooks/useSheetDrag";
import Icon from "./Icon";

interface Props {
  onCreate: (type: NoteType) => void;
  onTemplate: (template: NoteTemplate) => void;
  onClose: () => void;
}

export default function CreateSheet({ onCreate, onTemplate, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const grabRef = useRef<HTMLDivElement | null>(null);

  useDialogFocus(panelRef);
  useBackToClose(true, onClose);
  useSheetDrag(panelRef, grabRef, onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const body = document.body;
    const count = Number(body.dataset.modalCount || "0");
    body.dataset.modalCount = String(count + 1);
    body.classList.add("modal-open");
    return () => {
      const next = Number(body.dataset.modalCount || "1") - 1;
      if (next <= 0) {
        delete body.dataset.modalCount;
        body.classList.remove("modal-open");
      } else {
        body.dataset.modalCount = String(next);
      }
    };
  }, []);

  return (
    <div
      className="modal-backdrop create-backdrop"
      data-modal-open
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal create-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-sheet-title"
      >
        <div className="sheet-grab" ref={grabRef} aria-hidden="true"><span /></div>
        <div className="modal-header create-header">
          <div>
            <p className="eyebrow">Quick create</p>
            <h2 id="create-sheet-title">What are you adding?</h2>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close create menu">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="modal-body create-body">
          <div className="create-kinds">
            <button className="create-kind" type="button" autoFocus onClick={() => onCreate("note")}>
              <span className="create-kind-icon" aria-hidden="true"><Icon name="note" size={20} /></span>
              <span className="create-kind-copy">
                <strong>Note</strong>
                <small>Write something down</small>
              </span>
              <Icon name="chevron-right" size={16} />
            </button>
            <button className="create-kind" type="button" onClick={() => onCreate("checklist")}>
              <span className="create-kind-icon" aria-hidden="true"><Icon name="checklist" size={20} /></span>
              <span className="create-kind-copy">
                <strong>Checklist</strong>
                <small>Track a list of tasks</small>
              </span>
              <Icon name="chevron-right" size={16} />
            </button>
          </div>

          <div className="create-template-head">
            <h3>Start from a template</h3>
            <p>Pre-filled and ready to edit.</p>
          </div>

          <div className="template-grid">
            {NOTE_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                className={`template-card color-${template.color}`}
                onClick={() => onTemplate(template)}
                aria-label={`Create ${template.title} from template`}
              >
                <span className="template-card-top">
                  <span className="template-icon" aria-hidden="true">
                    <Icon name={template.type === "checklist" ? "checklist" : "note"} size={17} />
                  </span>
                  <span className={`badge ${template.type === "checklist" ? "accent" : ""}`}>{template.type}</span>
                </span>
                <strong>{template.title}</strong>
                <span>{template.description}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
