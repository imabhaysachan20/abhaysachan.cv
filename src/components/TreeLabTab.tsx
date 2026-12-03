import { useMemo, useState } from 'react';
import { GitFork, Play, RotateCcw } from 'lucide-react';

type TreeAlgo = 'bfs' | 'dfs' | 'diameter' | 'centroid';
type TopologyId = 'balanced' | 'skewed' | 'branched';

interface TreeNode {
  id: number;
  x: number;
  y: number;
}

interface TreeTopology {
  id: TopologyId;
  label: string;
  nodes: TreeNode[];
  edges: [number, number][];
}

const TOPOLOGIES: TreeTopology[] = [
  {
    id: 'branched',
    label: 'Asymmetric tree',
    nodes: [
      { id: 1, x: 180, y: 36 },
      { id: 2, x: 105, y: 98 },
      { id: 3, x: 255, y: 98 },
      { id: 4, x: 55, y: 168 },
      { id: 5, x: 145, y: 168 },
      { id: 6, x: 225, y: 168 },
      { id: 7, x: 300, y: 168 },
      { id: 8, x: 35, y: 236 },
      { id: 9, x: 145, y: 236 },
    ],
    edges: [
      [1, 2],
      [1, 3],
      [2, 4],
      [2, 5],
      [3, 6],
      [3, 7],
      [4, 8],
      [5, 9],
    ],
  },
  {
    id: 'balanced',
    label: 'Balanced binary',
    nodes: [
      { id: 1, x: 180, y: 38 },
      { id: 2, x: 100, y: 112 },
      { id: 3, x: 260, y: 112 },
      { id: 4, x: 56, y: 196 },
      { id: 5, x: 144, y: 196 },
      { id: 6, x: 216, y: 196 },
      { id: 7, x: 304, y: 196 },
    ],
    edges: [
      [1, 2],
      [1, 3],
      [2, 4],
      [2, 5],
      [3, 6],
      [3, 7],
    ],
  },
  {
    id: 'skewed',
    label: 'Long spine',
    nodes: [
      { id: 1, x: 70, y: 42 },
      { id: 2, x: 120, y: 96 },
      { id: 3, x: 175, y: 146 },
      { id: 4, x: 230, y: 196 },
      { id: 5, x: 295, y: 238 },
      { id: 6, x: 60, y: 152 },
      { id: 7, x: 245, y: 92 },
    ],
    edges: [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [2, 6],
      [3, 7],
    ],
  },
];

function buildAdj(nodes: TreeNode[], edges: [number, number][]) {
  const adj = new Map<number, number[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const [u, v] of edges) {
    adj.get(u)?.push(v);
    adj.get(v)?.push(u);
  }
  for (const list of adj.values()) list.sort((a, b) => a - b);
  return adj;
}

function bfsFarthest(start: number, adj: Map<number, number[]>) {
  const dist = new Map<number, number>([[start, 0]]);
  const parent = new Map<number, number | null>([[start, null]]);
  const order: number[] = [];
  const queue = [start];

  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(u);
    for (const v of adj.get(u) ?? []) {
      if (!dist.has(v)) {
        dist.set(v, dist.get(u)! + 1);
        parent.set(v, u);
        queue.push(v);
      }
    }
  }

  let farthest = start;
  for (const [node, d] of dist.entries()) {
    if (d > (dist.get(farthest) ?? 0)) farthest = node;
  }

  return { farthest, dist, parent, order };
}

function computeDiameter(adj: Map<number, number[]>, root: number): number[] {
  const first = bfsFarthest(root, adj);
  const second = bfsFarthest(first.farthest, adj);
  const path: number[] = [];
  let curr: number | null = second.farthest;
  while (curr !== null) {
    path.push(curr);
    curr = second.parent.get(curr) ?? null;
  }
  return path.reverse();
}

function computeCentroids(nodes: TreeNode[], adj: Map<number, number[]>) {
  const n = nodes.length;
  const root = nodes[0].id;
  const subtree = new Map<number, number>();
  const maxComp = new Map<number, number>();
  const centroids: number[] = [];

  function dfs(u: number, p: number | null): number {
    let sz = 1;
    let maxChild = 0;
    for (const v of adj.get(u) ?? []) {
      if (v === p) continue;
      const childSz = dfs(v, u);
      sz += childSz;
      if (childSz > maxChild) maxChild = childSz;
    }
    subtree.set(u, sz);
    const worst = Math.max(maxChild, n - sz);
    maxComp.set(u, worst);
    if (worst <= Math.floor(n / 2)) {
      centroids.push(u);
    }
    return sz;
  }

  dfs(root, null);
  return { centroids, subtree, maxComp };
}

function computeDfsOrder(root: number, adj: Map<number, number[]>) {
  const order: number[] = [];
  const visited = new Set<number>();
  function dfs(u: number) {
    visited.add(u);
    order.push(u);
    for (const v of adj.get(u) ?? []) {
      if (!visited.has(v)) dfs(v);
    }
  }
  dfs(root);
  return order;
}

