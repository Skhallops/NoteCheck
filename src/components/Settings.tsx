import { useState } from "react";
import { AccentColor, Note, TextSize, ThemeMode, ViewMode } from "../types";
import type { TagSummary } from "../utils/tags";
import { normalizeTag } from "../utils/tags";
import Icon from "./Icon";
import pkg from "../../package.json";

interface Props {
  theme: ThemeMode;
  accent: AccentColor;
  viewMode: ViewMode;
  haptics: boolean;
  textSize: TextSize;
  onTheme: (t: ThemeMode) => void;
  onAccent: (a: AccentColor) => void;
  onViewMode: (v: ViewMode) => void;
  onHaptics: (v: boolean) => void;
  onTextSize: (v: TextSize) => void;
  onExport: () => void;
  onExportMarkdown: () => void;
  onImport: (file: File) => void;
  onClearAll: () => void;
  noteCount: number;
  tags: TagSummary[];
  onRenameTag: (from: string, to: string) => void;
  onDeleteTag: (tag: string) => void;
  trash: Note[];
  onRestoreNote: (id: string) => void;
  onEmptyTrash: () => void;
}

const deletedLabel = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "recently";
};

const ACCENTS: { id: AccentColor; label: string }[] = [
  { id: "blue", label: "Blue" },
  { id: "teal", label: "Teal" },
  { id: "amber", label: "Amber" },
  { id: "coral", label: "Coral" },
  { id: "violet", label: "Violet" },
];

