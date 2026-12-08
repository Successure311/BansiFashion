import writeXlsxFile from "write-excel-file/browser";
import { byQuality } from "../data/analytics";

// Rounded so decimal metres don't show floating-point tails (0.30000000000000004).
const round = (n) => Math.round(n * 100) / 100;

// Every cell, empty ones included, has a thin border and is centred, except the Quality Name column (heading included) and
// "Total" (left). The heading row is bold on light green; the Total row is bold with no fill.
const CELL = { align: "center", alignVertical: "center", borderStyle: "thin", borderColor: "#000000" };
const BOLD = { ...CELL, fontWeight: "bold" };
const HEADING = { ...BOLD, backgroundColor: "#C6EFCE" };

// Indian comma grouping (1,000 / 1,00,000 / 1,00,00,000). An Excel format allows only two
// conditions, so they cover crore and lakh; smaller numbers use the ordinary thousands comma.
const indian = (decimals) =>
  `[>=10000000]##\,##\,##\,##0${decimals};[>=100000]##\,##\,##0${decimals};##,##0${decimals}`;
const indianNegative = (decimals) =>
  `[<=-10000000]-##\,##\,##\,##0${decimals};[<=-100000]-##\,##\,##0${decimals};##,##0${decimals}`;

// Whole metres show without decimals (9,580); fractions show two (64,896.50).
const metres = (n, style) => {
  const v = round(n);
  const format = (v < 0 ? indianNegative : indian)(Number.isInteger(v) ? "" : ".00");
  return cell(v, { ...style, format });
};

// A calculated Value isn't known here: its cell format has two decimals, and a conditional rule
// (see wholeNumberRules) drops them when the result is whole, so ".00" never shows.
const money = (n) => (n < 0 ? indianNegative : indian)(".00");

// Typed rates stay as typed below 1,000; from 1,000 up they get commas (same whole-number rule).
const RATE_FORMAT = "[>=100000]##\,##\,##0.00;[>=1000]##,##0.00;General";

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
    ["Sr. No.", "Quality Name", "Meter at Godown", "Rate", "Value"].map((v) =>
      cell(v, v === "Quality Name" ? { ...HEADING, align: "left" } : HEADING)
    ),
    ...rows.map((r, i) => {
      const n = i + 2;
      return [
        cell(i + 1),
        cell(r.QualityName, { ...CELL, align: "left" }),
        metres(r.inward - r.outward, CELL),
        cell(null, { ...CELL, type: Number, format: RATE_FORMAT }),
        formula(`IF(D${n}="","",ROUND(C${n}*D${n},2))`, { ...CELL, format: money(r.inward - r.outward) }),
      ];
    }),
    [
      cell(null, BOLD),
      cell("Total", { ...BOLD, align: "left" }),
      metres(total, BOLD),
      cell(null, BOLD),
      formula(`IF(COUNT(${values})=0,"",SUM(${values}))`, { ...BOLD, format: money(total) }),
    ],
  ];
}

// Excel conditional rules that give whole Rate / Value results a format without decimals.
// `qualities` is the number of quality rows (Excel rows 2 .. qualities + 1, Total below them).
function wholeNumberRules(qualities) {
  const last = qualities + 1;
  const whole = (c) => `ROUND(${c},2)=INT(ROUND(${c},2))`;
  const rule = (column, toRow, test, format) => {
    const c = `${column === 4 ? "D" : "E"}2`;
    return {
      cellRange: { from: { row: 2, column }, to: { row: toRow, column } },
      condition: { formula: `AND(ISNUMBER(${c}),${test(c)},${whole(c)})` },
      style: {},
      format,
    };
  };
  return [
    rule(4, last, (c) => `${c}>=1000`, indian("")),
    rule(5, last + 1, (c) => `${c}>=0`, indian("")),
    rule(5, last + 1, (c) => `${c}<0`, indianNegative("")),
  ];
}

// The library can't put a number format in a conditional rule, so add it to the style XML:
// each rule above has an empty <dxf></dxf> there, in the same order.
function numberFormatFeature(rules) {
  const escape = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  let i = 0;
  const transform = (xml) =>
    xml.replace(/<dxf><\/dxf>/g, () => `<dxf><numFmt numFmtId="${200 + i}" formatCode="${escape(rules[i++].format)}"/></dxf>`);
  return { files: { transform: { "xl/styles.xml": { transform } } } };
}

// Sheet contents plus the options for writeXlsxFile.
export function buildWorkbook(data) {
  const sheet = buildSheet(data);
  const rules = wholeNumberRules(sheet.length - 2);
  // Don't add stickyRowsCount: this library then writes the sheet XML in an order Excel rejects as corrupt.
  const columns = [{ width: 10 }, { width: 40 }, { width: 20 }, { width: 14 }, { width: 18 }];
  const conditionalFormatting = rules.map(({ cellRange, condition, style }) => ({ cellRange, condition, style }));
  return [sheet, { columns, conditionalFormatting }, { features: [numberFormatFeature(rules)] }];
}

export async function exportExcel({ inward, outward, name }) {
  await writeXlsxFile(...buildWorkbook({ inward, outward })).toFile(`${name}.xlsx`);
}
