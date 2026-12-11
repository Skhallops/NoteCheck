import { AccentColor, Note, ThemeMode, ViewMode } from "../types";
import Icon from "./Icon";
import pkg from "../../package.json";

interface Props {
  theme: ThemeMode;
  accent: AccentColor;
  viewMode: ViewMode;
  onTheme: (t: ThemeMode) => void;
  onAccent: (a: AccentColor) => void;
  onViewMode: (v: ViewMode) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onClearAll: () => void;
  noteCount: number;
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
  onTheme,
  onAccent,
  onViewMode,
  onExport,
  onImport,
  onClearAll,
  noteCount,
  trash,
  onRestoreNote,
  onEmptyTrash,
}: Props) {
  return (
    <div className="settings-grid settings-compact" style={{ paddingBottom: 92 }}>
      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Appearance</p>
            <h3>Theme & color</h3>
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
        </div>
      </section>

      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Layout</p>
            <h3>Display</h3>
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

      <section className="setting-card">
        <div className="setting-card-head">
          <div>
            <p className="eyebrow">Data</p>
            <h3>Backup & local storage</h3>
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
              <h3>Trash</h3>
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
            <h3>NoteCheck</h3>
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
