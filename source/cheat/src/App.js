import { useState } from "react";
import "./index.css";

import Verifications from "./pages/Verifications";
import RateCalculator from "./pages/RateCalculator";

const TABS = [
  { id: "verifications", label: "Verifications" },
  { id: "rate", label: "Rate Calculator" }
];

export default function App() {
  const [tab, setTab] = useState("verifications");

  return (
    <div className="app-shell">
      <header className="navbar" aria-label="Primary navigation">
        <div className="navbar__brand">
          <span className="navbar__eyebrow">Dispatch Tools</span>
          <h1 className="navbar__title">Cheat Sheet</h1>
        </div>

        <nav className="navbar__actions">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-button${tab === item.id ? " active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="page-shell">
        {tab === "verifications" && <Verifications setTab={setTab} />}
        {tab === "rate" && <RateCalculator />}
      </main>
    </div>
  );
}
