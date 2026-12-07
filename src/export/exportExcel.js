import writeXlsxFile from "write-excel-file/browser";
import { byQuality } from "../data/analytics";

// One row per quality: Quality Name | Difference (inward - outward), sorted by quality name.
export function buildSheet({ inward, outward }) {
  const header = (value) => ({ value, fontWeight: "bold", align: "center" });
  const rows = byQuality(inward, outward).sort((a, b) => a.QualityName.localeCompare(b.QualityName));
  return [
    [header("Quality Name"), header("Difference")],
    // Rounded so decimal metres don't show floating-point tails (0.30000000000000004).
    ...rows.map((r) => [
      { value: r.QualityName },
      { value: Math.round((r.inward - r.outward) * 100) / 100, type: Number },
    ]),
  ];
}

export async function exportExcel({ inward, outward, name }) {
  // Don't add stickyRowsCount: this library then writes the sheet XML in an order Excel rejects as corrupt.
  const columns = [{ width: 40 }, { width: 18 }];
  await writeXlsxFile(buildSheet({ inward, outward }), { columns }).toFile(`${name}.xlsx`);
}
