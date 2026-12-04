import { AccentColor, ThemeMode, ViewMode } from "../types";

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
        <h3>Appearance</h3>
        <p>Choose a light or dark theme. Your preference is saved on this device.</p>
        <div className="segmented" role="group" aria-label="Theme">
          <button className={theme === "light" ? "active" : ""} onClick={() => onTheme("light")}>Light</button>
          <button className={theme === "dark" ? "active" : ""} onClick={() => onTheme("dark")}>Dark</button>
        </div>
      </div>

      <div className="setting-card">
        <h3>Accent color</h3>
        <p>Pick a highlight color for actions, active states, and progress.</p>
        <div className="swatches">
          {ACCENTS.map((a) => (
            <button
              key={a}
              className={`swatch ${a}`}
              aria-label={`${a} accent`}
              aria-pressed={accent === a}
              onClick={() => onAccent(a)}
              title={a}
            />
          ))}
        </div>
      </div>

      <div className="setting-card">
        <h3>Layout</h3>
        <p>Switch between a visual grid or a compact list for browsing items.</p>
        <div className="segmented" role="group" aria-label="Layout">
          <button className={viewMode === "grid" ? "active" : ""} onClick={() => onViewMode("grid")}>Grid</button>
          <button className={viewMode === "list" ? "active" : ""} onClick={() => onViewMode("list")}>List</button>
        </div>
      </div>

      <div className="setting-card">
        <h3>Prototype scope</h3>
        <p>
          This GitHub-ready prototype focuses on essentials: notes, checklists, search, pinning,
          local persistence, and theme/accent customization. The plan in README covers the full roadmap.
        </p>
      </div>
    </div>
  );
}
