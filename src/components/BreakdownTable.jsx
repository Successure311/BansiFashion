function fmt(n) {
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function BreakdownTable({ columnLabel, rows, activeKey, onRowClick, emptyMessage }) {
  if (!rows.length) {
    return <p className="text-sm text-gray-400 text-center py-6">{emptyMessage}</p>;
  }

  const totalInward = rows.reduce((t, r) => t + r.inward, 0);
  const totalOutward = rows.reduce((t, r) => t + r.outward, 0);
  // Inward - outward, rounded so float tails can't show as "-0". Negative stays negative.
  const totalGodown = Math.round((totalInward - totalOutward) * 100) / 100 || 0;

  return (
    <div className="overflow-auto max-h-[52vh] md:max-h-[70vh] rounded-xl border border-gray-100">
      {/* md and up: one line per row, with some breathing room between columns. */}
      <table className="w-full text-sm md:whitespace-nowrap">
        <thead className="sticky top-0 z-10">
          <tr className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wide">
            <th className="text-left px-3 md:px-6 py-2.5">{columnLabel}</th>
            <th className="text-right px-3 md:px-6 py-2.5">Inward</th>
            <th className="text-right px-3 md:px-6 py-2.5">Outward</th>
            <th className="text-right px-3 md:px-6 py-2.5">Meter at Godown</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              onClick={onRowClick ? () => onRowClick(r.key) : undefined}
              className={`border-t border-gray-100 ${activeKey === r.key ? "bg-brand-light" : ""} ${
                onRowClick ? "cursor-pointer active:bg-brand-light" : ""
              }`}
            >
              <td className="px-3 md:px-6 py-2.5 font-semibold text-gray-700">{r.key}</td>
              <td className="px-3 md:px-6 py-2.5 text-right text-emerald-700">{fmt(r.inward)}</td>
              <td className="px-3 md:px-6 py-2.5 text-right text-amber-700">{fmt(r.outward)}</td>
              <td className="px-3 md:px-6 py-2.5 text-right font-semibold text-rose-700">
                {fmt(Math.abs(r.inward - r.outward))}
              </td>
            </tr>
          ))}
        </tbody>
        {/* Pinned to the bottom of the scroll box, so the totals are always in view. */}
        <tfoot className="sticky bottom-0 z-10">
          <tr className="bg-gray-50 font-bold shadow-[0_-1px_0_#e5e7eb]">
            <td className="px-3 md:px-6 py-2.5 text-gray-800">Total</td>
            <td className="px-3 md:px-6 py-2.5 text-right text-emerald-700">{fmt(totalInward)}</td>
            <td className="px-3 md:px-6 py-2.5 text-right text-amber-700">{fmt(totalOutward)}</td>
            <td className="px-3 md:px-6 py-2.5 text-right text-rose-700">{fmt(totalGodown)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
