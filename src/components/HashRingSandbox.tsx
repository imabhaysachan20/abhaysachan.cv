import { useMemo, useState, useEffect } from 'react';
import { Plus, Minus, Shuffle, Search, Cpu } from 'lucide-react';
import {
  type PhysicalNode,
  buildRing,
  routeKey,
} from '../utils/consistentHash';

const NODE_PALETTE: PhysicalNode[] = [
  { id: 'node-a', label: 'node-a', colorVar: 'var(--node-a)' },
  { id: 'node-b', label: 'node-b', colorVar: 'var(--node-b)' },
  { id: 'node-c', label: 'node-c', colorVar: 'var(--node-c)' },
  { id: 'node-d', label: 'node-d', colorVar: 'var(--node-d)' },
  { id: 'node-e', label: 'node-e', colorVar: 'var(--node-e)' },
];

const DEFAULT_KEYS = [
  'user:101',
  'user:204',
  'short:k6-test',
  'session:yjs-42',
  'doc:bedrock-kb',
  'hook:win32-kb',
  'order:stripe-8',
  'cache:redis-7',
  'tenant:alpha',
  'chunk:titan-12',
  'edge:worker-3',
  'idx:pg-btree',
];

interface HashRingSandboxProps {
  externalKey: string | null;
  embedded?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
) {
  let sweep = endAngle - startAngle;
  if (sweep < 0) sweep += 360;
  const largeArcFlag = sweep > 180 ? 1 : 0;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

export function HashRingSandbox({ externalKey, embedded = false }: HashRingSandboxProps) {
  const [nodeCount, setNodeCount] = useState(3);
  const [vnodesPerNode, setVnodesPerNode] = useState(4);
  const [keys, setKeys] = useState<string[]>(DEFAULT_KEYS);
  const [activeKey, setActiveKey] = useState<string>('short:k6-test');
  const [keyInput, setKeyInput] = useState('');

  useEffect(() => {
    if (externalKey) {
      setActiveKey(externalKey);
      setKeys((prev) => (prev.includes(externalKey) ? prev : [externalKey, ...prev]));
    }
  }, [externalKey]);

  const activeNodes = useMemo(
    () => NODE_PALETTE.slice(0, nodeCount),
    [nodeCount],
  );

  const ring = useMemo(
    () => buildRing(activeNodes, vnodesPerNode),
    [activeNodes, vnodesPerNode],
  );

  const assignments = useMemo(() => {
    return keys
      .map((k) => routeKey(k, ring))
      .filter((a): a is NonNullable<typeof a> => a !== null);
  }, [keys, ring]);

  const activeAssignment = useMemo(
    () => routeKey(activeKey, ring),
    [activeKey, ring],
  );

  const nodeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const n of activeNodes) map[n.id] = 0;
    for (const a of assignments) {
      map[a.targetVNode.physicalId] = (map[a.targetVNode.physicalId] ?? 0) + 1;
    }
    return map;
  }, [activeNodes, assignments]);

  const handleAddKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) return;
    if (!keys.includes(cleaned)) {
      setKeys((prev) => [cleaned, ...prev].slice(0, 24));
    }
    setActiveKey(cleaned);
    setKeyInput('');
  };

  const handleShuffleKey = () => {
    const prefixes = ['user', 'session', 'url', 'doc', 'job', 'shard'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const id = Math.floor(100 + Math.random() * 899);
    const next = `${prefix}:${id}`;
    setKeys((prev) => [next, ...prev].slice(0, 24));
    setActiveKey(next);
  };

  const cx = 160;
  const cy = 160;
  const ringRadius = 114;
  const keyRadius = 86;

  const WrapperTag = embedded ? 'div' : 'section';

  return (
    <WrapperTag
      id={embedded ? undefined : 'hash-ring-sandbox'}
      className={embedded ? 'pt-6' : 'rounded-2xl border p-6 md:p-8'}
      style={
        embedded
          ? undefined
          : {
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
            }
      }
    >
      <div
        className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Cpu size={16} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="font-mono-tech text-xs" style={{ color: 'var(--accent)' }}>
              Consistent Hashing PoC (visual scale — PoC used 100 vnodes/server)
            </span>
          </div>
          <h3 className="text-lg md:text-xl font-medium tracking-tight">
            Hash ring & virtual node router
          </h3>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            Modeled on my Node.js Consistent Hashing PoC — FNV-1a 32-bit hashing, virtual nodes,
            and upper-bound binary search lookup around the ring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Nodes
            </span>
            <button
              type="button"
              onClick={() => setNodeCount((c) => Math.max(2, c - 1))}
              disabled={nodeCount <= 2}
              aria-label="Remove physical node"
              className="p-1 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
            >
              <Minus size={14} strokeWidth={1.5} />
            </button>
            <span className="font-mono-tech text-xs font-medium tabular-nums w-4 text-center">
              {nodeCount}
            </span>
            <button
              type="button"
              onClick={() => setNodeCount((c) => Math.min(5, c + 1))}
              disabled={nodeCount >= 5}
              aria-label="Add physical node"
              className="p-1 rounded hover:opacity-80 disabled:opacity-30 cursor-pointer"
            >
              <Plus size={14} strokeWidth={1.5} />
            </button>
          </div>

          <label
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-secondary)' }}>
              VNodes / node
            </span>
            <input
              type="range"
              min={1}
              max={10}
              value={vnodesPerNode}
              onChange={(e) => setVnodesPerNode(Number(e.target.value))}
              className="w-20 accent-[var(--accent)] cursor-pointer"
            />
            <span className="font-mono-tech text-xs font-medium tabular-nums w-5 text-right">
              {vnodesPerNode}
            </span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 items-center">
        {/* Left: SVG Ring */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 320 320"
            className="w-full max-w-[320px] h-auto"
            role="img"
            aria-label="Consistent hashing ring visualization"
          >
            {/* Outer subtle ticks */}
            {[0, 90, 180, 270].map((deg) => {
              const p1 = polarToCartesian(cx, cy, ringRadius + 10, deg);
              const p2 = polarToCartesian(cx, cy, ringRadius + 16, deg);
              return (
                <line
                  key={deg}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
              );
            })}

            {/* Main Hash Ring */}
            <circle
              cx={cx}
              cy={cy}
              r={ringRadius}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth={1.5}
            />

            {/* Inner Key Orbit */}
            <circle
              cx={cx}
              cy={cy}
              r={keyRadius}
              fill="none"
              stroke="var(--border)"
              strokeDasharray="3 4"
              strokeWidth={1}
            />

            {/* Active lookup clockwise arc */}
            {activeAssignment && (
              <>
                <path
                  d={describeArc(
                    cx,
                    cy,
                    ringRadius,
                    activeAssignment.angle,
                    activeAssignment.targetVNode.angle,
                  )}
                  fill="none"
                  stroke={activeAssignment.targetVNode.colorVar}
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                {(() => {
                  const keyPos = polarToCartesian(cx, cy, keyRadius, activeAssignment.angle);
                  const ringPos = polarToCartesian(cx, cy, ringRadius, activeAssignment.angle);
                  return (
                    <>
                      <line
                        x1={keyPos.x}
                        y1={keyPos.y}
                        x2={ringPos.x}
                        y2={ringPos.y}
                        stroke={activeAssignment.targetVNode.colorVar}
                        strokeWidth={1.5}
                        strokeDasharray="2 2"
                      />
                    </>
                  );
                })()}
              </>
            )}

            {/* Key Dots */}
            {assignments.map((a) => {
              const pos = polarToCartesian(cx, cy, keyRadius, a.angle);
              const isSelected = a.key === activeKey;
              return (
                <g
                  key={a.key}
                  onClick={() => setActiveKey(a.key)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isSelected ? 6 : 3.5}
                    fill={a.targetVNode.colorVar}
                    stroke="var(--surface)"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}

            {/* Virtual Node Markers */}
            {ring.map((vn) => {
              const pos = polarToCartesian(cx, cy, ringRadius, vn.angle);
              const isTarget = activeAssignment?.targetVNode.vnodeId === vn.vnodeId;
              return (
                <g key={vn.vnodeId}>
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isTarget ? 7 : 4.5}
                    fill="var(--surface)"
                    stroke={vn.colorVar}
                    strokeWidth={isTarget ? 3 : 2}
                  />
                </g>
              );
            })}

            {/* Center Telemetry */}
            <text
              x={cx}
              y={cy - 12}
              textAnchor="middle"
              className="font-mono-tech text-[11px]"
              fill="var(--ink-muted)"
            >
              ring size
            </text>
            <text
              x={cx}
              y={cy + 10}
              textAnchor="middle"
              className="font-mono-tech text-[20px] font-medium tabular-nums"
              fill="var(--ink)"
            >
              {ring.length} vnodes
            </text>
            <text
              x={cx}
              y={cy + 28}
              textAnchor="middle"
              className="font-mono-tech text-[11px] tabular-nums"
              fill="var(--ink-secondary)"
            >
              {keys.length} mapped keys
            </text>
          </svg>
        </div>

        {/* Right: Lookup & Distribution Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Test Key Input */}
          <form onSubmit={handleAddKey} className="flex flex-wrap gap-2">
            <div
              className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-2 rounded-lg border"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg)' }}
            >
              <Search size={15} strokeWidth={1.5} style={{ color: 'var(--ink-muted)' }} />
              <input
                type="text"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Hash a key (e.g. user:77 or url:abc)"
                aria-label="Key to hash on the ring"
                className="flex-1 bg-transparent font-mono-tech text-xs focus:outline-none"
                style={{ color: 'var(--ink)' }}
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              Hash & route
            </button>
            <button
              type="button"
              onClick={handleShuffleKey}
              className="px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--ink-secondary)',
                backgroundColor: 'var(--bg)',
              }}
            >
              <Shuffle size={14} strokeWidth={1.5} />
              Random key
            </button>
          </form>

          {/* Active Binary Search Trace */}
          {activeAssignment && (
            <div
              className="rounded-xl border p-4 space-y-2"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Binary search upper-bound trace
                </span>
                <span className="font-mono-tech text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                  {activeAssignment.stepsChecked} comparisons on {ring.length} sorted vnodes
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Key & 32-bit hash
                  </div>
                  <div className="font-mono-tech text-xs font-medium tabular-nums truncate">
                    {activeAssignment.key} · {activeAssignment.angle.toFixed(1)}°
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Matched virtual node
                  </div>
                  <div className="font-mono-tech text-xs font-medium tabular-nums">
                    {activeAssignment.targetVNode.vnodeId} ({activeAssignment.targetVNode.angle.toFixed(1)}°)
                  </div>
                </div>
                <div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Owner server
                  </div>
                  <div className="flex items-center gap-2 font-mono-tech text-xs font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: activeAssignment.targetVNode.colorVar }}
                    />
                    {activeAssignment.targetVNode.physicalId}
                    {activeAssignment.wrappedAround && (
                      <span style={{ color: 'var(--ink-muted)' }}>(wrapped)</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Distribution Bars */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--ink-secondary)' }}>
                Key distribution across physical nodes
              </span>
              <span className="font-mono-tech tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                ideal ≈ {(keys.length / nodeCount).toFixed(1)} keys/node
              </span>
            </div>
            <div className="space-y-2">
              {activeNodes.map((node) => {
                const count = nodeCounts[node.id] ?? 0;
                const pct = keys.length > 0 ? Math.round((count / keys.length) * 100) : 0;
                return (
                  <div key={node.id} className="grid grid-cols-[76px_1fr_64px] items-center gap-3">
                    <div className="flex items-center gap-2 font-mono-tech text-xs">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: node.colorVar }}
                      />
                      <span>{node.label}</span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--surface-raised)' }}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: node.colorVar,
                        }}
                      />
                    </div>
                    <div
                      className="font-mono-tech text-xs text-right tabular-nums"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {count} ({pct}%)
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clickable Key Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {keys.map((k) => {
              const selected = k === activeKey;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveKey(k)}
                  className="font-mono-tech text-[11px] px-2.5 py-1 rounded-md border transition-colors cursor-pointer"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg)',
                    color: selected ? 'var(--ink)' : 'var(--ink-secondary)',
                  }}
                >
                  {k}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </WrapperTag>
  );
}
