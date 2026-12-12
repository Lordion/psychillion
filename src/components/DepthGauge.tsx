import { formatDepth } from "@/lib/share";

const MARKERS = [0, 1000, 3000, 7000];

export function DepthGauge({
  depth,
  maxDepth,
}: {
  depth: number;
  maxDepth: number;
}) {
  const percent = Math.min(100, Math.max(0, (depth / maxDepth) * 100));

  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
          Depth
        </span>
        <span className="tabular text-lg font-semibold text-cyan-200">
          {formatDepth(depth)}
        </span>
      </div>

      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.06]"
        role="presentation"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-fuchsia-400 transition-[width] duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
        {MARKERS.map((marker) => (
          <span key={marker}>{marker.toLocaleString("en-US")} m</span>
        ))}
      </div>
    </div>
  );
}

export function DepthRail({ depth, maxDepth }: { depth: number; maxDepth: number }) {
  const percent = Math.min(100, Math.max(0, (depth / maxDepth) * 100));

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed left-4 top-1/2 hidden h-[60vh] w-px -translate-y-1/2 bg-white/10 lg:block"
    >
      {MARKERS.map((marker) => (
        <div
          key={marker}
          className="absolute -left-1 flex w-16 items-center gap-2"
          style={{ top: `${(marker / maxDepth) * 100}%` }}
        >
          <span className="h-px w-2 bg-white/20" />
          <span className="font-mono text-[9px] text-slate-500">
            {marker.toLocaleString("en-US")}
          </span>
        </div>
      ))}
      <div
        className="absolute -left-[3px] h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_12px_#22d3ee] transition-[top] duration-700"
        style={{ top: `${percent}%` }}
      />
    </div>
  );
}