export default function Settings({
  theme,
  accent,
  viewMode,
  haptics,
  textSize,
  onTheme,
  onAccent,
  onViewMode,
  onHaptics,
  onTextSize,
  onExport,
  onExportMarkdown,
  onImport,
  onClearAll,
  noteCount,
  tags,
  onRenameTag,
  onDeleteTag,
  trash,
  onRestoreNote,
  onEmptyTrash,
}: Props) {
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState("");
  const [tagError, setTagError] = useState("");

  const beginTagRename = (tag: string) => {
    setEditingTag(tag);
    setTagDraft(tag);
    setTagError("");
  };

  const cancelTagRename = () => {
    setEditingTag(null);
    setTagDraft("");
    setTagError("");
  };

  const submitTagRename = () => {
    if (!editingTag) return;
    const next = normalizeTag(tagDraft);
    if (!next) {
      setTagError("Enter a tag name.");
      return;
    }
    if (next === editingTag) {
      cancelTagRename();
      return;
    }
    onRenameTag(editingTag, next);
    setEditingTag(null);
    setTagDraft("");
    setTagError("");
  };

  return (
    <div className="settings-grid settings-compact" style={{ paddingBottom: 92 }}>
      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Appearance</p>
            <h2>Theme & color</h2>
            <p>Minimal look, saved on this device.</p>
          </div>
        </div>

        <div className="setting-rows">
          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Theme</span>
              <span className="setting-desc">Defaults to device theme until you change it.</span>
            </div>
            <div className="setting-row-control">
              <div className="segmented compact" role="group" aria-label="Theme">
                <button className={theme === "light" ? "active" : ""} aria-pressed={theme === "light"} onClick={() => onTheme("light")}>
                  Light
                </button>
                <button className={theme === "dark" ? "active" : ""} aria-pressed={theme === "dark"} onClick={() => onTheme("dark")}>
                  Dark
                </button>
              </div>
            </div>
          </div>

          <div className="setting-row setting-row-stack">
            <div className="setting-row-main">
              <span className="setting-label">Accent color</span>
              <span className="setting-desc">Used for buttons, highlights, and progress.</span>
            </div>
            <div className="setting-row-control">
              <div className="swatches compact" role="group" aria-label="Accent color">
                {ACCENTS.map((a) => (
                  <div key={a.id} className="swatch-wrapper">
                    <button
                      className={`swatch ${a.id} ${accent === a.id ? "active" : ""}`}
                      aria-label={`${a.label} accent`}
                      aria-pressed={accent === a.id}
                      onClick={() => onAccent(a.id)}
                      title={a.label}
                    >
                      {accent === a.id && <Icon name="check" size={16} />}
                    </button>
                    <span className="swatch-label">{a.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Haptic feedback</span>
              <span className="setting-desc">A light tap when checking items and saving.</span>
            </div>
            <div className="setting-row-control">
              <div className="segmented compact" role="group" aria-label="Haptic feedback">
                <button className={haptics ? "active" : ""} aria-pressed={haptics} onClick={() => onHaptics(true)}>
                  On
                </button>
                <button className={!haptics ? "active" : ""} aria-pressed={!haptics} onClick={() => onHaptics(false)}>
                  Off
                </button>
              </div>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Text size</span>
              <span className="setting-desc">Adjusts note text, UI labels, and checklist items.</span>
            </div>
            <div className="setting-row-control">
              <div className="segmented compact" role="group" aria-label="Text size">
                <button className={textSize === "normal" ? "active" : ""} aria-pressed={textSize === "normal"} onClick={() => onTextSize("normal")}>
                  Normal
                </button>
                <button className={textSize === "large" ? "active" : ""} aria-pressed={textSize === "large"} onClick={() => onTextSize("large")}>
                  Large
                </button>
                <button className={textSize === "xlarge" ? "active" : ""} aria-pressed={textSize === "xlarge"} onClick={() => onTextSize("xlarge")}>
                  Extra large
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Layout</p>
            <h2>Display</h2>
            <p>Choose how notes are shown on Home.</p>
          </div>
        </div>
        <div className="setting-rows">
          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Default view</span>
              <span className="setting-desc">List is compact. Grid is more visual.</span>
            </div>
            <div className="setting-row-control">
              <div className="segmented compact" role="group" aria-label="Layout">
                <button className={viewMode === "list" ? "active" : ""} aria-pressed={viewMode === "list"} onClick={() => onViewMode("list")}>
                  <Icon name="list" size={15} />
                  <span>List</span>
                </button>
                <button className={viewMode === "grid" ? "active" : ""} aria-pressed={viewMode === "grid"} onClick={() => onViewMode("grid")}>
                  <Icon name="grid" size={15} />
                  <span>Grid</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {tags.length > 0 && (
        <section className="setting-card">
          <div className="setting-card-head">
            <div>
              <p className="eyebrow">Organize</p>
              <h2>Tags</h2>
              <p>Rename or remove a tag across every item.</p>
            </div>
            <span className="setting-count">{tags.length}</span>
          </div>
          <div className="tag-manage-list">
            {tags.map(({ tag, count }) => (
              editingTag === tag ? (
                <form
                  key={tag}
                  className="tag-manage-row tag-manage-edit"
                  onSubmit={(e) => { e.preventDefault(); submitTagRename(); }}
                >
                  <input
                    className="tag-edit-input"
                    type="text"
                    value={tagDraft}
                    onChange={(e) => { setTagDraft(e.target.value); setTagError(""); }}
                    onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cancelTagRename(); } }}
                    aria-label={`Rename tag ${tag}`}
                    aria-invalid={tagError ? true : undefined}
                    autoFocus
                  />
                  <div className="tag-edit-actions">
                    <button className="ghost-btn compact-btn" type="button" onClick={cancelTagRename}>Cancel</button>
                    <button className="primary-btn compact-btn" type="submit">Save</button>
                  </div>
                  {tagError && <p className="tag-error" role="alert">{tagError}</p>}
                </form>
              ) : (
                <div key={tag} className="tag-manage-row">
                  <div className="tag-manage-main">
                    <span className="tag tag-static">#{tag}</span>
                    <span className="tag-count">{count} item{count === 1 ? "" : "s"}</span>
                  </div>
                  <div className="tag-manage-actions">
                    <button className="icon-btn" type="button" aria-label={`Rename tag ${tag}`} title="Rename tag" onClick={() => beginTagRename(tag)}>
                      <Icon name="edit" size={16} />
                    </button>
                    <button className="icon-btn danger-text" type="button" aria-label={`Remove tag ${tag} from all items`} title="Remove tag" onClick={() => onDeleteTag(tag)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              )
            ))}
          </div>
        </section>
      )}

      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Data</p>
            <h2>Backup & local storage</h2>
            <p>Your notes stay on this device.</p>
          </div>
          <span className="setting-count">{noteCount} item{noteCount === 1 ? "" : "s"}</span>
        </div>
        <div className="setting-rows">
          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Export backup</span>
              <span className="setting-desc">Save a JSON backup, including trash.</span>
            </div>
            <div className="setting-row-control">
              <button className="ghost-btn setting-action-btn" onClick={onExport}>
                <Icon name="download" size={15} />
                <span>Export</span>
              </button>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Export Markdown</span>
              <span className="setting-desc">One portable .md file for reading or moving elsewhere.</span>
            </div>
            <div className="setting-row-control">
              <button className="ghost-btn setting-action-btn" onClick={onExportMarkdown}>
                <Icon name="download" size={15} />
                <span>Markdown</span>
              </button>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label">Import backup</span>
              <span className="setting-desc">Merge or restore from a backup.</span>
            </div>
            <div className="setting-row-control">
              <label className="ghost-btn setting-action-btn file-btn">
                <Icon name="upload" size={15} />
                <span>Import</span>
                <input
                  type="file"
                  aria-label="Import backup file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImport(f);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row-main">
              <span className="setting-label danger-text">Clear all data</span>
              <span className="setting-desc">Removes local notes from this device.</span>
            </div>
            <div className="setting-row-control">
              <button className="danger-btn setting-action-btn" onClick={onClearAll}>
                Clear
              </button>
            </div>
          </div>
        </div>
      </section>

      {trash.length > 0 && (
        <section className="setting-card">
          <div className="setting-card-head">
            <div>
              <p className="eyebrow">Data</p>
              <h2>Trash</h2>
              <p>Deleted items are kept for 30 days.</p>
            </div>
            <span className="setting-count">{trash.length}</span>
          </div>
          <div className="setting-rows">
            {trash.map((n) => (
              <div className="setting-row" key={n.id}>
                <div className="setting-row-main">
                  <span className="setting-label">{n.title || (n.type === "checklist" ? "Untitled checklist" : "Untitled note")}</span>
                  <span className="setting-desc">Deleted {deletedLabel(n.deletedAt)}</span>
                </div>
                <div className="setting-row-control">
                  <button className="ghost-btn setting-action-btn" onClick={() => onRestoreNote(n.id)}>Restore</button>
                </div>
              </div>
            ))}
            <div className="setting-row">
              <div className="setting-row-main">
                <span className="setting-label danger-text">Empty trash</span>
                <span className="setting-desc">Permanently deletes everything above.</span>
              </div>
              <div className="setting-row-control">
                <button className="danger-btn setting-action-btn" onClick={onEmptyTrash}>Empty</button>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="setting-card about-card">
        <div className="setting-card-head" style={{ marginBottom: 0 }}>
          <div>
            <p className="eyebrow">About</p>
            <h2>NoteCheck</h2>
            <p>Notes &amp; checklists that stay on your device.</p>
          </div>
          <span className="setting-count">v{pkg.version}</span>
        </div>
        <div className="about-facts" role="list" aria-label="App properties">
          <span className="about-fact" role="listitem">Local-first</span>
          <span className="about-fact" role="listitem">Works offline</span>
          <span className="about-fact" role="listitem">No account</span>
        </div>
      </section>
    </div>
  );
}
