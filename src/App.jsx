import { useCallback, useMemo, useState } from "react";
import Header from "./components/Header";
import EntryForm from "./components/EntryForm";
import AnalysisTab from "./components/AnalysisTab";
import Login from "./components/Login";
import Toast from "./components/Toast";
import { useQualities } from "./hooks/useQualities";
import { useEntries } from "./hooks/useEntries";
import { useToast } from "./hooks/useToast";

const AUTH_KEY = "anokhi_admin_session";

export default function App() {
  const [authed, setAuthed] = useState(() => localStorage.getItem(AUTH_KEY) === "1");
  if (!authed) {
    return <Login onLogin={() => { localStorage.setItem(AUTH_KEY, "1"); setAuthed(true); }} />;
  }
  return <MainApp onLogout={() => { localStorage.removeItem(AUTH_KEY); setAuthed(false); }} />;
}

function MainApp({ onLogout }) {
  const [activeTab, setActiveTab] = useState("Inward");
  const { qualities, addQuality, updateQuality } = useQualities();
  const [range, setRange] = useState(null); // Analysis date filter; null = all dates
  const entries = useEntries(activeTab !== "Inward", range);
  const { toast, showToast, dismiss } = useToast();

  // APC remarks saved on this device show up instantly in the suggestions,
  // before the sheet totals have refreshed.
  const [localApc, setLocalApc] = useState([]);
  const onApcSaved = useCallback(
    (QualityName, ColourNo) => setLocalApc((prev) => [...prev, { QualityName, ColourNo }]),
    []
  );
  const entryRows = useMemo(() => [...entries.rows, ...localApc], [entries.rows, localApc]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header active={activeTab} onChange={setActiveTab} onLogout={onLogout} />

      {/* Phone-width column. On tablet / desktop (md and up) Analysis is only as wide as its table needs. */}
      <main className={`flex-1 px-4 pt-5 pb-10 max-w-md w-full mx-auto ${activeTab === "Analysis" ? "md:w-fit md:min-w-[32rem] md:max-w-full" : ""}`}>
        {activeTab === "Inward" && (
          <EntryForm mode="Inward" qualities={qualities} addQuality={addQuality} updateQuality={updateQuality} showToast={showToast} rows={entryRows} onApcSaved={onApcSaved} />
        )}
        {activeTab === "Outward" && (
          <EntryForm mode="Outward" qualities={qualities} addQuality={addQuality} updateQuality={updateQuality} showToast={showToast} rows={entryRows} onApcSaved={onApcSaved} />
        )}
        {activeTab === "Analysis" && <AnalysisTab qualities={qualities} entries={entries} onRangeChange={setRange} />}
      </main>

      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  );
}
