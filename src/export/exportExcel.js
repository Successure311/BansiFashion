import writeXlsxFile from "write-excel-file/browser";
import { byQuality } from "../data/analytics";

// Rounded so decimal metres don't show floating-point tails (0.30000000000000004).
const round = (n) => Math.round(n * 100) / 100;

// Every cell, empty ones included, is centred and has a thin border. The heading and Total rows
// are also bold on light green.
const CELL = { align: "center", alignVertical: "center", borderStyle: "thin", borderColor: "#000000" };
const HIGHLIGHT = { ...CELL, fontWeight: "bold", backgroundColor: "#C6EFCE" };

// An empty value still produces a styled cell, so blanks keep their border.
const cell = (value, style = CELL) => ({ ...style, value, ...(typeof value === "number" && { type: Number }) });

// Sr. No. | Quality Name | Meter at Godown | Rate | Value, one row per quality sorted by name,
// then a Total row for the metres. Meter at Godown = inward - outward. Rate and Value are left
// empty to be filled in by hand.
export function buildSheet({ inward, outward }) {
  const rows = byQuality(inward, outward).sort((a, b) => a.QualityName.localeCompare(b.QualityName));
  const total = rows.reduce((t, r) => t + r.inward - r.outward, 0);
  return [
    ["Sr. No.", "Quality Name", "Meter at Godown", "Rate", "Value"].map((v) => cell(v, HIGHLIGHT)),
    ...rows.map((r, i) => [i + 1, r.QualityName, round(r.inward - r.outward), null, null].map((v) => cell(v))),
    [null, "Total", round(total), null, null].map((v) => cell(v, HIGHLIGHT)),
  ];
}

export async function exportExcel({ inward, outward, name }) {
  // Don't add stickyRowsCount: this library then writes the sheet XML in an order Excel rejects as corrupt.
  const columns = [{ width: 10 }, { width: 40 }, { width: 20 }, { width: 14 }, { width: 18 }];
  await writeXlsxFile(buildSheet({ inward, outward }), { columns }).toFile(`${name}.xlsx`);
}
