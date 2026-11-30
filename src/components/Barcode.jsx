// Bar widths copied from the Figma "Barcode" component (38 bars, 2px gaps, 46px tall).
const BARS = [1, 2, 1, 1, 1, 2, 1, 3, 2, 1, 1, 3, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 3, 3, 1, 1, 3, 1, 1, 2, 2, 1, 1, 3, 1, 1, 2, 1];

export default function Barcode() {
  return (
    <div className="flex h-[46px] shrink-0 items-end gap-[2px]" aria-hidden="true">
      {BARS.map((w, i) => (
        <span key={i} className="block h-full bg-cream" style={{ width: w }} />
      ))}
    </div>
  );
}