export function TreeLabTab() {
  const [topoId, setTopoId] = useState<TopologyId>('branched');
  const [algo, setAlgo] = useState<TreeAlgo>('diameter');
  const [stepCount, setStepCount] = useState<number>(99);

  const topo = useMemo(
    () => TOPOLOGIES.find((t) => t.id === topoId) ?? TOPOLOGIES[0],
    [topoId],
  );

  const adj = useMemo(() => buildAdj(topo.nodes, topo.edges), [topo]);

  const analysis = useMemo(() => {
    const root = topo.nodes[0].id;
    const bfs = bfsFarthest(root, adj);
    const dfsOrder = computeDfsOrder(root, adj);
    const diameterPath = computeDiameter(adj, root);
    const { centroids, subtree, maxComp } = computeCentroids(topo.nodes, adj);
    return {
      bfsOrder: bfs.order,
      dfsOrder,
      diameterPath,
      centroids,
      subtree,
      maxComp,
    };
  }, [topo, adj]);

  const activeSequence = useMemo(() => {
    if (algo === 'bfs') return analysis.bfsOrder;
    if (algo === 'dfs') return analysis.dfsOrder;
    if (algo === 'diameter') return analysis.diameterPath;
    return analysis.centroids;
  }, [algo, analysis]);

  const visibleSteps = activeSequence.slice(0, stepCount);

  const diameterEdges = useMemo(() => {
    const set = new Set<string>();
    if (algo !== 'diameter') return set;
    for (let i = 0; i < visibleSteps.length - 1; i += 1) {
      const a = visibleSteps[i];
      const b = visibleSteps[i + 1];
      set.add(`${Math.min(a, b)}-${Math.max(a, b)}`);
    }
    return set;
  }, [algo, visibleSteps]);

  const handleSelectAlgo = (next: TreeAlgo) => {
    setAlgo(next);
    setStepCount(99);
  };

  return (
    <div className="space-y-6 pt-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-medium">
            Tree algorithms — diameter, centroid, BFS & DFS
          </h3>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--ink-secondary)' }}>
            Interactive sandbox for tree properties I actively study: longest path via two-pass
            BFS (diameter), balanced split vertex (centroid), and traversal orderings.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TOPOLOGIES.map((t) => {
            const active = topoId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTopoId(t.id);
                  setStepCount(99);
                }}
                className="px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                  color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* SVG Tree */}
        <div
          className="lg:col-span-6 rounded-xl border p-4 flex justify-center"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <svg viewBox="0 0 360 270" className="w-full max-w-[360px] h-auto" role="img" aria-label="Tree visualization">
            {topo.edges.map(([u, v]) => {
              const nu = topo.nodes.find((n) => n.id === u)!;
              const nv = topo.nodes.find((n) => n.id === v)!;
              const key = `${Math.min(u, v)}-${Math.max(u, v)}`;
              const isDia = diameterEdges.has(key);
              return (
                <line
                  key={key}
                  x1={nu.x}
                  y1={nu.y}
                  x2={nv.x}
                  y2={nv.y}
                  stroke={isDia ? 'var(--accent)' : 'var(--border-strong)'}
                  strokeWidth={isDia ? 3 : 1.5}
                />
              );
            })}

            {topo.nodes.map((node) => {
              const stepIdx = visibleSteps.indexOf(node.id);
              const isHighlighted = stepIdx !== -1;
              return (
                <g key={node.id}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={16}
                    fill={isHighlighted ? 'var(--accent)' : 'var(--surface)'}
                    stroke={isHighlighted ? 'var(--accent)' : 'var(--border-strong)'}
                    strokeWidth={1.5}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    className="font-mono-tech text-xs font-medium tabular-nums"
                    fill={isHighlighted ? 'var(--accent-ink)' : 'var(--ink)'}
                  >
                    {node.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Controls & Output */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['diameter', 'Tree diameter'],
                ['centroid', 'Tree centroid'],
                ['bfs', 'BFS order'],
                ['dfs', 'DFS order'],
              ] as [TreeAlgo, string][]
            ).map(([id, label]) => {
              const active = algo === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectAlgo(id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg)',
                    color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitFork size={15} strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
                <span className="font-mono-tech text-xs">
                  {algo === 'diameter' &&
                    `Diameter length: ${analysis.diameterPath.length - 1} edges`}
                  {algo === 'centroid' &&
                    `Centroid(s): ${analysis.centroids.join(', ')} (max component ≤ ⌊${topo.nodes.length}/2⌋ = ${Math.floor(topo.nodes.length / 2)})`}
                  {algo === 'bfs' && `Breadth-first traversal from node 1`}
                  {algo === 'dfs' && `Depth-first traversal from node 1`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setStepCount((s) =>
                      s >= activeSequence.length ? 1 : s + 1,
                    )
                  }
                  className="px-2.5 py-1 rounded border text-xs flex items-center gap-1 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  <Play size={12} strokeWidth={1.5} />
                  Step
                </button>
                <button
                  type="button"
                  onClick={() => setStepCount(99)}
                  className="px-2 py-1 rounded border text-xs cursor-pointer"
                  aria-label="Show full result"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  <RotateCcw size={12} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {visibleSteps.map((nodeId, idx) => (
                <span
                  key={`${nodeId}-${idx}`}
                  className="font-mono-tech text-xs px-2.5 py-1 rounded-md border tabular-nums"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  {idx > 0 ? '→ ' : ''}#{nodeId}
                </span>
              ))}
            </div>

            {algo === 'centroid' && (
              <div className="text-xs pt-1" style={{ color: 'var(--ink-secondary)' }}>
                Max remaining component size per vertex:{' '}
                <span className="font-mono-tech tabular-nums">
                  {topo.nodes
                    .map((n) => `${n.id}:${analysis.maxComp.get(n.id)}`)
                    .join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
