(() => {
  'use strict';

  // --- Seeded PRNG ---
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seedStr) {
    let a = hashSeed(String(seedStr || '4207'));
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Tree Generators ---
  function generatePruferTree(n, rng) {
    const edges = [];
    if (n <= 1) return edges;
    if (n === 2) return [[0, 1]];

    const prufer = [];
    const degree = new Array(n).fill(1);
    for (let i = 0; i < n - 2; i++) {
      const v = Math.floor(rng() * n);
      prufer.push(v);
      degree[v]++;
    }

    for (const v of prufer) {
      for (let i = 0; i < n; i++) {
        if (degree[i] === 1) {
          edges.push([i, v]);
          degree[i]--;
          degree[v]--;
          break;
        }
      }
    }

    const remaining = [];
    for (let i = 0; i < n; i++) {
      if (degree[i] === 1) remaining.push(i);
    }
    if (remaining.length === 2) {
      edges.push([remaining[0], remaining[1]]);
    }
    return edges;
  }

  function generateAttachmentTree(n, rng) {
    const edges = [];
    for (let i = 1; i < n; i++) {
      const parent = Math.floor(rng() * i);
      edges.push([parent, i]);
    }
    return edges;
  }

  function generateBoundedTree(n, rng, maxDeg = 3) {
    const edges = [];
    const deg = new Array(n).fill(0);
    const available = [0];

    for (let i = 1; i < n; i++) {
      const idx = Math.floor(rng() * available.length);
      const p = available[idx];
      edges.push([p, i]);
      deg[p]++;
      deg[i]++;
      if (deg[p] >= maxDeg) {
        available.splice(idx, 1);
      }
      if (deg[i] < maxDeg) {
        available.push(i);
      }
    }
    return edges;
  }

  function generateCaterpillarTree(n, rng) {
    const edges = [];
    if (n <= 2) {
      if (n === 2) edges.push([0, 1]);
      return edges;
    }
    const spineLen = Math.max(2, Math.floor(n * (0.4 + rng() * 0.25)));
    for (let i = 1; i < spineLen; i++) {
      edges.push([i - 1, i]);
    }
    for (let i = spineLen; i < n; i++) {
      const spineNode = Math.floor(rng() * spineLen);
      edges.push([spineNode, i]);
    }
    return edges;
  }

  function buildAdj(n, edges) {
    const adj = Array.from({ length: n }, () => []);
    for (const [u, v] of edges) {
      adj[u].push(v);
      adj[v].push(u);
    }
    return adj;
  }

  // --- Diameter Solvers (Step-by-step snapshots) ---
  function edgeKey(a, b) {
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }

  function collectAtDepth(adj, start, blocked, targetDepth) {
    const results = [];
    const stack = [{ node: start, parent: blocked, path: [start] }];
    while (stack.length > 0) {
      const { node, parent, path } = stack.pop();
      const depth = path.length - 1;
      if (depth === targetDepth) {
        results.push(path);
        continue;
      }
      for (const nb of adj[node]) {
        if (nb !== parent) {
          stack.push({ node: nb, parent: node, path: [...path, nb] });
        }
      }
    }
    return results;
  }

  function findAllDiameters(adj, basePath) {
    const D = basePath.length - 1;
    const MAX_LIST = 200;

    if (D <= 0) {
      return {
        centerNodes: [basePath[0]],
        centerLabel: `${basePath[0]}`,
        paths: [basePath],
        totalCount: 1,
        allEndpoints: new Set([basePath[0]])
      };
    }

    const paths = [];
    const allEndpoints = new Set();
    let totalCount = 0;

    if (D % 2 === 0) {
      const c = basePath[D / 2];
      const half = D / 2;
      const branches = [];

      for (const nb of adj[c]) {
        const subPaths = collectAtDepth(adj, nb, c, half - 1);
        if (subPaths.length > 0) {
          branches.push(subPaths);
          for (const sp of subPaths) {
            allEndpoints.add(sp[sp.length - 1]);
          }
        }
      }

      for (let i = 0; i < branches.length; i++) {
        for (let j = i + 1; j < branches.length; j++) {
          totalCount += branches[i].length * branches[j].length;
          if (paths.length < MAX_LIST) {
            for (const pA of branches[i]) {
              for (const pB of branches[j]) {
                if (paths.length >= MAX_LIST) break;
                const combined = [...[...pA].reverse(), c, ...pB];
                paths.push(combined);
              }
            }
          }
        }
      }

      return {
        centerNodes: [c],
        centerLabel: `${c}`,
        paths,
        totalCount,
        allEndpoints
      };
    }

    // Odd diameter: unique center edge (c1, c2)
    const c1 = basePath[(D - 1) / 2];
    const c2 = basePath[(D + 1) / 2];
    const half = (D - 1) / 2;

    const leftBranches = collectAtDepth(adj, c1, c2, half);
    const rightBranches = collectAtDepth(adj, c2, c1, half);

    for (const lp of leftBranches) allEndpoints.add(lp[lp.length - 1]);
    for (const rp of rightBranches) allEndpoints.add(rp[rp.length - 1]);

    totalCount = leftBranches.length * rightBranches.length;
    for (const lp of leftBranches) {
      for (const rp of rightBranches) {
        if (paths.length >= MAX_LIST) break;
        paths.push([...[...lp].reverse(), ...rp]);
      }
      if (paths.length >= MAX_LIST) break;
    }

    return {
      centerNodes: [c1, c2],
      centerLabel: `${c1}—${c2}`,
      paths,
      totalCount,
      allEndpoints
    };
  }

  function solveDoubleBFS(n, adj, startNode) {
    const steps = [];
    const dist = new Array(n).fill(null);

    const makeStep = (desc, overrides = {}) => ({
      desc,
      pass: overrides.pass || 1,
      visited: new Set(overrides.visited || []),
      pass1Visited: new Set(overrides.pass1Visited || []),
      frontier: new Set(overrides.frontier || []),
      activeNode: overrides.activeNode ?? null,
      u: overrides.u ?? null,
      v: overrides.v ?? null,
      dist: [...dist],
      diameterPath: overrides.diameterPath ? [...overrides.diameterPath] : [],
      diameterEdges: new Set(overrides.diameterEdges || []),
      diameter: overrides.diameter ?? null,
      allPaths: overrides.allPaths || null,
      totalPathCount: overrides.totalPathCount ?? null,
      allEndpoints: overrides.allEndpoints || null,
      centerNodes: overrides.centerNodes ? new Set(overrides.centerNodes) : new Set(),
      activeEdges: new Set(overrides.activeEdges || [])
    });

    // Pass 1
    const visited1 = new Set([startNode]);
    dist[startNode] = 0;
    let queue = [startNode];
    let farthest1 = startNode;

    steps.push(
      makeStep(`Pass 1: Start BFS from node ${startNode} to find one endpoint of the diameter.`, {
        pass: 1,
        visited: visited1,
        pass1Visited: visited1,
        frontier: queue,
        activeNode: startNode
      })
    );

    const treeEdges1 = new Set();
    while (queue.length > 0) {
      const curr = queue.shift();
      if (dist[curr] > dist[farthest1]) {
        farthest1 = curr;
      }

      const nextFrontier = [];
      for (const nxt of adj[curr]) {
        if (!visited1.has(nxt)) {
          visited1.add(nxt);
          dist[nxt] = dist[curr] + 1;
          queue.push(nxt);
          nextFrontier.push(nxt);
          treeEdges1.add(edgeKey(curr, nxt));
        }
      }

      steps.push(
        makeStep(
          nextFrontier.length
            ? `Pass 1: Visit node ${curr} (dist ${dist[curr]}), enqueue [${nextFrontier.join(', ')}].`
            : `Pass 1: Visit leaf node ${curr} (dist ${dist[curr]}).`,
          {
            pass: 1,
            visited: visited1,
            pass1Visited: visited1,
            frontier: queue,
            activeNode: curr,
            u: farthest1,
            activeEdges: treeEdges1
          }
        )
      );
    }

    const u = farthest1;
    steps.push(
      makeStep(`Pass 1 complete: Farthest node from ${startNode} is u = ${u} (distance ${dist[u]}).`, {
        pass: 1,
        visited: visited1,
        pass1Visited: visited1,
        u,
        activeEdges: treeEdges1
      })
    );

    // Pass 2
    dist.fill(null);
    const parent = new Array(n).fill(-1);
    const visited2 = new Set([u]);
    dist[u] = 0;
    queue = [u];
    let farthest2 = u;
    const treeEdges2 = new Set();

    steps.push(
      makeStep(`Pass 2: Start BFS from endpoint u = ${u} to find the opposite endpoint v.`, {
        pass: 2,
        visited: visited2,
        pass1Visited: visited1,
        frontier: queue,
        activeNode: u,
        u
      })
    );

    while (queue.length > 0) {
      const curr = queue.shift();
      if (dist[curr] > dist[farthest2]) {
        farthest2 = curr;
      }

      const nextFrontier = [];
      for (const nxt of adj[curr]) {
        if (!visited2.has(nxt)) {
          visited2.add(nxt);
          dist[nxt] = dist[curr] + 1;
          parent[nxt] = curr;
          queue.push(nxt);
          nextFrontier.push(nxt);
          treeEdges2.add(edgeKey(curr, nxt));
        }
      }

      steps.push(
        makeStep(
          nextFrontier.length
            ? `Pass 2: Visit node ${curr} (dist ${dist[curr]}), enqueue [${nextFrontier.join(', ')}].`
            : `Pass 2: Visit leaf node ${curr} (dist ${dist[curr]}).`,
          {
            pass: 2,
            visited: visited2,
            pass1Visited: visited1,
            frontier: queue,
            activeNode: curr,
            u,
            v: farthest2,
            activeEdges: treeEdges2
          }
        )
      );
    }

    const v = farthest2;
    const path = [];
    let cur = v;
    while (cur !== -1) {
      path.push(cur);
      cur = parent[cur];
    }
    path.reverse();

    const diamEdges = new Set();
    for (let i = 0; i < path.length - 1; i++) {
      diamEdges.add(edgeKey(path[i], path[i + 1]));
    }

    const diamResult = findAllDiameters(adj, path);

    steps.push(
      makeStep(
        `Pass 3: Expand from tree center (${diamResult.centerLabel}) to locate all diameter endpoints.`,
        {
          pass: 2,
          visited: visited2,
          pass1Visited: visited1,
          frontier: diamResult.centerNodes,
          u,
          v,
          diameterPath: path,
          diameterEdges: diamEdges,
          diameter: dist[v]
        }
      )
    );

    steps.push(
      makeStep(
        `Found ${diamResult.totalCount} diameter path${diamResult.totalCount === 1 ? '' : 's'} of length ${dist[v]} (center ${diamResult.centerLabel}).`,
        {
          pass: 3,
          visited: visited2,
          pass1Visited: visited1,
          u,
          v,
          diameterPath: path,
          diameterEdges: diamEdges,
          diameter: dist[v],
          allPaths: diamResult.paths,
          totalPathCount: diamResult.totalCount,
          allEndpoints: diamResult.allEndpoints,
          centerNodes: diamResult.centerNodes
        }
      )
    );

    return steps;
  }

  function solveTreeDP(n, adj, startNode) {
    const steps = [];
    const height = new Array(n).fill(null);
    const visited = new Set();
    const activeEdges = new Set();

    let bestDiam = 0;
    let bestU = startNode;
    let bestV = startNode;
    let bestLCA = startNode;

    // Track deepest leaf in each node's subtree
    const deepestLeaf = new Array(n).fill(null);
    const parentArr = new Array(n).fill(-1);

    const makeStep = (desc, overrides = {}) => ({
      desc,
      pass: overrides.pass || 1,
      visited: new Set(visited),
      pass1Visited: new Set(visited),
      frontier: new Set(overrides.frontier || []),
      activeNode: overrides.activeNode ?? null,
      u: overrides.u ?? null,
      v: overrides.v ?? null,
      dist: height.map((h) => (h === null ? null : h)),
      diameterPath: overrides.diameterPath ? [...overrides.diameterPath] : [],
      diameterEdges: new Set(overrides.diameterEdges || []),
      diameter: overrides.diameter ?? null,
      activeEdges: new Set(activeEdges)
    });

    steps.push(
      makeStep(`Tree DP: Root tree at node ${startNode} and compute subtree heights bottom-up.`, {
        frontier: [startNode],
        activeNode: startNode
      })
    );

    function dfs(u, p) {
      parentArr[u] = p;
      visited.add(u);
      if (p !== -1) activeEdges.add(edgeKey(u, p));

      const children = adj[u].filter((x) => x !== p);
      for (const c of children) {
        dfs(c, u);
      }

      if (children.length === 0) {
        height[u] = 0;
        deepestLeaf[u] = u;
        steps.push(
          makeStep(`Leaf ${u}: subtree height = 0.`, {
            activeNode: u,
            u: bestU,
            v: bestV
          })
        );
        return;
      }

      // Find top 2 child heights
      let top1 = -1;
      let leaf1 = u;
      let top2 = -1;
      let leaf2 = u;

      for (const c of children) {
        const ch = height[c];
        if (ch > top1) {
          top2 = top1;
          leaf2 = leaf1;
          top1 = ch;
          leaf1 = deepestLeaf[c];
        } else if (ch > top2) {
          top2 = ch;
          leaf2 = deepestLeaf[c];
        }
      }

      height[u] = top1 + 1;
      deepestLeaf[u] = leaf1;

      const throughU = top1 + 1 + (top2 >= 0 ? top2 + 1 : 0);
      if (throughU > bestDiam) {
        bestDiam = throughU;
        bestU = leaf1;
        bestV = top2 >= 0 ? leaf2 : u;
        bestLCA = u;
      }

      steps.push(
        makeStep(
          `Node ${u}: height = ${height[u]}, longest path through ${u} = ${throughU} (best so far: ${bestDiam}).`,
          {
            activeNode: u,
            u: bestU,
            v: bestV
          }
        )
      );
    }

    dfs(startNode, -1);

    // Reconstruct path from bestU -> bestLCA -> bestV
    const pathUpU = [];
    let cur = bestU;
    while (cur !== bestLCA && cur !== -1) {
      pathUpU.push(cur);
      cur = parentArr[cur];
    }
    pathUpU.push(bestLCA);

    const pathUpV = [];
    cur = bestV;
    while (cur !== bestLCA && cur !== -1) {
      pathUpV.push(cur);
      cur = parentArr[cur];
    }
    pathUpV.reverse();
    const fullPath = [...pathUpU, ...pathUpV];

    const diamEdges = new Set();
    for (let i = 0; i < fullPath.length - 1; i++) {
      diamEdges.add(edgeKey(fullPath[i], fullPath[i + 1]));
    }

    const diamResult = findAllDiameters(adj, fullPath);

    steps.push(
      makeStep(`Tree DP complete: Expand from center (${diamResult.centerLabel}) to enumerate all diameter paths.`, {
        pass: 2,
        frontier: diamResult.centerNodes,
        u: bestU,
        v: bestV,
        diameterPath: fullPath,
        diameterEdges: diamEdges,
        diameter: bestDiam
      })
    );

    steps.push(
      makeStep(
        `Found ${diamResult.totalCount} diameter path${diamResult.totalCount === 1 ? '' : 's'} of length ${bestDiam} (center ${diamResult.centerLabel}).`,
        {
          pass: 3,
          u: bestU,
          v: bestV,
          diameterPath: fullPath,
          diameterEdges: diamEdges,
          diameter: bestDiam,
          allPaths: diamResult.paths,
          totalPathCount: diamResult.totalCount,
          allEndpoints: diamResult.allEndpoints,
          centerNodes: diamResult.centerNodes
        }
      )
    );

    return steps;
  }

  function findDiameterFromCenters(adj, centers) {
    function deepestPath(start, blocked) {
      let best = [start];
      const stack = [{ node: start, parent: blocked, path: [start] }];
      while (stack.length > 0) {
        const { node, parent, path } = stack.pop();
        if (path.length > best.length) {
          best = path;
        }
        for (const nb of adj[node]) {
          if (nb !== parent) {
            stack.push({ node: nb, parent: node, path: [...path, nb] });
          }
        }
      }
      return best;
    }

    if (centers.length === 1) {
      const c = centers[0];
      const branches = adj[c].map((nb) => deepestPath(nb, c)).sort((a, b) => b.length - a.length);
      if (branches.length === 0) return [c];
      if (branches.length === 1) return [c, ...branches[0]];
      return [...[...branches[0]].reverse(), c, ...branches[1]];
    }

    const [c1, c2] = centers;
    const left = deepestPath(c1, c2);
    const right = deepestPath(c2, c1);
    return [...[...left].reverse(), ...right];
  }

  function solveOnionPeeling(n, adj) {
    const steps = [];
    const deg = adj.map((nbs) => nbs.length);
    const peelLayer = new Array(n).fill(null);
    const peeled = new Set();
    let remaining = n;

    const makeStep = (desc, overrides = {}) => ({
      algo: 'onion',
      desc,
      pass: overrides.pass || 1,
      visited: new Set(),
      pass1Visited: new Set(),
      frontier: new Set(overrides.frontier || []),
      activeNode: null,
      u: overrides.u ?? null,
      v: overrides.v ?? null,
      dist: new Array(n).fill(null),
      degrees: deg.map((d, idx) => (peeled.has(idx) ? null : d)),
      peelLayer: [...peelLayer],
      peeled: new Set(peeled),
      remaining,
      currentLayer: overrides.currentLayer ?? 0,
      maxLayer: 1,
      diameterPath: overrides.diameterPath ? [...overrides.diameterPath] : [],
      diameterEdges: new Set(overrides.diameterEdges || []),
      diameter: overrides.diameter ?? null,
      allPaths: overrides.allPaths || null,
      totalPathCount: overrides.totalPathCount ?? null,
      allEndpoints: overrides.allEndpoints || null,
      centerNodes: overrides.centerNodes ? new Set(overrides.centerNodes) : new Set(),
      activeEdges: new Set(overrides.activeEdges || [])
    });

    const edgesForLeaves = (leafList) => {
      const edgeSet = new Set();
      for (const leaf of leafList) {
        for (const nb of adj[leaf]) {
          if (!peeled.has(nb)) {
            edgeSet.add(edgeKey(leaf, nb));
          }
        }
      }
      return edgeSet;
    };

    let leaves = [];
    for (let i = 0; i < n; i++) {
      if (deg[i] <= 1) leaves.push(i);
    }

    if (remaining <= 2) {
      const centers = Array.from({ length: n }, (_, i) => i);
      const basePath = findDiameterFromCenters(adj, centers);
      const diamEdges = new Set();
      for (let i = 0; i < basePath.length - 1; i++) {
        diamEdges.add(edgeKey(basePath[i], basePath[i + 1]));
      }
      const diamResult = findAllDiameters(adj, basePath);
      steps.push(
        makeStep(
          `Center found immediately: ${centers.length === 1 ? 'node ' + centers[0] : 'nodes ' + centers[0] + ' — ' + centers[1]} (${n} node${n === 1 ? '' : 's'} total).`,
          {
            pass: 3,
            u: basePath[0],
            v: basePath[basePath.length - 1],
            diameterPath: basePath,
            diameterEdges: diamEdges,
            diameter: basePath.length - 1,
            allPaths: diamResult.paths,
            totalPathCount: diamResult.totalCount,
            allEndpoints: diamResult.allEndpoints,
            centerNodes: diamResult.centerNodes,
            currentLayer: 0
          }
        )
      );
      return steps;
    }

    steps.push(
      makeStep(
        `Onion peeling: ${n} nodes in core. Layer 1 targets ${leaves.length} leaf node${leaves.length === 1 ? '' : 's'} (deg ≤ 1).`,
        {
          frontier: leaves,
          activeEdges: edgesForLeaves(leaves),
          currentLayer: 1
        }
      )
    );

    let layer = 0;
    while (remaining > 2) {
      layer++;
      const toPeel = [...leaves];
      const nextLeaves = [];

      for (const leaf of toPeel) {
        peeled.add(leaf);
        peelLayer[leaf] = layer;
        remaining--;
        for (const nb of adj[leaf]) {
          if (!peeled.has(nb)) {
            deg[nb]--;
            if (deg[nb] === 1) {
              nextLeaves.push(nb);
            }
          }
        }
      }

      steps.push(
        makeStep(
          `Peel Layer ${layer}: Removed [${toPeel.join(', ')}]. ${remaining} node${remaining === 1 ? '' : 's'} remain in core.`,
          {
            currentLayer: layer
          }
        )
      );

      if (remaining > 2) {
        steps.push(
          makeStep(
            `Layer ${layer + 1}: ${nextLeaves.length} newly exposed leaf node${nextLeaves.length === 1 ? '' : 's'} (deg ≤ 1) ready to peel.`,
            {
              frontier: nextLeaves,
              activeEdges: edgesForLeaves(nextLeaves),
              currentLayer: layer + 1
            }
          )
        );
        leaves = nextLeaves;
      }
    }

    const centers = [];
    for (let i = 0; i < n; i++) {
      if (!peeled.has(i)) centers.push(i);
    }
    const basePath = findDiameterFromCenters(adj, centers);
    const diamEdges = new Set();
    for (let i = 0; i < basePath.length - 1; i++) {
      diamEdges.add(edgeKey(basePath[i], basePath[i + 1]));
    }
    const diamResult = findAllDiameters(adj, basePath);

    steps.push(
      makeStep(
        `Center found: ${centers.length === 1 ? 'node ' + centers[0] : 'nodes ' + centers[0] + ' — ' + centers[1]} after peeling ${layer} layer${layer === 1 ? '' : 's'} (diameter ${basePath.length - 1}).`,
        {
          pass: 3,
          u: basePath[0],
          v: basePath[basePath.length - 1],
          diameterPath: basePath,
          diameterEdges: diamEdges,
          diameter: basePath.length - 1,
          allPaths: diamResult.paths,
          totalPathCount: diamResult.totalCount,
          allEndpoints: diamResult.allEndpoints,
          centerNodes: diamResult.centerNodes,
          currentLayer: layer
        }
      )
    );

    const maxLayer = Math.max(1, layer);
    for (const s of steps) {
      s.maxLayer = maxLayer;
    }

    return steps;
  }

  // --- Simulation State ---
  const state = {
    n: 20,
    edges: [],
    adj: [],
    compSizes: [],
    nodes: [], // { id, x, y, vx, vy }
    startRoot: 0,
    steps: [],
    stepIdx: 0,
    selectedPathIdx: 'all',
    playing: false,
    timerId: null,
    mode: '2d',
    viz3dMode: 'lift',
    camera: { x: 0, y: 0, scale: 1 },
    dragNode: null,
    panning: false,
    panStart: { x: 0, y: 0 },
    pointerDownPos: { x: 0, y: 0 },
    movedDuringDrag: false
  };

  // --- DOM Elements ---
  const canvas = document.getElementById('tree-canvas');
  const canvas3d = document.getElementById('tree-canvas-3d');
  const ctx = canvas.getContext('2d');
  const canvasWrap = document.getElementById('canvas-wrap');

  const elGenMethod = document.getElementById('gen-method');
  const elNodeCount = document.getElementById('node-count');
  const elNodeCountVal = document.getElementById('node-count-val');
  const elSeedInput = document.getElementById('seed-input');
  const btnRandomSeed = document.getElementById('btn-random-seed');
  const btnGenerate = document.getElementById('btn-generate');

  const elSolveMethod = document.getElementById('solve-method');
  const elSpeedSelect = document.getElementById('speed-select');
  const elSpeedLabel = document.getElementById('speed-label');

  const btnStepBack = document.getElementById('btn-step-back');
  const btnPlay = document.getElementById('btn-play');
  const btnStepFwd = document.getElementById('btn-step-fwd');
  const btnReset = document.getElementById('btn-reset');
  const btnFit = document.getElementById('btn-fit');
  const btnInstant = document.getElementById('btn-instant');

  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const playLabel = document.getElementById('play-label');

  const elStepCounter = document.getElementById('step-counter');
  const elTraceDesc = document.getElementById('trace-desc');
  const elPathReadout = document.getElementById('path-readout');
  const elPathsHeading = document.getElementById('paths-heading');
  const elPathList = document.getElementById('path-list');
  const btnShowAllPaths = document.getElementById('btn-show-all-paths');

  const statDiameter = document.getElementById('stat-diameter');
  const statTotalPaths = document.getElementById('stat-total-paths');
  const statEndpoints = document.getElementById('stat-endpoints');
  const statCounts = document.getElementById('stat-counts');
  const statRootLabel = document.getElementById('stat-root-label');
  const statRoot = document.getElementById('stat-root');
  const elLegendList = document.getElementById('legend-list');

  const mode2dBtn = document.getElementById('mode-2d');
  const mode3dBtn = document.getElementById('mode-3d');
  const solver2dPanel = document.getElementById('solver-2d-panel');
  const solver3dPanel = document.getElementById('solver-3d-panel');
  const playbackPanel = document.getElementById('playback-panel');
  const mode3dLiftBtn = document.getElementById('mode-3d-lift');
  const mode3dOnionBtn = document.getElementById('mode-3d-onion');
  const liftStepsWrap = document.getElementById('lift-steps-wrap');
  const btn3dHeap = document.getElementById('btn-3d-heap');
  const btn3dLift1 = document.getElementById('btn-3d-lift1');
  const btn3dLift2 = document.getElementById('btn-3d-lift2');
  const btn3dCenter = document.getElementById('btn-3d-center');
  const label3dLift1 = document.getElementById('label-3d-lift1');
  const label3dLift2 = document.getElementById('label-3d-lift2');
  const label3dCenter = document.getElementById('label-3d-center');
  const toggle3dSpine = document.getElementById('toggle-3d-spine');
  const label3dSpine = document.getElementById('label-3d-spine');
  const elSpread3d = document.getElementById('spread-3d');
  const elSpread3dVal = document.getElementById('spread-3d-val');
  const cam3dControls = document.getElementById('cam-3d-controls');
  const btn3dZoomIn = document.getElementById('btn-3d-zoom-in');
  const btn3dZoomOut = document.getElementById('btn-3d-zoom-out');
  const btn3dPanUp = document.getElementById('btn-3d-pan-up');
  const btn3dPanDown = document.getElementById('btn-3d-pan-down');
  const canvasHint = document.getElementById('canvas-hint');

  const sim3d = new window.String3DSimulation(canvas3d, canvasWrap, {
    onStateChange: update3DControls
  });

  const speedMap = {
    1: { label: '0.5x', ms: 650 },
    2: { label: '1x', ms: 340 },
    3: { label: '2x', ms: 160 },
    4: { label: '4x', ms: 70 }
  };

  // --- Layout Initialization (BFS radial + force relaxation) ---
  function initNodePositions(n, adj) {
    const nodes = new Array(n);
    const visited = new Set([0]);
    const queue = [{ id: 0, depth: 0, angleMin: 0, angleMax: Math.PI * 2 }];
    nodes[0] = { id: 0, x: 0, y: 0, vx: 0, vy: 0 };

    while (queue.length > 0) {
      const { id, depth, angleMin, angleMax } = queue.shift();
      const children = adj[id].filter((x) => !visited.has(x));
      if (children.length === 0) continue;

      const span = angleMax - angleMin;
      const step = span / children.length;
      const radius = (depth + 1) * 78;

      children.forEach((child, idx) => {
        visited.add(child);
        const a0 = angleMin + idx * step;
        const a1 = a0 + step;
        const mid = (a0 + a1) / 2;
        nodes[child] = {
          id: child,
          x: Math.cos(mid) * radius,
          y: Math.sin(mid) * radius,
          vx: 0,
          vy: 0
        };
        queue.push({ id: child, depth: depth + 1, angleMin: a0, angleMax: a1 });
      });
    }

    // Run 140 synchronous relaxation steps so initial render is well-spaced
    state.nodes = nodes;
    for (let i = 0; i < 140; i++) {
      stepPhysics(0.85);
    }
  }

  function stepPhysics(damping = 0.82) {
    const nodes = state.nodes;
    const n = nodes.length;
    const repulsion = 4200;
    const springLen = 76;
    const springK = 0.065;
    const centerK = 0.008;

    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      if (state.dragNode === a) continue;

      let fx = -a.x * centerK;
      let fy = -a.y * centerK;

      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const b = nodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 16) d2 = 16;
        const f = repulsion / d2;
        const d = Math.sqrt(d2);
        fx += (dx / d) * f;
        fy += (dy / d) * f;
      }

      for (const nbId of state.adj[i]) {
        const b = nodes[nbId];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const stretch = d - springLen;
        fx += (dx / d) * stretch * springK;
        fy += (dy / d) * stretch * springK;
      }

      a.vx = (a.vx + fx) * damping;
      a.vy = (a.vy + fy) * damping;
      a.x += a.vx;
      a.y += a.vy;
    }
  }

  function fitCamera() {
    if (state.nodes.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const node of state.nodes) {
      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.y > maxY) maxY = node.y;
    }
    const pad = 72;
    const w = canvasWrap.clientWidth || 800;
    const h = canvasWrap.clientHeight || 600;
    const treeW = Math.max(120, maxX - minX + pad * 2);
    const treeH = Math.max(120, maxY - minY + pad * 2);
    const scale = Math.min(1.4, Math.min(w / treeW, h / treeH));

    state.camera.scale = scale;
    state.camera.x = w / 2 - ((minX + maxX) / 2) * scale;
    state.camera.y = h / 2 - ((minY + maxY) / 2) * scale;
  }

  // --- Solver & Playback ---
  function getFinalDiamInfo() {
    const last = state.steps[state.steps.length - 1];
    if (!last) {
      return {
        diameter: 0,
        diamEdges: new Set(),
        diamSet: new Set(),
        centerNodes: new Set(),
        endpoints: new Set(),
        diamPaths: []
      };
    }
    const hi = getHighlightedDiameter(last, true);
    let diamPaths = [];
    if (last.allPaths && last.allPaths.length > 0) {
      diamPaths =
        state.selectedPathIdx === 'all'
          ? last.allPaths
          : [last.allPaths[state.selectedPathIdx] || last.allPaths[0]];
    } else if (last.diameterPath && last.diameterPath.length > 0) {
      diamPaths = [last.diameterPath];
    }
    return {
      diameter: last.diameter || 0,
      diamEdges: hi.diamEdges,
      diamSet: hi.diamSet,
      centerNodes: last.centerNodes || new Set(),
      endpoints: hi.endpoints,
      diamPaths,
      hasExplicitPath: state.selectedPathIdx !== 'all'
    };
  }

  function updateLegend() {
    const isOnion = elSolveMethod.value === 'onion-peeling';
    if (isOnion) {
      elLegendList.innerHTML = `
        <li class="legend-item">
          <span class="dot dot-core"></span>
          <span>Active core (deg)</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-frontier"></span>
          <span>Leaf to peel (deg ≤ 1)</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-peeled"></span>
          <span>Peeled layer (L#)</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-center"></span>
          <span>Center node</span>
        </li>
      `;
    } else {
      elLegendList.innerHTML = `
        <li class="legend-item">
          <span class="dot dot-idle"></span>
          <span>Unvisited node</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-pass1"></span>
          <span>Pass 1 visited</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-frontier"></span>
          <span>Active frontier</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-endpoint"></span>
          <span>Endpoint (u or v)</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-diameter"></span>
          <span>Diameter path</span>
        </li>
        <li class="legend-item">
          <span class="dot dot-center"></span>
          <span>Center node</span>
        </li>
      `;
    }
  }

  function update3DControls(info) {
    if (state.viz3dMode === 'onion') {
      const current = state.steps[state.stepIdx];
      if (state.mode === '3d' && current) {
        elTraceDesc.textContent = current.desc;
      }
      return;
    }

    const stage = info ? info.liftStage : sim3d.liftStage;
    const lowest = info ? info.lowestId : sim3d.lowestId;
    const pinched = info ? info.pinchedId : sim3d.pinchedId;
    const centerSet = getFinalDiamInfo().centerNodes;
    const firstCenter = centerSet.size > 0 ? centerSet.values().next().value : null;
    const isCenterLifted = stage !== 'heap' && pinched !== null && centerSet.has(pinched);

    btn3dHeap.classList.toggle('is-current', stage === 'heap');
    btn3dLift1.classList.toggle('is-current', stage === 'lift1' && !isCenterLifted);
    btn3dLift2.classList.toggle('is-current', stage === 'lift2' && !isCenterLifted);
    btn3dCenter.classList.toggle('is-current', isCenterLifted);

    label3dLift1.textContent = `Lift by knot ${state.startRoot}`;
    if (firstCenter !== null) {
      btn3dCenter.disabled = false;
      label3dCenter.textContent = `Lift by center (${Array.from(centerSet).join(', ')})`;
    } else {
      btn3dCenter.disabled = true;
      label3dCenter.textContent = 'Lift by center';
    }
    if (lowest !== null) {
      btn3dLift2.disabled = false;
      label3dLift2.textContent = `Grab lowest knot (${lowest})`;
    } else {
      btn3dLift2.disabled = true;
      label3dLift2.textContent = 'Grab lowest knot';
    }

    if (state.mode === '3d') {
      if (stage === 'heap') {
        elTraceDesc.textContent = 'Heap on table: Click any knot or press Lift 1 to pinch and raise it into the air.';
      } else if (stage === 'lift1') {
        elTraceDesc.textContent = `Lift 1 (knot ${sim3d.pinchedId}): Gravity pulls branches into taut layers. Knot ${lowest} hangs lowest—grab it for Lift 2.`;
      } else {
        elTraceDesc.textContent = `Lift 2 (knot ${sim3d.pinchedId}): The entire main spine hangs straight down, forcing the opposite tip to the bottom.`;
      }
    }
  }

  function apply3DPanelState() {
    const is3D = state.mode === '3d';
    const isOnion3D = is3D && state.viz3dMode === 'onion';

    mode3dLiftBtn.classList.toggle('active', state.viz3dMode === 'lift');
    mode3dOnionBtn.classList.toggle('active', state.viz3dMode === 'onion');
    mode3dLiftBtn.setAttribute('aria-selected', String(state.viz3dMode === 'lift'));
    mode3dOnionBtn.setAttribute('aria-selected', String(state.viz3dMode === 'onion'));

    liftStepsWrap.classList.toggle('hidden', state.viz3dMode === 'onion');
    playbackPanel.classList.toggle('hidden', is3D && !isOnion3D);
    btnInstant.classList.toggle('hidden', is3D && !isOnion3D);
    label3dSpine.textContent = state.viz3dMode === 'onion' ? 'Highlight diameter paths' : 'Highlight main spine';

    if (is3D) {
      canvasHint.textContent = isOnion3D
        ? 'Drag to orbit · Right-drag or Shift-drag to pan · Drag any knot · Scroll to zoom'
        : 'Drag to orbit · Right-drag or Shift-drag to pan · Click knot to lift · Scroll to zoom';
    } else {
      canvasHint.textContent = elSolveMethod.value === 'onion-peeling'
        ? 'Drag any node to rearrange · Scroll to zoom · Step or run onion peeling'
        : 'Drag any node to rearrange · Click a node to set start root';
    }
  }

  function set3DSubMode(subMode) {
    if (state.viz3dMode === subMode && sim3d.vizMode === subMode) return;
    stopPlayback();
    state.viz3dMode = subMode;

    if (subMode === 'onion') {
      if (elSolveMethod.value !== 'onion-peeling') {
        elSolveMethod.value = 'onion-peeling';
        rebuildSteps();
      }
      sim3d.setVizMode('onion');
      sim3d.setOnionStep(state.steps[state.stepIdx]);
    } else {
      if (elSolveMethod.value === 'onion-peeling') {
        elSolveMethod.value = 'double-bfs';
        rebuildSteps();
      }
      state.stepIdx = Math.max(0, state.steps.length - 1);
      sim3d.setVizMode('lift');
      sim3d.updateDiameterHighlight(getFinalDiamInfo());
    }

    apply3DPanelState();
    updateUI();
    update3DControls();
  }

  function setMode(nextMode) {
    if (state.mode === nextMode) return;
    stopPlayback();
    state.mode = nextMode;

    const is3D = nextMode === '3d';
    mode2dBtn.classList.toggle('active', !is3D);
    mode3dBtn.classList.toggle('active', is3D);
    mode2dBtn.setAttribute('aria-selected', String(!is3D));
    mode3dBtn.setAttribute('aria-selected', String(is3D));

    solver2dPanel.classList.toggle('hidden', is3D);
    solver3dPanel.classList.toggle('hidden', !is3D);
    cam3dControls.classList.toggle('hidden', !is3D);
    canvas.classList.toggle('hidden', is3D);
    canvas3d.classList.toggle('hidden', !is3D);

    if (is3D) {
      const targetSubMode = elSolveMethod.value === 'onion-peeling' ? 'onion' : 'lift';
      state.viz3dMode = targetSubMode;
      sim3d.resize();
      sim3d.resetClock();
      if (targetSubMode === 'onion') {
        sim3d.setVizMode('onion');
        sim3d.setOnionStep(state.steps[state.stepIdx]);
      } else {
        state.stepIdx = Math.max(0, state.steps.length - 1);
        sim3d.setVizMode('lift');
        sim3d.updateDiameterHighlight(getFinalDiamInfo());
      }
      apply3DPanelState();
      updateUI();
      update3DControls();
    } else {
      apply3DPanelState();
      resizeCanvas();
      updateUI();
    }
  }

  function rebuildSteps() {
    stopPlayback();
    state.stepIdx = 0;
    state.selectedPathIdx = 'all';
    const method = elSolveMethod.value;
    if (method === 'double-bfs') {
      state.steps = solveDoubleBFS(state.n, state.adj, state.startRoot);
    } else if (method === 'tree-dp') {
      state.steps = solveTreeDP(state.n, state.adj, state.startRoot);
    } else {
      state.steps = solveOnionPeeling(state.n, state.adj);
    }

    state.viz3dMode = method === 'onion-peeling' ? 'onion' : 'lift';
    if (state.mode === '3d' && state.viz3dMode === 'lift') {
      state.stepIdx = Math.max(0, state.steps.length - 1);
    }

    updateLegend();
    apply3DPanelState();
    sim3d.setTree(state.n, state.edges, state.adj, getFinalDiamInfo(), state.viz3dMode);
    if (state.viz3dMode === 'onion') {
      sim3d.setOnionStep(state.steps[state.stepIdx]);
    }
    updateUI();
    update3DControls();
  }

  function computeAllCompSizes(n, adj) {
    if (n <= 0) return [];
    const parent = new Array(n).fill(-1);
    const sz = new Array(n).fill(1);
    const order = [];
    const stack = [0];
    while (stack.length > 0) {
      const u = stack.pop();
      order.push(u);
      for (const v of adj[u]) {
        if (v !== parent[u]) {
          parent[v] = u;
          stack.push(v);
        }
      }
    }
    for (let i = order.length - 1; i >= 0; i--) {
      const u = order[i];
      if (parent[u] !== -1) sz[parent[u]] += sz[u];
    }
    const result = new Array(n);
    for (let u = 0; u < n; u++) {
      const sizes = [];
      for (const v of adj[u]) {
        sizes.push(parent[v] === u ? sz[v] : n - sz[u]);
      }
      sizes.sort((a, b) => b - a);
      result[u] = sizes;
    }
    return result;
  }

  function generateTree() {
    stopPlayback();
    state.n = parseInt(elNodeCount.value, 10);
    if (state.startRoot >= state.n) state.startRoot = 0;

    const rng = createRng(elSeedInput.value.trim() || '4207');
    const method = elGenMethod.value;

    let edges = [];
    if (method === 'prufer') edges = generatePruferTree(state.n, rng);
    else if (method === 'attachment') edges = generateAttachmentTree(state.n, rng);
    else if (method === 'bounded') edges = generateBoundedTree(state.n, rng, 3);
    else edges = generateCaterpillarTree(state.n, rng);

    state.edges = edges;
    state.adj = buildAdj(state.n, edges);
    state.compSizes = computeAllCompSizes(state.n, state.adj);
    initNodePositions(state.n, state.adj);
    fitCamera();
    rebuildSteps();
  }

  function stopPlayback() {
    state.playing = false;
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
    iconPlay.classList.remove('hidden');
    iconPause.classList.add('hidden');
    playLabel.textContent = 'Run solver';
  }

  function scheduleNextStep() {
    if (!state.playing) return;
    if (state.stepIdx >= state.steps.length - 1) {
      stopPlayback();
      return;
    }
    const speed = speedMap[elSpeedSelect.value] || speedMap[2];
    state.timerId = setTimeout(() => {
      if (!state.playing) return;
      state.stepIdx = Math.min(state.steps.length - 1, state.stepIdx + 1);
      updateUI();
      scheduleNextStep();
    }, speed.ms);
  }

  function togglePlay() {
    if (state.playing) {
      stopPlayback();
      return;
    }
    if (state.stepIdx >= state.steps.length - 1) {
      state.stepIdx = 0;
      updateUI();
    }
    state.playing = true;
    iconPlay.classList.add('hidden');
    iconPause.classList.remove('hidden');
    playLabel.textContent = 'Pause';
    scheduleNextStep();
  }

  function getHighlightedDiameter(step, includeAllOnion = false) {
    const diamEdges = new Set();
    const diamSet = new Set();
    const endpoints = new Set();

    if (!step) return { diamEdges, diamSet, endpoints };

    if (step.algo === 'onion' && state.selectedPathIdx === 'all' && !includeAllOnion) {
      if (step.centerNodes && step.centerNodes.size > 0) {
        const centers = Array.from(step.centerNodes);
        for (const c of centers) diamSet.add(c);
        if (centers.length === 2) {
          diamEdges.add(edgeKey(centers[0], centers[1]));
        }
      }
      return { diamEdges, diamSet, endpoints };
    }

    if (step.allPaths && step.allPaths.length > 0) {
      const pathsToShow =
        state.selectedPathIdx === 'all'
          ? step.allPaths
          : [step.allPaths[state.selectedPathIdx] || step.allPaths[0]];

      for (const p of pathsToShow) {
        endpoints.add(p[0]);
        endpoints.add(p[p.length - 1]);
        for (let i = 0; i < p.length; i++) {
          diamSet.add(p[i]);
          if (i < p.length - 1) {
            diamEdges.add(edgeKey(p[i], p[i + 1]));
          }
        }
      }
      return { diamEdges, diamSet, endpoints };
    }

    if (step.u !== null) endpoints.add(step.u);
    if (step.v !== null) endpoints.add(step.v);
    for (const e of step.diameterEdges) diamEdges.add(e);
    for (const id of step.diameterPath) diamSet.add(id);
    return { diamEdges, diamSet, endpoints };
  }

  function renderPathList(current) {
    elPathList.innerHTML = '';
    const paths = current.allPaths || [];
    const totalCount = current.totalPathCount ?? paths.length;

    elPathsHeading.textContent = `Diameter paths (${totalCount})`;
    if (totalCount > 1) {
      btnShowAllPaths.classList.remove('hidden');
      btnShowAllPaths.classList.toggle('active', state.selectedPathIdx === 'all');
    } else {
      btnShowAllPaths.classList.add('hidden');
    }

    paths.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'path-item';
      if (state.selectedPathIdx === idx || (totalCount === 1 && idx === 0)) {
        btn.classList.add('active');
      }
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', btn.classList.contains('active') ? 'true' : 'false');

      const meta = document.createElement('div');
      meta.className = 'path-item-meta';
      meta.innerHTML = `<span>#${idx + 1}</span><span>${p[0]} — ${p[p.length - 1]}</span>`;

      const seq = document.createElement('div');
      seq.className = 'path-item-seq';
      const mid1 = Math.floor((p.length - 1) / 2);
      const mid2 = Math.ceil((p.length - 1) / 2);
      p.forEach((nodeId, nodeIdx) => {
        if (nodeIdx > 0) {
          seq.appendChild(document.createTextNode(' → '));
        }
        if (nodeIdx === mid1 || nodeIdx === mid2) {
          const span = document.createElement('span');
          span.className = 'path-center-node';
          span.title = 'Center node';
          span.textContent = String(nodeId);
          seq.appendChild(span);
        } else {
          seq.appendChild(document.createTextNode(String(nodeId)));
        }
      });

      btn.appendChild(meta);
      btn.appendChild(seq);
      btn.addEventListener('click', () => {
        state.selectedPathIdx = idx;
        updateUI();
        if (state.mode === '3d') {
          sim3d.updateDiameterHighlight(getFinalDiamInfo());
        }
      });
      elPathList.appendChild(btn);
    });

    if (totalCount > paths.length) {
      const note = document.createElement('div');
      note.className = 'path-cap-note';
      note.textContent = `Showing first ${paths.length} of ${totalCount} paths.`;
      elPathList.appendChild(note);
    }
  }

  function updateUI() {
    const total = Math.max(0, state.steps.length - 1);
    elStepCounter.textContent = `${state.stepIdx} / ${total}`;
    statCounts.textContent = `${state.n} / ${state.edges.length}`;

    const current = state.steps[state.stepIdx];
    const isOnion = current && current.algo === 'onion';
    if (isOnion) {
      statRootLabel.textContent = 'Core left';
      statRoot.textContent = `${current.remaining}`;
    } else {
      statRootLabel.textContent = 'Start node';
      statRoot.textContent = `${state.startRoot}`;
    }

    btnStepBack.disabled = state.stepIdx <= 0;
    btnStepFwd.disabled = state.stepIdx >= total;

    if (!current) {
      elTraceDesc.textContent = 'Ready to run.';
      statDiameter.textContent = '—';
      statTotalPaths.textContent = '—';
      statEndpoints.textContent = '—';
      elPathReadout.classList.add('hidden');
      return;
    }

    if (state.mode !== '3d' || state.viz3dMode === 'onion') {
      elTraceDesc.textContent = current.desc;
    }
    if (state.viz3dMode === 'onion') {
      sim3d.setOnionStep(current);
    }

    if (current.diameter !== null) {
      statDiameter.textContent = `${current.diameter}`;
      if (current.allPaths && current.allPaths.length > 0) {
        const count = current.totalPathCount ?? current.allPaths.length;
        statTotalPaths.textContent = `${count}`;
        if (state.selectedPathIdx !== 'all' && current.allPaths[state.selectedPathIdx]) {
          const p = current.allPaths[state.selectedPathIdx];
          statEndpoints.textContent = `${p[0]} — ${p[p.length - 1]}`;
        } else if (count === 1) {
          const p = current.allPaths[0];
          statEndpoints.textContent = `${p[0]} — ${p[p.length - 1]}`;
        } else {
          statEndpoints.textContent = `${current.allEndpoints ? current.allEndpoints.size : count} nodes`;
        }
        elPathReadout.classList.remove('hidden');
        renderPathList(current);
      } else {
        statTotalPaths.textContent = '—';
        statEndpoints.textContent = `${current.u} — ${current.v}`;
        elPathReadout.classList.add('hidden');
      }
    } else {
      statDiameter.textContent = '—';
      statTotalPaths.textContent = '—';
      statEndpoints.textContent = current.u !== null ? `${current.u} — ${current.v ?? '?'}` : '—';
      elPathReadout.classList.add('hidden');
    }
  }

  // --- Canvas Rendering ---
  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvasWrap.clientWidth;
    const h = canvasWrap.clientHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sim3d.resize();
  }

  function render(now) {
    if (state.mode === '3d') {
      sim3d.render(now);
      requestAnimationFrame(render);
      return;
    }

    stepPhysics(0.8);

    const w = canvasWrap.clientWidth;
    const h = canvasWrap.clientHeight;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(state.camera.x, state.camera.y);
    ctx.scale(state.camera.scale, state.camera.scale);

    const step = state.steps[state.stepIdx] || null;
    const isOnion = step && step.algo === 'onion';
    const { diamEdges, diamSet, endpoints } = getHighlightedDiameter(step);
    const activeEdges = step ? step.activeEdges : new Set();

    // Draw edges
    for (const [u, v] of state.edges) {
      const a = state.nodes[u];
      const b = state.nodes[v];
      const key = edgeKey(u, v);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.setLineDash([]);

      if (diamEdges.has(key)) {
        ctx.strokeStyle = '#34c78a';
        ctx.lineWidth = 3.2;
      } else if (isOnion) {
        const uPeeled = step.peeled.has(u);
        const vPeeled = step.peeled.has(v);
        if (uPeeled || vPeeled) {
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = 'rgba(130, 145, 178, 0.16)';
          ctx.lineWidth = 1.2;
        } else if (activeEdges.has(key)) {
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = 'rgba(229, 169, 60, 0.78)';
          ctx.lineWidth = 2.2;
        } else {
          ctx.strokeStyle = 'rgba(237, 237, 237, 0.28)';
          ctx.lineWidth = 1.8;
        }
      } else if (activeEdges.has(key)) {
        ctx.strokeStyle = step && step.pass === 1 ? 'rgba(91, 141, 239, 0.55)' : 'rgba(229, 169, 60, 0.5)';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(237, 237, 237, 0.14)';
        ctx.lineWidth = 1.5;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw nodes
    const nodeRadius = state.n > 40 ? 13 : 16;
    for (const node of state.nodes) {
      const id = node.id;
      const isEndpoint = endpoints.has(id);
      const isDiam = diamSet.has(id);
      const isActive = step && step.activeNode === id;
      const isFrontier = step && step.frontier.has(id);
      const isVisited = step && step.visited.has(id);
      const isPeeled = isOnion && step.peeled.has(id);
      const isCenter = step && step.centerNodes && step.centerNodes.has(id);

      let fill = '#232325';
      let stroke = 'rgba(237, 237, 237, 0.22)';
      let strokeWidth = 1.5;
      let textColor = '#ededed';

      if (isOnion) {
        if (isCenter || (isDiam && !isPeeled)) {
          fill = '#34c78a';
          stroke = '#34c78a';
          textColor = '#0f0f10';
        } else if (isFrontier) {
          fill = '#e5a93c';
          stroke = '#e5a93c';
          textColor = '#0f0f10';
        } else if (isPeeled) {
          fill = isDiam ? '#1a2f26' : '#181a21';
          stroke = isDiam ? 'rgba(52, 199, 138, 0.55)' : 'rgba(110, 130, 170, 0.36)';
          textColor = isDiam ? '#6adbb0' : '#7b8090';
        } else {
          fill = '#2a2b33';
          stroke = 'rgba(237, 237, 237, 0.42)';
        }
        if (isEndpoint && !isCenter) {
          stroke = '#34c78a';
          strokeWidth = 2.4;
        }
      } else {
        if (isDiam) {
          fill = '#34c78a';
          stroke = '#34c78a';
          textColor = '#0f0f10';
        } else if (isActive || isFrontier) {
          fill = '#e5a93c';
          stroke = '#e5a93c';
          textColor = '#0f0f10';
        } else if (isVisited) {
          fill = step.pass === 1 ? '#223354' : '#2a261e';
          stroke = step.pass === 1 ? '#5b8def' : '#a1a1a6';
        }

        if (isEndpoint && !isDiam) {
          stroke = '#34c78a';
          strokeWidth = 2.5;
        }
      }

      // Root marker ring (traversal algorithms only)
      if (!isOnion && id === state.startRoot) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, nodeRadius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(237, 237, 237, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Peel target halo ring
      if (isOnion && isFrontier) {
        ctx.beginPath();
        ctx.setLineDash([4, 3]);
        ctx.arc(node.x, node.y, nodeRadius + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(229, 169, 60, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Center node ring
      if (isCenter) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, nodeRadius + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ededed';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(node.x, node.y, nodeRadius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = strokeWidth;
      if (isPeeled) ctx.setLineDash([3, 3]);
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.setLineDash([]);

      // Node ID
      ctx.fillStyle = textColor;
      ctx.font = `500 ${state.n > 40 ? 11 : 12}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(id), node.x, node.y + 0.5);

      // Distance / Height / Degree / Layer badge
      let badgeLabel = null;
      let badgeColor = '#a1a1a6';
      if (isOnion) {
        if (isPeeled && step.peelLayer[id] !== null) {
          badgeLabel = `L${step.peelLayer[id]}`;
          badgeColor = '#7d8db0';
        } else if (step.degrees && step.degrees[id] !== null) {
          badgeLabel = `d:${step.degrees[id]}`;
          badgeColor = isCenter ? '#34c78a' : isFrontier ? '#e5a93c' : '#c6c6cc';
        }
      } else if (step && step.dist[id] !== null) {
        badgeLabel = `${step.dist[id]}`;
        badgeColor = isDiam ? '#34c78a' : '#a1a1a6';
      }

      if (badgeLabel !== null) {
        ctx.font = '500 10px "JetBrains Mono", monospace';
        const bx = node.x + nodeRadius - 1;
        const by = node.y - nodeRadius + 1;
        const bw = ctx.measureText(badgeLabel).width + 8;
        ctx.fillStyle = '#0f0f10';
        ctx.strokeStyle = 'rgba(237, 237, 237, 0.18)';
        ctx.lineWidth = 1;
        roundRect(ctx, bx - bw / 2, by - 7, bw, 14, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = badgeColor;
        ctx.fillText(badgeLabel, bx, by + 0.5);
      }

      // Component sizes if this node is removed
      const cSizes = state.compSizes[id];
      if (cSizes && cSizes.length > 0) {
        const sideText = `[${cSizes.join(',')}]`;
        ctx.save();
        ctx.font = '400 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#141415';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        const sy = badgeLabel !== null ? node.y + 6 : node.y;
        ctx.strokeText(sideText, node.x + nodeRadius + 6, sy);
        ctx.fillStyle = isCenter ? '#34c78a' : '#85858b';
        ctx.fillText(sideText, node.x + nodeRadius + 6, sy);
        ctx.restore();
      }
    }

    ctx.restore();
    requestAnimationFrame(render);
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // --- Pointer Interaction ---
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - state.camera.x) / state.camera.scale,
      y: (clientY - rect.top - state.camera.y) / state.camera.scale
    };
  }

  function findNodeAt(wx, wy) {
    const r = (state.n > 40 ? 13 : 16) + 5;
    for (let i = state.nodes.length - 1; i >= 0; i--) {
      const node = state.nodes[i];
      const dx = node.x - wx;
      const dy = node.y - wy;
      if (dx * dx + dy * dy <= r * r) return node;
    }
    return null;
  }

  canvas3d.addEventListener('pointerdown', (e) => {
    canvas3d.setPointerCapture(e.pointerId);
    sim3d.onPointerDown(e);
  });

  canvas3d.addEventListener('pointermove', (e) => {
    sim3d.onPointerMove(e);
  });

  canvas3d.addEventListener('pointerup', (e) => {
    sim3d.onPointerUp(e);
  });

  canvas3d.addEventListener('pointercancel', (e) => {
    sim3d.onPointerUp(e);
  });

  canvas3d.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      sim3d.onWheel(e);
    },
    { passive: false }
  );

  canvas3d.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (state.mode === '3d') {
      sim3d.onPointerDown(e);
      return;
    }
    state.pointerDownPos = { x: e.clientX, y: e.clientY };
    state.movedDuringDrag = false;

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(world.x, world.y);
    if (hit) {
      state.dragNode = hit;
      hit.vx = 0;
      hit.vy = 0;
    } else {
      state.panning = true;
      state.panStart = { x: e.clientX - state.camera.x, y: e.clientY - state.camera.y };
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.mode === '3d') {
      sim3d.onPointerMove(e);
      return;
    }
    const dx = e.clientX - state.pointerDownPos.x;
    const dy = e.clientY - state.pointerDownPos.y;
    if (dx * dx + dy * dy > 16) state.movedDuringDrag = true;

    if (state.dragNode) {
      const world = screenToWorld(e.clientX, e.clientY);
      state.dragNode.x = world.x;
      state.dragNode.y = world.y;
      state.dragNode.vx = 0;
      state.dragNode.vy = 0;
    } else if (state.panning) {
      state.camera.x = e.clientX - state.panStart.x;
      state.camera.y = e.clientY - state.panStart.y;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (state.mode === '3d') {
      sim3d.onPointerUp(e);
      return;
    }
    if (state.dragNode && !state.movedDuringDrag) {
      if (elSolveMethod.value !== 'onion-peeling') {
        state.startRoot = state.dragNode.id;
        rebuildSteps();
      }
    }
    state.dragNode = null;
    state.panning = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (state.mode === '3d') {
        sim3d.onWheel(e);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextScale = Math.min(2.6, Math.max(0.35, state.camera.scale * factor));
      const ratio = nextScale / state.camera.scale;

      state.camera.x = mx - (mx - state.camera.x) * ratio;
      state.camera.y = my - (my - state.camera.y) * ratio;
      state.camera.scale = nextScale;
    },
    { passive: false }
  );

  // --- Event Bindings ---
  elNodeCount.addEventListener('input', () => {
    elNodeCountVal.textContent = elNodeCount.value;
  });

  elNodeCount.addEventListener('change', generateTree);
  elGenMethod.addEventListener('change', generateTree);
  btnGenerate.addEventListener('click', generateTree);

  btnRandomSeed.addEventListener('click', () => {
    elSeedInput.value = String(Math.floor(1000 + Math.random() * 9000));
    generateTree();
  });

  elSeedInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') generateTree();
  });

  elSolveMethod.addEventListener('change', rebuildSteps);

  elSpeedSelect.addEventListener('input', () => {
    const s = speedMap[elSpeedSelect.value] || speedMap[2];
    elSpeedLabel.textContent = s.label;
  });

  btnPlay.addEventListener('click', togglePlay);

  btnStepFwd.addEventListener('click', () => {
    stopPlayback();
    if (state.stepIdx < state.steps.length - 1) {
      state.stepIdx++;
      updateUI();
    }
  });

  btnStepBack.addEventListener('click', () => {
    stopPlayback();
    if (state.stepIdx > 0) {
      state.stepIdx--;
      updateUI();
    }
  });

  btnReset.addEventListener('click', () => {
    stopPlayback();
    state.stepIdx = 0;
    updateUI();
  });

  btnInstant.addEventListener('click', () => {
    stopPlayback();
    state.stepIdx = Math.max(0, state.steps.length - 1);
    updateUI();
  });

  btnFit.addEventListener('click', () => {
    if (state.mode === '3d') {
      sim3d.resetCamera();
    } else {
      fitCamera();
    }
  });

  btnShowAllPaths.addEventListener('click', () => {
    state.selectedPathIdx = 'all';
    updateUI();
    if (state.mode === '3d') {
      sim3d.updateDiameterHighlight(getFinalDiamInfo());
    }
  });

  mode2dBtn.addEventListener('click', () => setMode('2d'));
  mode3dBtn.addEventListener('click', () => setMode('3d'));
  mode3dLiftBtn.addEventListener('click', () => set3DSubMode('lift'));
  mode3dOnionBtn.addEventListener('click', () => set3DSubMode('onion'));

  btn3dHeap.addEventListener('click', () => sim3d.dropToHeap());
  btn3dLift1.addEventListener('click', () => sim3d.liftByKnot(state.startRoot, 'lift1'));
  btn3dLift2.addEventListener('click', () => sim3d.grabLowestKnot());
  btn3dCenter.addEventListener('click', () => {
    const centerSet = getFinalDiamInfo().centerNodes;
    if (centerSet.size > 0) {
      const centerId = centerSet.values().next().value;
      sim3d.liftByKnot(centerId, 'lift1');
    }
  });
  toggle3dSpine.addEventListener('change', () => {
    sim3d.highlightSpine = toggle3dSpine.checked;
  });

  elSpread3d.addEventListener('input', () => {
    const val = parseFloat(elSpread3d.value);
    sim3d.spread = val;
    elSpread3dVal.textContent = `${val.toFixed(1)}x`;
  });

  btn3dZoomIn.addEventListener('click', () => sim3d.zoomBy(1.22));
  btn3dZoomOut.addEventListener('click', () => sim3d.zoomBy(0.82));
  btn3dPanUp.addEventListener('click', () => sim3d.panBy(0, 60));
  btn3dPanDown.addEventListener('click', () => sim3d.panBy(0, -60));

  canvas.addEventListener('contextmenu', (e) => {
    if (state.mode === '3d') e.preventDefault();
  });

  window.addEventListener('resize', resizeCanvas);

  // --- Boot ---
  resizeCanvas();
  generateTree();
  setMode('3d');
  requestAnimationFrame(render);
})();
