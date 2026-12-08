import writeXlsxFile from "write-excel-file/browser";
import { byQuality } from "../data/analytics";

// Rounded so decimal metres don't show floating-point tails (0.30000000000000004).
const round = (n) => Math.round(n * 100) / 100;

// Every cell, empty ones included, has a thin border and is centred, except the quality names
// (left). The heading row is bold on light green; the Total row is bold with no fill.
const CELL = { align: "center", alignVertical: "center", borderStyle: "thin", borderColor: "#000000" };
const BOLD = { ...CELL, fontWeight: "bold" };
const HEADING = { ...BOLD, backgroundColor: "#C6EFCE" };

// Excel formulas are written without the leading "=".
const formula = (value, style = CELL) => ({ ...style, value, type: "Formula" });

// An empty value still produces a styled cell, so blanks keep their border.
const cell = (value, style = CELL) => ({ ...style, value, ...(typeof value === "number" && { type: Number }) });

// Sr. No. | Quality Name | Meter at Godown | Rate | Value, one row per quality sorted by name,
// then a Total row. Meter at Godown = inward - outward. Rate is left empty to be filled in by
// hand; Value (metres x rate) and its total are formulas, blank until a rate is entered.
export function buildSheet({ inward, outward }) {
  const rows = byQuality(inward, outward).sort((a, b) => a.QualityName.localeCompare(b.QualityName));
  const total = rows.reduce((t, r) => t + r.inward - r.outward, 0);
  const lastRow = rows.length + 1; // Excel row of the last quality (row 1 is the heading)
  const values = `E2:E${lastRow}`;
  return [
    ["Sr. No.", "Quality Name", "Meter at Godown", "Rate", "Value"].map((v) => cell(v, HEADING)),
    ...rows.map((r, i) => {
      const n = i + 2;
      return [
        cell(i + 1),
        cell(r.QualityName, { ...CELL, align: "left" }),
        cell(round(r.inward - r.outward)),
        cell(null),
        formula(`IF(D${n}="","",ROUND(C${n}*D${n},2))`),
      ];
    }),
    [
      cell(null, BOLD),
      cell("Total", BOLD),
      cell(round(total), BOLD),
      cell(null, BOLD),
      formula(`IF(COUNT(${values})=0,"",SUM(${values}))`, BOLD),
    ],
  ];
}

export async function exportExcel({ inward, outward, name }) {
  // Don't add stickyRowsCount: this library then writes the sheet XML in an order Excel rejects as corrupt.
  const columns = [{ width: 10 }, { width: 40 }, { width: 20 }, { width: 14 }, { width: 18 }];
  await writeXlsxFile(buildSheet({ inward, outward }), { columns }).toFile(`${name}.xlsx`);
}
