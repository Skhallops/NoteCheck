import { AccentColor, ThemeMode, ViewMode } from "../types";
import Icon from "./Icon";

interface Props {
  theme: ThemeMode;
  accent: AccentColor;
  viewMode: ViewMode;
  onTheme: (t: ThemeMode) => void;
  onAccent: (a: AccentColor) => void;
  onViewMode: (v: ViewMode) => void;
}

const ACCENTS: AccentColor[] = ["blue", "teal", "amber", "coral", "violet"];

export default function Settings({ theme, accent, viewMode, onTheme, onAccent, onViewMode }: Props) {
  return (
    <div className="settings-grid">
      <div className="setting-card">
        <div className="setting-card-head">
          <h3>Appearance</h3>
          <p>Choose a light or dark theme. Your preference is saved on this device.</p>
        </div>
        <div className="setting-control">
          <div className="segmented segmented-full" role="group" aria-label="Theme">
            <button className={theme === "light" ? "active" : ""} aria-pressed={theme === "light"} onClick={() => onTheme("light")}>Light</button>
            <button className={theme === "dark" ? "active" : ""} aria-pressed={theme === "dark"} onClick={() => onTheme("dark")}>Dark</button>
          </div>
        </div>
      </div>

      <div className="setting-card">
        <div className="setting-card-head">
          <h3>Accent color</h3>
          <p>Pick a highlight color for actions, active states, and progress.</p>
        </div>
        <div className="setting-control">
          <div className="swatches" role="group" aria-label="Accent color">
            {ACCENTS.map((a) => (
              <button
                key={a}
                className={`swatch ${a}`}
                aria-label={`${a} accent`}
                aria-pressed={accent === a}
                onClick={() => onAccent(a)}
                title={a}
              >
                <Icon name="check" size={18} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="setting-card">
        <div className="setting-card-head">
          <h3>Layout</h3>
          <p>Switch between a visual grid or a compact list for browsing items.</p>
        </div>
        <div className="setting-control">
          <div className="segmented segmented-full" role="group" aria-label="Layout">
            <button className={viewMode === "grid" ? "active" : ""} aria-pressed={viewMode === "grid"} onClick={() => onViewMode("grid")}>
              <Icon name="grid" size={16} />
              <span>Grid</span>
            </button>
            <button className={viewMode === "list" ? "active" : ""} aria-pressed={viewMode === "list"} onClick={() => onViewMode("list")}>
              <Icon name="list" size={16} />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      <div className="setting-card about-card">
        <div className="setting-card-head">
          <h3>About this prototype</h3>
          <p>
            NoteCheck focuses on the essentials: notes, checklists, search, pinning, local persistence,
            scheduling, and theme/accent customization. The plan in README covers the full roadmap.
          </p>
        </div>
      </div>
    </div>
  );
}
