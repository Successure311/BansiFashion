import { useState } from "react";
import QualityPicker from "./QualityPicker";
import { sheetReadMany } from "../api/sheetApi";
import { inRange, normaliseRaw } from "../data/analytics";
import { isApcColour } from "../data/apc";

// End of the Analysis page. For all qualities a pop-up lets you pick the qualities / colour
// ranges, then download an Excel sheet (meter at godown per quality) or a PDF of the colour-wise
// table. With a quality picked above it downloads the PDF only. Reads the sheet fresh when
// tapped, so it has the latest entries.
export default function ExportButton({ range, quality = "", colour = "", qualities = [] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(null); // { inward, outward, items } waiting for the quality / range pick

  const formats = quality ? ["PDF"] : ["Excel", "PDF"];

  async function generate(inward, outward, label, format) {
    const safe = (label || "Report").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const name = `${safe}-${new Date().toISOString().slice(0, 10)}`;
    // Loaded on demand so the export libraries aren't part of the normal app download.
    if (format === "PDF") {
      const { exportPdf } = await import("../export/exportPdf");
      await exportPdf({ inward, outward, range, name });
    } else {
      const { exportExcel } = await import("../export/exportExcel");
      await exportExcel({ inward, outward, name });
    }
    setMessage({ ok: true, text: `${format} report downloaded.` });
  }

  async function confirmPick(chosen, format) {
    const { inward, outward, items } = pending;
    setPending(null);
    setBusy(true);
    setMessage(null);
    try {
      const byName = new Map(chosen.map((c) => [c.name, c.keys]));
      const rangesOf = new Map(items.map((i) => [i.name, i.ranges]));
      // A row stays if its quality is ticked and, when only some colour ranges are ticked, its colour is in one of them.
      const keep = (r) => {
        if (!byName.has(r.QualityName)) return false;
        const keys = byName.get(r.QualityName);
        if (!keys) return true;
        if (isApcColour(r.ColourNo)) return keys.has("APC");
        const n = Number(r.ColourNo);
        return (rangesOf.get(r.QualityName) || []).some((g) => n >= g.start && n <= g.end && keys.has(`${g.start}-${g.end}`));
      };
      const label = chosen.length === 1 ? chosen[0].name : chosen.length === items.length ? "All-qualities" : "Selected-qualities";
      await generate(inward.filter(keep), outward.filter(keep), label, format);
    } catch (err) {
      setMessage({ ok: false, text: `Export failed — ${err.message || "try again"}` });
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    setBusy(true);
    setMessage(null);
    try {
      const raw = normaliseRaw(await sheetReadMany(["Inward", "Outward"]));
      const pick = (rows) =>
        inRange(rows, range).filter(
          (r) => (!quality || r.QualityName === quality) && (!colour || r.ColourNo === colour)
        );
      const inward = pick(raw.inward);
      const outward = pick(raw.outward);
      if (inward.length + outward.length === 0) {
        setMessage({ ok: false, text: "No entries for these filters." });
        return;
      }
      const allRows = [...inward, ...outward];
      const names = Array.from(new Set(allRows.map((r) => r.QualityName))).sort((x, y) => x.localeCompare(y));
      const items = names.map((name) => ({
        name,
        ranges: qualities.find((q) => q.name === name)?.ranges || [],
        hasApc: allRows.some((r) => r.QualityName === name && isApcColour(r.ColourNo)),
      }));
      // All qualities (Excel or PDF), or one quality with several colour ranges: let the user choose.
      if (!quality || items[0].ranges.length > 1) {
        setPending({ inward, outward, items });
        return;
      }
      await generate(inward, outward, names[0], "PDF");
    } catch (err) {
      setMessage({ ok: false, text: `Export failed — ${err.message || "try again"}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleExport}
        disabled={busy}
        className="w-full btn-primary py-3.5 font-bold text-white text-base"
      >
        {busy ? "Preparing report…" : "Export Report  ↓"}
      </button>
      <p className="text-xs text-gray-400 text-center">
        {quality
          ? "Saves a PDF of the colour-wise table for the filters above."
          : "Saves an Excel sheet or a PDF for the filters above."}
      </p>
      {pending && (
        <QualityPicker items={pending.items} formats={formats} onCancel={() => setPending(null)} onConfirm={confirmPick} />
      )}
      {message && (
        <p className={`text-sm text-center font-semibold ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
