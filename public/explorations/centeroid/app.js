(() => {
  'use strict';

  const COMP_COLORS = [
    '#5b8def',
    '#e5a93c',
    '#a78bfa',
    '#f472b6',
    '#38bdf8',
    '#fb923c',
    '#94a3b8'
  ];

  const LEVEL_COLORS = [
    '#34c78a',
    '#5b8def',
    '#e5a93c',
    '#a78bfa',
    '#f472b6',
    '#38bdf8',
    '#fb923c'
  ];

  const SPEEDS = [1100, 620, 320, 140];

  const state = {
    nodes: [],       // { id, x, y, vx, vy }
    adj: new Map(),  // id -> number[]
    nextId: 0,
    edges: [],       // [u, v]
    seed: 4207,
    method: 'prufer',
    nodeCount: 18,
    toolMode: 'inspect', // 'inspect' | 'add' | 'del'
    solveMethod: 'greedy-walk', // 'greedy-walk' | 'subtree-dp' | 'decomp'
    viewMode: 'original', // 'original' | 'decomp'
    showCenter: false,
    sizeByMaxComp: true,

    inspectedNode: 0,
    startNode: 0,

    // Computed analysis
    analysis: {
      centroids: [],
      centers: [],
      maxComp: new Map(),
      compSizes: new Map(),
      split: null, // { node, components: [{ root, size, nodes: Set, color }], maxSize }
      decomp: null // { root, parent: Map, children: Map, level: Map, maxLevel }
    },

    // Solver animation
    steps: [],
    stepIndex: 0,
    playing: false,
    timerId: null,
    speedIdx: 1,

    // Camera & interaction
    cam: { x: 0, y: 0, scale: 1 },
    hoverNode: null,
    dragNode: null,
    panStart: null,
    pointerMoved: false
  };

  // DOM refs
  const els = {
    genMethod: document.getElementById('gen-method'),
    nodeCount: document.getElementById('node-count'),
    nodeCountVal: document.getElementById('node-count-val'),
    seedInput: document.getElementById('seed-input'),
    btnRandomSeed: document.getElementById('btn-random-seed'),
    btnGenerate: document.getElementById('btn-generate'),

    toolInspect: document.getElementById('tool-inspect'),
    toolAdd: document.getElementById('tool-add'),
    toolDel: document.getElementById('tool-del'),
    toolHint: document.getElementById('tool-hint'),

    solveMethod: document.getElementById('solve-method'),
    toggleCenter: document.getElementById('toggle-center'),
    toggleHeatmap: document.getElementById('toggle-heatmap'),

    speedSelect: document.getElementById('speed-select'),
    speedLabel: document.getElementById('speed-label'),
    btnStepBack: document.getElementById('btn-step-back'),
    btnPlay: document.getElementById('btn-play'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    playLabel: document.getElementById('play-label'),
    btnStepFwd: document.getElementById('btn-step-fwd'),
    btnReset: document.getElementById('btn-reset'),

    stepCounter: document.getElementById('step-counter'),
    traceDesc: document.getElementById('trace-desc'),

    statCentroids: document.getElementById('stat-centroids'),
    statThreshold: document.getElementById('stat-threshold'),
    statInspectedMax: document.getElementById('stat-inspected-max'),
    statCounts: document.getElementById('stat-counts'),
    statExtraLabel: document.getElementById('stat-extra-label'),
    statExtraVal: document.getElementById('stat-extra-val'),

    viewOriginal: document.getElementById('view-original'),
    viewDecomp: document.getElementById('view-decomp'),
    view3d: document.getElementById('view-3d'),
    btnFit: document.getElementById('btn-fit'),
    btnInstant: document.getElementById('btn-instant'),

    toolModeGroup: document.getElementById('tool-mode-group'),
    algo2dGroup: document.getElementById('algo-2d-group'),
    playbackPanel: document.getElementById('playback-panel'),
    panel3d: document.getElementById('panel-3d'),
    btn3dHeap: document.getElementById('btn-3d-heap'),
    btn3dCentroid: document.getElementById('btn-3d-centroid'),
    btn3dInspected: document.getElementById('btn-3d-inspected'),
    label3dCentroid: document.getElementById('label-3d-centroid'),
    label3dInspected: document.getElementById('label-3d-inspected'),
    spread3d: document.getElementById('spread-3d'),
    spread3dVal: document.getElementById('spread-3d-val'),
    toggle3dCentroid: document.getElementById('toggle-3d-centroid'),
    cam3dControls: document.getElementById('cam-3d-controls'),
    btn3dZoomIn: document.getElementById('btn-3d-zoom-in'),
    btn3dZoomOut: document.getElementById('btn-3d-zoom-out'),
    btn3dPanUp: document.getElementById('btn-3d-pan-up'),
    btn3dPanDown: document.getElementById('btn-3d-pan-down'),

    canvasWrap: document.getElementById('canvas-wrap'),
    canvas: document.getElementById('tree-canvas'),
    canvas3d: document.getElementById('tree-canvas-3d'),
    canvasHint: document.getElementById('canvas-hint'),

    splitTitle: document.getElementById('split-title'),
    splitBadge: document.getElementById('split-badge'),
    splitMeta: document.getElementById('split-meta'),
    splitBars: document.getElementById('split-bars')
  };

  const ctx = els.canvas.getContext('2d');

  // --- 3D String Lift Integration ---
  let idxToId = [];
  let idToIdx = new Map();
  let raf3dId = null;

  const sim3d = window.String3DSimulation
    ? new window.String3DSimulation(els.canvas3d, els.canvasWrap, {
        onStateChange: on3DStateChange
      })
    : null;

  function computeTreeDiameter(n, adj3d) {
    if (n <= 1) return 0;
    const bfsFar = (start) => {
      const dist = new Array(n).fill(-1);
      dist[start] = 0;
      const q = [start];
      let far = start;
      for (let qi = 0; qi < q.length; qi++) {
        const u = q[qi];
        if (dist[u] > dist[far]) far = u;
        for (const v of adj3d[u]) {
          if (dist[v] === -1) {
            dist[v] = dist[u] + 1;
            q.push(v);
          }
        }
      }
      return { far, dist: dist[far] };
    };
    const p1 = bfsFar(0);
    const p2 = bfsFar(p1.far);
    return p2.dist;
  }

  function sync3DTree() {
    if (!sim3d) return;
    const n = state.nodes.length;
    idxToId = state.nodes.map((node) => node.id);
    idToIdx = new Map(idxToId.map((id, idx) => [id, idx]));

    const adj3d = state.nodes.map((node) =>
      (state.adj.get(node.id) || [])
        .map((v) => idToIdx.get(v))
        .filter((idx) => idx !== undefined)
    );
    const edges3d = state.edges
      .map(([u, v]) => [idToIdx.get(u), idToIdx.get(v)])
      .filter(([u, v]) => u !== undefined && v !== undefined);

    const centroidSet = new Set(
      state.analysis.centroids
        .map((id) => idToIdx.get(id))
        .filter((idx) => idx !== undefined)
    );

    const diameter = computeTreeDiameter(n, adj3d);
    sim3d.setTree(
      n,
      edges3d,
      adj3d,
      {
        diameter,
        diamEdges: new Set(),
        diamSet: centroidSet,
        centerNodes: centroidSet,
        endpoints: new Set(),
        diamPaths: [],
        nodeIds: idxToId
      },
      'lift'
    );
    update3DLabels();
  }

  function update3DLabels() {
    const primaryCentroid = state.analysis.centroids[0];
    els.label3dCentroid.textContent =
      primaryCentroid !== undefined
        ? `Pick up by centroid (${primaryCentroid})`
        : 'Pick up by centroid';
    els.label3dInspected.textContent = `Pick up by node ${state.inspectedNode}`;
  }

  function on3DStateChange(info) {
    const stage = info ? info.liftStage : sim3d ? sim3d.liftStage : 'heap';
    const pinchedIdx = info ? info.pinchedId : sim3d ? sim3d.pinchedId : null;
    const centroidIdxSet = new Set(
      state.analysis.centroids
        .map((id) => idToIdx.get(id))
        .filter((idx) => idx !== undefined)
    );

    const isLifted = stage !== 'heap' && pinchedIdx !== null && pinchedIdx !== undefined;
    const isCentroidLift = isLifted && centroidIdxSet.has(pinchedIdx);

    els.btn3dHeap.classList.toggle('is-current', !isLifted);
    els.btn3dCentroid.classList.toggle('is-current', isCentroidLift);
    els.btn3dInspected.classList.toggle('is-current', isLifted && !isCentroidLift);

    if (isLifted) {
      const nodeId = idxToId[pinchedIdx];
      if (nodeId !== undefined) {
        state.inspectedNode = nodeId;
        state.analysis.split = computeComponentSplit(nodeId);
        updateStatsUI();
        updateSplitUI();

        if (state.viewMode === '3d') {
          const n = state.nodes.length;
          const limit = Math.floor(n / 2);
          const mc = state.analysis.maxComp.get(nodeId) ?? 0;
          const sizes = state.analysis.compSizes.get(nodeId) || [];
          const status = mc <= limit ? 'Centroid (balanced)' : 'Unbalanced';
          els.traceDesc.textContent = `Lifted by node ${nodeId} — ${status}: hanging components [${sizes.join(', ')}], max = ${mc} (limit ⌊n/2⌋ = ${limit}).`;
        }
      }
    } else if (state.viewMode === '3d') {
      els.traceDesc.textContent =
        'Tree resting on table. Click any knot or press "Pick up by centroid" to lift the tree and compare hanging branch sizes.';
    }
    update3DLabels();
  }

  function render3DLoop(now) {
    if (state.viewMode !== '3d' || !sim3d) {
      raf3dId = null;
      return;
    }
    sim3d.render(now);
    raf3dId = requestAnimationFrame(render3DLoop);
  }

  function start3DLoop() {
    if (raf3dId === null && sim3d) {
      raf3dId = requestAnimationFrame(render3DLoop);
    }
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // --- Tree Generation ---
  function buildGraphFromEdges(n, edgeList) {
    state.nodes = [];
    state.adj = new Map();
    state.edges = [];
    for (let i = 0; i < n; i++) {
      state.nodes.push({ id: i, x: 0, y: 0, vx: 0, vy: 0 });
      state.adj.set(i, []);
    }
    state.nextId = n;
    for (const [u, v] of edgeList) {
      if (u === v) continue;
      state.adj.get(u).push(v);
      state.adj.get(v).push(u);
      state.edges.push([u, v]);
    }
  }

  function generateTree(method, n, seedVal) {
    const rng = mulberry32(hashSeed(seedVal));
    const edges = [];

    if (method === 'prufer') {
      if (n <= 2) {
        if (n === 2) edges.push([0, 1]);
      } else {
        const prufer = Array.from({ length: n - 2 }, () => Math.floor(rng() * n));
        const deg = new Array(n).fill(1);
        for (const p of prufer) deg[p]++;
        for (const p of prufer) {
          for (let i = 0; i < n; i++) {
            if (deg[i] === 1) {
              edges.push([i, p]);
              deg[i]--;
              deg[p]--;
              break;
            }
          }
        }
        const rem = [];
        for (let i = 0; i < n; i++) if (deg[i] === 1) rem.push(i);
        edges.push([rem[0], rem[1]]);
      }
    } else if (method === 'attachment') {
      for (let i = 1; i < n; i++) {
        const p = Math.floor(rng() * i);
        edges.push([p, i]);
      }
    } else if (method === 'lopsided') {
      // Heavy bush on node 0 + long tail
      const tailLen = Math.max(2, Math.floor(n * 0.45));
      const bushCount = n - tailLen;
      for (let i = 1; i < tailLen; i++) {
        edges.push([i - 1, i]);
      }
      for (let i = tailLen; i < n; i++) {
        const anchor = rng() < 0.7 ? 0 : Math.max(0, tailLen + Math.floor(rng() * (i - tailLen)));
        edges.push([anchor, i]);
      }
      if (bushCount <= 0 && n > 1) {
        edges.push([0, 1]);
      }
    } else if (method === 'double-centroid') {
      // Make sure n is even if >= 4
      const evenN = n % 2 === 0 ? n : n + 1;
      const half = evenN / 2;
      for (let i = 1; i < half; i++) {
        edges.push([Math.floor(rng() * i), i]);
      }
      for (let i = half + 1; i < evenN; i++) {
        edges.push([half + Math.floor(rng() * (i - half)), i]);
      }
      edges.push([0, half]);
      n = evenN;
    } else if (method === 'caterpillar') {
      const spine = Math.max(2, Math.floor(n * 0.5));
      for (let i = 1; i < spine; i++) {
        edges.push([i - 1, i]);
      }
      for (let i = spine; i < n; i++) {
        edges.push([Math.floor(rng() * spine), i]);
      }
    }

    buildGraphFromEdges(n, edges);
    layoutTreeForce(rng);
    state.inspectedNode = 0;
    state.startNode = 0;
  }

  function layoutTreeForce(rng = mulberry32(1337)) {
    const nodes = state.nodes;
    const n = nodes.length;
    if (n === 0) return;

    // Initial radial BFS placement for clean untangled start
    const visited = new Set([0]);
    const queue = [{ id: 0, depth: 0, angleMin: 0, angleMax: Math.PI * 2 }];
    nodes[0].x = 0;
    nodes[0].y = 0;

    while (queue.length > 0) {
      const { id, depth, angleMin, angleMax } = queue.shift();
      const neighbors = (state.adj.get(id) || []).filter((nb) => !visited.has(nb));
      if (neighbors.length === 0) continue;
      const span = angleMax - angleMin;
      neighbors.forEach((nb, idx) => {
        visited.add(nb);
        const a0 = angleMin + (span * idx) / neighbors.length;
        const a1 = angleMin + (span * (idx + 1)) / neighbors.length;
        const mid = (a0 + a1) / 2;
        const r = (depth + 1) * 78;
        const node = getNode(nb);
        node.x = Math.cos(mid) * r + (rng() - 0.5) * 8;
        node.y = Math.sin(mid) * r + (rng() - 0.5) * 8;
        queue.push({ id: nb, depth: depth + 1, angleMin: a0, angleMax: a1 });
      });
    }

    // Light spring-repulsion relaxation
    const kRepel = 4600;
    const idealLen = 78;
    for (let iter = 0; iter < 140; iter++) {
      for (const u of nodes) {
        u.vx = 0;
        u.vy = 0;
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            dx = (rng() - 0.5) * 2;
            dy = (rng() - 0.5) * 2;
            d2 = dx * dx + dy * dy + 0.1;
          }
          const d = Math.sqrt(d2);
          const f = kRepel / d2;
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }
      for (const [uId, vId] of state.edges) {
        const a = getNode(uId);
        const b = getNode(vId);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - idealLen) * 0.08;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
      const damp = 0.85 * (1 - iter / 180);
      for (const u of nodes) {
        u.x += Math.max(-18, Math.min(18, u.vx * damp));
        u.y += Math.max(-18, Math.min(18, u.vy * damp));
      }
    }
  }

  function getNode(id) {
    return state.nodes.find((n) => n.id === id);
  }

  // --- Tree Analysis ---
  function computeSubtreeSizes(rootId, allowedSet = null) {
    const sz = new Map();
    const parent = new Map();
    const order = [];
    const stack = [[rootId, -1, false]];

    while (stack.length > 0) {
      const [u, p, processed] = stack.pop();
      if (processed) {
        let s = 1;
        for (const v of state.adj.get(u) || []) {
          if (v !== p && (!allowedSet || allowedSet.has(v))) {
            s += sz.get(v) || 0;
          }
        }
        sz.set(u, s);
        order.push(u);
      } else {
        parent.set(u, p);
        stack.push([u, p, true]);
        for (const v of state.adj.get(u) || []) {
          if (v !== p && (!allowedSet || allowedSet.has(v))) {
            stack.push([v, u, false]);
          }
        }
      }
    }
    return { sz, parent, order };
  }

  function computeCenters() {
    if (state.nodes.length === 0) return [];
    const bfs = (start) => {
      const dist = new Map();
      const prev = new Map();
      const q = [start];
      dist.set(start, 0);
      prev.set(start, -1);
      let far = start;
      while (q.length > 0) {
        const u = q.shift();
        if (dist.get(u) > dist.get(far)) far = u;
        for (const v of state.adj.get(u) || []) {
          if (!dist.has(v)) {
            dist.set(v, dist.get(u) + 1);
            prev.set(v, u);
            q.push(v);
          }
        }
      }
      return { far, dist, prev };
    };
    const p1 = bfs(state.nodes[0].id);
    const p2 = bfs(p1.far);
    const path = [];
    let cur = p2.far;
    while (cur !== -1) {
      path.push(cur);
      cur = p2.prev.get(cur);
    }
    const mid = Math.floor(path.length / 2);
    if (path.length % 2 === 1) return [path[mid]];
    return [path[mid - 1], path[mid]];
  }

  function computeComponentSplit(nodeId) {
    const n = state.nodes.length;
    if (n === 0 || !state.adj.has(nodeId)) return null;
    const neighbors = state.adj.get(nodeId) || [];
    const components = [];
    neighbors.forEach((nb, idx) => {
      const compNodes = new Set();
      const q = [nb];
      compNodes.add(nb);
      while (q.length > 0) {
        const u = q.shift();
        for (const v of state.adj.get(u) || []) {
          if (v !== nodeId && !compNodes.has(v)) {
            compNodes.add(v);
            q.push(v);
          }
        }
      }
      components.push({
        root: nb,
        size: compNodes.size,
        nodes: compNodes,
        color: COMP_COLORS[idx % COMP_COLORS.length]
      });
    });
    components.sort((a, b) => b.size - a.size);
    const maxSize = components.length > 0 ? components[0].size : 0;
    return { node: nodeId, components, maxSize };
  }

  function computeCentroidDecomp() {
    if (state.nodes.length === 0) return null;
    const allIds = new Set(state.nodes.map((n) => n.id));
    const parent = new Map();
    const children = new Map();
    const level = new Map();
    let maxLevel = 0;

    function decompose(compSet, pCentroid, lvl) {
      if (compSet.size === 0) return null;
      const anyId = compSet.values().next().value;
      const { sz, parent: dfsParent } = computeSubtreeSizes(anyId, compSet);
      const total = compSet.size;
      const limit = Math.floor(total / 2);
      let centroid = anyId;
      let bestMax = total;

      for (const u of compSet) {
        let mc = total - sz.get(u);
        for (const v of state.adj.get(u) || []) {
          if (compSet.has(v) && dfsParent.get(v) === u) {
            mc = Math.max(mc, sz.get(v));
          }
        }
        if (mc < bestMax || (mc === bestMax && u < centroid)) {
          bestMax = mc;
          centroid = u;
        }
      }

      parent.set(centroid, pCentroid);
      level.set(centroid, lvl);
      maxLevel = Math.max(maxLevel, lvl);
      if (!children.has(centroid)) children.set(centroid, []);
      if (pCentroid !== null) {
        children.get(pCentroid).push(centroid);
      }

      for (const nb of state.adj.get(centroid) || []) {
        if (!compSet.has(nb)) continue;
        const sub = new Set();
        const q = [nb];
        sub.add(nb);
        while (q.length > 0) {
          const cur = q.shift();
          for (const nxt of state.adj.get(cur) || []) {
            if (nxt !== centroid && compSet.has(nxt) && !sub.has(nxt)) {
              sub.add(nxt);
              q.push(nxt);
            }
          }
        }
        decompose(sub, centroid, lvl + 1);
      }
      return centroid;
    }

    const root = decompose(allIds, null, 0);
    return { root, parent, children, level, maxLevel };
  }

  function analyzeTree() {
    const n = state.nodes.length;
    if (n === 0) return;

    if (!state.adj.has(state.inspectedNode)) {
      state.inspectedNode = state.nodes[0].id;
    }
    if (!state.adj.has(state.startNode)) {
      state.startNode = state.nodes[0].id;
    }

    const rootId = state.nodes[0].id;
    const { sz, parent } = computeSubtreeSizes(rootId);
    const maxComp = new Map();
    const compSizes = new Map();
    const limit = Math.floor(n / 2);
    const centroids = [];

    for (const node of state.nodes) {
      const u = node.id;
      const sizes = [];
      for (const v of state.adj.get(u) || []) {
        if (parent.get(v) === u) {
          sizes.push(sz.get(v));
        } else {
          sizes.push(n - sz.get(u));
        }
      }
      sizes.sort((a, b) => b - a);
      const mc = sizes.length > 0 ? sizes[0] : 0;
      compSizes.set(u, sizes);
      maxComp.set(u, mc);
      if (mc <= limit) centroids.push(u);
    }

    state.analysis.centroids = centroids;
    state.analysis.maxComp = maxComp;
    state.analysis.compSizes = compSizes;
    state.analysis.centers = computeCenters();
    state.analysis.split = computeComponentSplit(state.inspectedNode);
    state.analysis.decomp = computeCentroidDecomp();

    buildSolverSteps();
    updateStatsUI();
    updateSplitUI();
    sync3DTree();
  }

  // --- Step-by-Step Solvers ---
  function buildSolverSteps() {
    const n = state.nodes.length;
    const limit = Math.floor(n / 2);
    const steps = [];

    if (state.solveMethod === 'greedy-walk') {
      const start = state.startNode;
      const { sz, parent } = computeSubtreeSizes(start);
      const visited = [start];
      steps.push({
        type: 'walk',
        current: start,
        visited: [...visited],
        heavy: null,
        centroids: [],
        desc: `Root tree at node ${start}. Total nodes n = ${n}, threshold ⌊n/2⌋ = ${limit}.`
      });

      let cur = start;
      let prev = -1;
      while (true) {
        let heavyChild = null;
        let heavySize = 0;
        for (const v of state.adj.get(cur) || []) {
          if (v !== prev && sz.get(v) > limit) {
            heavyChild = v;
            heavySize = sz.get(v);
            break;
          }
        }
        if (heavyChild === null) {
          const found = [...state.analysis.centroids];
          const extra = found.length === 2
            ? ` Even n=${n} has an adjacent twin centroid (${found.join(' & ')}) with component size ${limit}.`
            : '';
          steps.push({
            type: 'walk-done',
            current: cur,
            visited: [...visited],
            heavy: null,
            centroids: found,
            desc: `No child of node ${cur} exceeds ${limit}. Node ${cur} is a centroid!${extra}`
          });
          break;
        }
        steps.push({
          type: 'walk-step',
          current: cur,
          visited: [...visited],
          heavy: heavyChild,
          centroids: [],
          desc: `Node ${cur} has heavy child ${heavyChild} (size ${heavySize} > ${limit}). Step to ${heavyChild}.`
        });
        prev = cur;
        cur = heavyChild;
        visited.push(cur);
      }
    } else if (state.solveMethod === 'subtree-dp') {
      const root = state.nodes[0].id;
      const { sz, parent, order } = computeSubtreeSizes(root);
      const processed = [];

      steps.push({
        type: 'dp-init',
        current: root,
        processed: [],
        centroids: [],
        desc: `Run bottom-up DFS from node ${root} to compute subtree size sz[u] and maxComp[u] for every node.`
      });

      for (const u of order) {
        processed.push(u);
        const mc = state.analysis.maxComp.get(u);
        const isCent = mc <= limit;
        steps.push({
          type: 'dp-node',
          current: u,
          processed: [...processed],
          centroids: isCent ? [u] : [],
          desc: `Node ${u}: sz = ${sz.get(u)}, parent side = ${n - sz.get(u)}, maxComp = ${mc}${isCent ? ` ≤ ${limit} (Centroid!)` : ` > ${limit}`}.`
        });
      }

      steps.push({
        type: 'dp-done',
        current: null,
        processed: [...processed],
        centroids: [...state.analysis.centroids],
        desc: `DP complete. Centroid(s) with maxComp ≤ ${limit}: ${state.analysis.centroids.join(', ')}.`
      });
    } else if (state.solveMethod === 'decomp') {
      const allIds = new Set(state.nodes.map((nd) => nd.id));
      const decompNodes = [];
      const queue = [{ comp: allIds, lvl: 0, p: null }];

      steps.push({
        type: 'decomp-init',
        activeComp: allIds,
        decompNodes: [],
        current: null,
        desc: `Centroid decomposition recursively finds the centroid of each component, removes it, and recurses on subtrees.`
      });

      while (queue.length > 0) {
        const { comp, lvl, p } = queue.shift();
        const anyId = comp.values().next().value;
        const { sz, parent: dfsParent } = computeSubtreeSizes(anyId, comp);
        const total = comp.size;
        let centroid = anyId;
        let bestMax = total;
        for (const u of comp) {
          let mc = total - sz.get(u);
          for (const v of state.adj.get(u) || []) {
            if (comp.has(v) && dfsParent.get(v) === u) mc = Math.max(mc, sz.get(v));
          }
          if (mc < bestMax || (mc === bestMax && u < centroid)) {
            bestMax = mc;
            centroid = u;
          }
        }
        decompNodes.push({ id: centroid, lvl, parent: p });
        steps.push({
          type: 'decomp-pick',
          activeComp: comp,
          decompNodes: [...decompNodes],
          current: centroid,
          desc: `Level ${lvl}: Component of size ${total} → centroid is node ${centroid} (max sub-component ${bestMax} ≤ ${Math.floor(total / 2)}).`
        });

        for (const nb of state.adj.get(centroid) || []) {
          if (!comp.has(nb)) continue;
          const sub = new Set();
          const q = [nb];
          sub.add(nb);
          while (q.length > 0) {
            const cur = q.shift();
            for (const nxt of state.adj.get(cur) || []) {
              if (nxt !== centroid && comp.has(nxt) && !sub.has(nxt)) {
                sub.add(nxt);
                q.push(nxt);
              }
            }
          }
          queue.push({ comp: sub, lvl: lvl + 1, p: centroid });
        }
      }

      steps.push({
        type: 'decomp-done',
        activeComp: null,
        decompNodes: [...decompNodes],
        current: null,
        desc: `Decomposition complete! Max depth = ${state.analysis.decomp.maxLevel} (guaranteed ≤ ⌊log₂(${n})⌋ = ${Math.floor(Math.log2(n))}).`
      });
    }

    state.steps = steps;
    state.stepIndex = 0;
    stopPlayback();
    updatePlaybackUI();
  }

  // --- Playback ---
  function stopPlayback() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.playing = false;
    els.iconPlay.classList.remove('hidden');
    els.iconPause.classList.add('hidden');
    els.playLabel.textContent = 'Run solver';
  }

  function togglePlayback() {
    if (state.playing) {
      stopPlayback();
      return;
    }
    if (state.stepIndex >= state.steps.length - 1) {
      state.stepIndex = 0;
    }
    state.playing = true;
    els.iconPlay.classList.add('hidden');
    els.iconPause.classList.remove('hidden');
    els.playLabel.textContent = 'Pause';

    state.timerId = setInterval(() => {
      if (state.stepIndex < state.steps.length - 1) {
        state.stepIndex++;
        updatePlaybackUI();
        draw();
      } else {
        stopPlayback();
      }
    }, SPEEDS[state.speedIdx]);
  }

  function updatePlaybackUI() {
    const total = Math.max(0, state.steps.length - 1);
    els.stepCounter.textContent = `${state.stepIndex} / ${total}`;
    const step = state.steps[state.stepIndex];
    if (step) {
      els.traceDesc.textContent = step.desc;
    }
    els.btnStepBack.disabled = state.stepIndex <= 0;
    els.btnStepFwd.disabled = state.stepIndex >= state.steps.length - 1;
  }

  // --- UI Updates ---
  function updateStatsUI() {
    const n = state.nodes.length;
    const limit = Math.floor(n / 2);
    els.statCentroids.textContent = state.analysis.centroids.join(', ');
    els.statThreshold.textContent = String(limit);
    els.statCounts.textContent = String(n);

    const mc = state.analysis.maxComp.get(state.inspectedNode);
    els.statInspectedMax.textContent = mc !== undefined ? String(mc) : '—';

    if (state.showCenter) {
      els.statExtraLabel.textContent = 'Graph center';
      els.statExtraVal.textContent = state.analysis.centers.join(', ');
    } else if (state.viewMode === 'decomp' && state.analysis.decomp) {
      els.statExtraLabel.textContent = 'Decomp depth';
      els.statExtraVal.textContent = String(state.analysis.decomp.maxLevel);
    } else {
      els.statExtraLabel.textContent = 'Start node';
      els.statExtraVal.textContent = String(state.startNode);
    }
  }

  function updateSplitUI() {
    const split = state.analysis.split;
    const n = state.nodes.length;
    const limit = Math.floor(n / 2);
    if (!split) return;

    const isCentroid = split.maxSize <= limit;
    els.splitTitle.textContent = `Component split if node ${split.node} is removed`;
    els.splitBadge.textContent = isCentroid ? 'Centroid' : 'Unbalanced';
    els.splitBadge.classList.toggle('is-heavy', !isCentroid);
    els.splitMeta.textContent = `max = ${split.maxSize} · limit ⌊n/2⌋ = ${limit}`;

    els.splitBars.innerHTML = '';
    if (split.components.length === 0) {
      const span = document.createElement('span');
      span.className = 'split-bar-empty';
      span.textContent = 'Single isolated node (no components).';
      els.splitBars.appendChild(span);
      return;
    }

    const totalOther = Math.max(1, n - 1);
    for (const comp of split.components) {
      const div = document.createElement('div');
      div.className = 'split-bar-item' + (comp.size > limit ? ' over-limit' : '');
      const pct = Math.max(8, (comp.size / totalOther) * 100);
      div.style.width = `${pct}%`;
      div.style.backgroundColor = `${comp.color}28`;
      div.style.borderColor = comp.size > limit ? '#e5a93c' : `${comp.color}66`;

      const label = document.createElement('span');
      label.textContent = `→${comp.root}`;
      label.style.color = comp.color;

      const val = document.createElement('span');
      val.textContent = `${comp.size}`;

      div.appendChild(label);
      div.appendChild(val);
      els.splitBars.appendChild(div);
    }
  }

  // --- Interactive Editing ---
  function addLeafTo(parentId) {
    const pNode = getNode(parentId);
    if (!pNode) return;
    const id = state.nextId++;
    const angle = Math.random() * Math.PI * 2;
    const dist = 68;
    state.nodes.push({
      id,
      x: pNode.x + Math.cos(angle) * dist,
      y: pNode.y + Math.sin(angle) * dist,
      vx: 0,
      vy: 0
    });
    state.adj.set(id, [parentId]);
    state.adj.get(parentId).push(id);
    state.edges.push([parentId, id]);
    state.inspectedNode = id;
    analyzeTree();
    draw();
  }

  function pruneNode(nodeId) {
    if (state.nodes.length <= 2) {
      els.traceDesc.textContent = 'Keep at least 2 nodes in the tree.';
      return;
    }
    const neighbors = state.adj.get(nodeId) || [];
    if (neighbors.length > 1) {
      els.traceDesc.textContent = `Node ${nodeId} is internal (degree ${neighbors.length}). Click a leaf (degree 1) to prune without disconnecting the tree.`;
      return;
    }
    const nb = neighbors[0];
    state.adj.set(nb, (state.adj.get(nb) || []).filter((x) => x !== nodeId));
    state.adj.delete(nodeId);
    state.edges = state.edges.filter(([u, v]) => u !== nodeId && v !== nodeId);
    state.nodes = state.nodes.filter((n) => n.id !== nodeId);
    if (state.inspectedNode === nodeId) state.inspectedNode = nb;
    if (state.startNode === nodeId) state.startNode = nb;
    analyzeTree();
    draw();
  }

  // --- Decomp Tree Positions ---
  function getDecompPositions() {
    const decomp = state.analysis.decomp;
    if (!decomp) return new Map();
    const pos = new Map();
    const levels = new Map();
    for (const [id, lvl] of decomp.level.entries()) {
      if (!levels.has(lvl)) levels.set(lvl, []);
      levels.get(lvl).push(id);
    }

    // Order nodes by DFS of decomp tree to avoid edge crossings
    let xCursor = 0;
    function assignX(u, lvl) {
      const kids = decomp.children.get(u) || [];
      if (kids.length === 0) {
        const x = xCursor * 74;
        xCursor++;
        pos.set(u, { x, y: lvl * 96 });
        return x;
      }
      const xs = kids.map((k) => assignX(k, lvl + 1));
      const midX = (xs[0] + xs[xs.length - 1]) / 2;
      pos.set(u, { x: midX, y: lvl * 96 });
      return midX;
    }
    assignX(decomp.root, 0);

    // Center around (0, 0)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pos.values()) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    for (const p of pos.values()) {
      p.x -= cx;
      p.y -= cy;
    }
    return pos;
  }

  function getActivePositions() {
    if (state.viewMode === 'decomp') {
      return getDecompPositions();
    }
    const map = new Map();
    for (const n of state.nodes) {
      map.set(n.id, { x: n.x, y: n.y });
    }
    return map;
  }

  // --- Camera & Rendering ---
  function resizeCanvas() {
    if (state.viewMode === '3d' && sim3d) {
      sim3d.resize();
      return;
    }
    const rect = els.canvasWrap.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    els.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    els.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    draw();
  }

  function fitView() {
    if (state.viewMode === '3d' && sim3d) {
      sim3d.fitView(false);
      return;
    }
    const pos = getActivePositions();
    if (pos.size === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pos.values()) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const w = els.canvas.clientWidth || 800;
    const h = els.canvas.clientHeight || 500;
    const pad = 72;
    const spanX = Math.max(60, maxX - minX);
    const spanY = Math.max(60, maxY - minY);
    const scale = Math.min(1.6, Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY));
    state.cam.scale = scale;
    state.cam.x = w / 2 - ((minX + maxX) / 2) * scale;
    state.cam.y = h / 2 - ((minY + maxY) / 2) * scale;
    draw();
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - state.cam.x) / state.cam.scale,
      y: (sy - state.cam.y) / state.cam.scale
    };
  }

  function findNodeAt(sx, sy) {
    const { x, y } = screenToWorld(sx, sy);
    const pos = getActivePositions();
    let best = null;
    let bestD = 22 / state.cam.scale;
    for (const [id, p] of pos.entries()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = els.canvas.width / dpr;
    const h = els.canvas.height / dpr;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.translate(state.cam.x, state.cam.y);
    ctx.scale(state.cam.scale, state.cam.scale);

    const pos = getActivePositions();
    const step = state.steps[state.stepIndex];
    const n = state.nodes.length;
    const split = state.analysis.split;

    // Build component color lookup for inspected node in original view
    const compColorOf = new Map();
    if (state.viewMode === 'original' && split) {
      for (const comp of split.components) {
        for (const id of comp.nodes) {
          compColorOf.set(id, comp.color);
        }
      }
    }

    // Draw edges
    if (state.viewMode === 'decomp' && state.analysis.decomp) {
      const decomp = state.analysis.decomp;
      for (const [u, p] of decomp.parent.entries()) {
        if (p === null) continue;
        const pu = pos.get(u);
        const pp = pos.get(p);
        if (!pu || !pp) continue;
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y);
        ctx.lineTo(pu.x, pu.y);
        ctx.strokeStyle = 'rgba(237, 237, 237, 0.22)';
        ctx.lineWidth = 1.75;
        ctx.stroke();
      }
    } else {
      for (const [u, v] of state.edges) {
        const pu = pos.get(u);
        const pv = pos.get(v);
        if (!pu || !pv) continue;

        let stroke = 'rgba(237, 237, 237, 0.18)';
        let width = 1.6;

        // Dim edges incident to inspected node to emphasize component cut
        if (u === state.inspectedNode || v === state.inspectedNode) {
          stroke = 'rgba(237, 237, 237, 0.08)';
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
          const cu = compColorOf.get(u);
          if (cu && cu === compColorOf.get(v)) {
            stroke = `${cu}55`;
            width = 2;
          }
        }

        // Highlight greedy walk path
        if (step && step.visited && step.visited.includes(u) && step.visited.includes(v)) {
          stroke = '#e5a93c';
          width = 2.6;
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        ctx.moveTo(pu.x, pu.y);
        ctx.lineTo(pv.x, pv.y);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Draw nodes
    const centroidsSet = new Set(state.analysis.centroids);
    const centersSet = new Set(state.analysis.centers);

    for (const node of state.nodes) {
      const id = node.id;
      const p = pos.get(id);
      if (!p) continue;

      const mc = state.analysis.maxComp.get(id) ?? n;
      let r = 14;
      if (state.sizeByMaxComp && n > 1) {
        // Centroids are slightly larger, heavy-imbalance nodes slightly smaller
        const ratio = 1 - Math.min(1, mc / n);
        r = 11 + ratio * 7;
      }
      if (id === state.hoverNode || id === state.inspectedNode) r += 1.5;

      let fill = '#232325';
      let stroke = '#52525b';
      let lineWidth = 1.5;

      if (state.viewMode === 'decomp' && state.analysis.decomp) {
        const lvl = state.analysis.decomp.level.get(id) ?? 0;
        const c = LEVEL_COLORS[lvl % LEVEL_COLORS.length];
        fill = `${c}28`;
        stroke = c;
      } else {
        const cc = compColorOf.get(id);
        if (cc) {
          fill = `${cc}22`;
          stroke = `${cc}aa`;
        }
      }

      // Solver step overlays
      if (step) {
        if (step.visited && step.visited.includes(id)) {
          fill = 'rgba(91, 141, 239, 0.24)';
          stroke = '#5b8def';
        }
        if (step.processed && step.processed.includes(id)) {
          fill = 'rgba(91, 141, 239, 0.2)';
          stroke = '#5b8def';
        }
        if (step.heavy === id || step.current === id) {
          fill = 'rgba(229, 169, 60, 0.26)';
          stroke = '#e5a93c';
          lineWidth = 2.4;
        }
        if (step.decompNodes) {
          const found = step.decompNodes.find((d) => d.id === id);
          if (found) {
            const c = LEVEL_COLORS[found.lvl % LEVEL_COLORS.length];
            fill = `${c}33`;
            stroke = c;
            lineWidth = 2.2;
          }
        }
      }

      // Centroid highlight
      const isCentroid = centroidsSet.has(id);
      if (isCentroid && state.viewMode === 'original') {
        fill = 'rgba(52, 199, 138, 0.26)';
        stroke = '#34c78a';
        lineWidth = 2.5;
      }

      // Inspected node ring
      if (id === state.inspectedNode) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(237, 237, 237, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Graph center comparison ring
      if (state.showCenter && centersSet.has(id)) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 8, 0, Math.PI * 2);
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Node circle
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();

      // Node label (ID)
      ctx.fillStyle = '#ededed';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(id), p.x, p.y);

      // Sub-label: maxComp or decomp level
      const subText = state.viewMode === 'decomp' && state.analysis.decomp
        ? `L${state.analysis.decomp.level.get(id)}`
        : `${mc}`;
      ctx.fillStyle = isCentroid ? '#34c78a' : '#85858b';
      ctx.font = '400 10px "JetBrains Mono", monospace';
      ctx.fillText(subText, p.x, p.y + r + 10);

      // Side label: sizes of all components if this node is removed
      if (state.viewMode === 'original') {
        const sizes = state.analysis.compSizes.get(id);
        if (sizes && sizes.length > 0) {
          const sideText = `[${sizes.join(',')}]`;
          ctx.save();
          ctx.font = '400 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.strokeStyle = '#141415';
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          ctx.strokeText(sideText, p.x + r + 5, p.y);
          ctx.fillStyle = isCentroid ? '#34c78a' : '#a1a1a6';
          ctx.fillText(sideText, p.x + r + 5, p.y);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  // --- Event Listeners ---
  function setToolMode(mode) {
    state.toolMode = mode;
    els.toolInspect.classList.toggle('active', mode === 'inspect');
    els.toolAdd.classList.toggle('active', mode === 'add');
    els.toolDel.classList.toggle('active', mode === 'del');
    const hints = {
      inspect: 'Click any node to inspect its component split if removed, or drag to rearrange.',
      add: 'Click any node to attach a new leaf and watch the centroid shift live.',
      del: 'Click any leaf node (degree 1) to prune it and watch the centroid shift.'
    };
    els.toolHint.textContent = hints[mode];
  }

  els.toolInspect.addEventListener('click', () => setToolMode('inspect'));
  els.toolAdd.addEventListener('click', () => setToolMode('add'));
  els.toolDel.addEventListener('click', () => setToolMode('del'));

  els.nodeCount.addEventListener('input', () => {
    state.nodeCount = Number(els.nodeCount.value);
    els.nodeCountVal.textContent = String(state.nodeCount);
  });

  els.genMethod.addEventListener('change', () => {
    state.method = els.genMethod.value;
    generateTree(state.method, state.nodeCount, els.seedInput.value);
    analyzeTree();
    fitView();
  });

  els.btnRandomSeed.addEventListener('click', () => {
    const s = Math.floor(1000 + Math.random() * 9000);
    els.seedInput.value = String(s);
    state.seed = s;
    generateTree(state.method, state.nodeCount, s);
    analyzeTree();
    fitView();
  });

  els.btnGenerate.addEventListener('click', () => {
    state.method = els.genMethod.value;
    state.nodeCount = Number(els.nodeCount.value);
    generateTree(state.method, state.nodeCount, els.seedInput.value);
    analyzeTree();
    fitView();
  });

  els.solveMethod.addEventListener('change', () => {
    state.solveMethod = els.solveMethod.value;
    if (state.solveMethod === 'decomp') {
      els.canvasHint.textContent = 'Step through recursive centroid decomposition or switch to Centroid tree view';
    } else {
      els.canvasHint.textContent = 'Click a node to inspect its component split · Drag nodes to rearrange · Scroll to zoom';
    }
    buildSolverSteps();
    draw();
  });

  els.toggleCenter.addEventListener('change', () => {
    state.showCenter = els.toggleCenter.checked;
    updateStatsUI();
    draw();
  });

  els.toggleHeatmap.addEventListener('change', () => {
    state.sizeByMaxComp = els.toggleHeatmap.checked;
    draw();
  });

  els.speedSelect.addEventListener('input', () => {
    state.speedIdx = Number(els.speedSelect.value) - 1;
    const labels = ['0.5x', '1x', '2x', '4x'];
    els.speedLabel.textContent = labels[state.speedIdx] || '1x';
    if (state.playing) {
      stopPlayback();
      togglePlayback();
    }
  });

  els.btnPlay.addEventListener('click', togglePlayback);
  els.btnStepFwd.addEventListener('click', () => {
    stopPlayback();
    if (state.stepIndex < state.steps.length - 1) {
      state.stepIndex++;
      updatePlaybackUI();
      draw();
    }
  });
  els.btnStepBack.addEventListener('click', () => {
    stopPlayback();
    if (state.stepIndex > 0) {
      state.stepIndex--;
      updatePlaybackUI();
      draw();
    }
  });
  els.btnReset.addEventListener('click', () => {
    stopPlayback();
    state.stepIndex = 0;
    updatePlaybackUI();
    draw();
  });
  els.btnInstant.addEventListener('click', () => {
    stopPlayback();
    state.stepIndex = Math.max(0, state.steps.length - 1);
    updatePlaybackUI();
    draw();
  });

  function setViewMode(mode) {
    if (state.viewMode === mode) return;
    stopPlayback();
    state.viewMode = mode;

    const is3D = mode === '3d';
    els.viewOriginal.classList.toggle('active', mode === 'original');
    els.viewDecomp.classList.toggle('active', mode === 'decomp');
    els.view3d.classList.toggle('active', is3D);
    els.viewOriginal.setAttribute('aria-selected', String(mode === 'original'));
    els.viewDecomp.setAttribute('aria-selected', String(mode === 'decomp'));
    els.view3d.setAttribute('aria-selected', String(is3D));

    els.canvas.classList.toggle('hidden', is3D);
    els.canvas3d.classList.toggle('hidden', !is3D);
    els.cam3dControls.classList.toggle('hidden', !is3D);
    els.panel3d.classList.toggle('hidden', !is3D);
    els.toolModeGroup.classList.toggle('hidden', is3D);
    els.algo2dGroup.classList.toggle('hidden', is3D);
    els.playbackPanel.classList.toggle('hidden', is3D);
    els.btnInstant.classList.toggle('hidden', is3D);

    updateStatsUI();

    if (is3D) {
      if (sim3d) {
        sim3d.highlightSpine = els.toggle3dCentroid.checked;
        sim3d.resize();
        sim3d.resetClock();
        sim3d.fitView(false);
        start3DLoop();
        on3DStateChange({
          liftStage: sim3d.liftStage,
          pinchedId: sim3d.pinchedId,
          lowestId: sim3d.lowestId
        });
      }
      els.canvasHint.textContent =
        'Click any knot to pick up the tree · Drag to reposition · Right-drag to pan · Scroll to zoom';
    } else {
      els.canvasHint.textContent =
        state.solveMethod === 'decomp'
          ? 'Step through recursive centroid decomposition · Switch to Centroid tree view to see the hierarchy'
          : 'Click a node to inspect its component split · Drag nodes to rearrange · Scroll to zoom';
      resizeCanvas();
      fitView();
    }
  }

  els.viewOriginal.addEventListener('click', () => setViewMode('original'));
  els.viewDecomp.addEventListener('click', () => setViewMode('decomp'));
  els.view3d.addEventListener('click', () => setViewMode('3d'));
  els.btnFit.addEventListener('click', fitView);

  if (sim3d) {
    els.btn3dHeap.addEventListener('click', () => sim3d.dropToHeap());
    els.btn3dCentroid.addEventListener('click', () => {
      const cId = state.analysis.centroids[0];
      const cIdx = idToIdx.get(cId);
      if (cIdx !== undefined) sim3d.liftByKnot(cIdx, 'lift1');
    });
    els.btn3dInspected.addEventListener('click', () => {
      const idx = idToIdx.get(state.inspectedNode);
      if (idx !== undefined) sim3d.liftByKnot(idx, 'lift1');
    });
    els.spread3d.addEventListener('input', () => {
      const val = parseFloat(els.spread3d.value);
      sim3d.spread = val;
      els.spread3dVal.textContent = `${val.toFixed(1)}x`;
    });
    els.toggle3dCentroid.addEventListener('change', () => {
      sim3d.highlightSpine = els.toggle3dCentroid.checked;
    });
    els.btn3dZoomIn.addEventListener('click', () => sim3d.zoomBy(1.22));
    els.btn3dZoomOut.addEventListener('click', () => sim3d.zoomBy(0.82));
    els.btn3dPanUp.addEventListener('click', () => sim3d.panBy(0, 60));
    els.btn3dPanDown.addEventListener('click', () => sim3d.panBy(0, -60));

    els.canvas3d.addEventListener('pointerdown', (e) => {
      try {
        els.canvas3d.setPointerCapture(e.pointerId);
      } catch (_) {}
      sim3d.onPointerDown(e);
    });
    els.canvas3d.addEventListener('pointermove', (e) => {
      sim3d.onPointerMove(e);
    });
    els.canvas3d.addEventListener('pointerup', (e) => {
      sim3d.onPointerUp(e);
      try {
        els.canvas3d.releasePointerCapture(e.pointerId);
      } catch (_) {}
    });
    els.canvas3d.addEventListener('pointercancel', (e) => {
      sim3d.onPointerUp(e);
    });
    els.canvas3d.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        sim3d.onWheel(e);
      },
      { passive: false }
    );
    els.canvas3d.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Canvas pointer & wheel interactions
  els.canvas.addEventListener('pointerdown', (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const hit = findNodeAt(sx, sy);
    state.pointerMoved = false;
    els.canvas.setPointerCapture(e.pointerId);

    if (hit !== null && state.viewMode === 'original') {
      state.dragNode = hit;
    } else {
      state.panStart = { sx, sy, camX: state.cam.x, camY: state.cam.y };
    }
  });

  els.canvas.addEventListener('pointermove', (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (state.dragNode !== null) {
      state.pointerMoved = true;
      const w = screenToWorld(sx, sy);
      const node = getNode(state.dragNode);
      if (node) {
        node.x = w.x;
        node.y = w.y;
        draw();
      }
      return;
    }

    if (state.panStart) {
      const dx = sx - state.panStart.sx;
      const dy = sy - state.panStart.sy;
      if (Math.hypot(dx, dy) > 3) state.pointerMoved = true;
      state.cam.x = state.panStart.camX + dx;
      state.cam.y = state.panStart.camY + dy;
      draw();
      return;
    }

    const hit = findNodeAt(sx, sy);
    if (hit !== state.hoverNode) {
      state.hoverNode = hit;
      els.canvas.classList.toggle('is-hover-node', hit !== null);
      draw();
    }
  });

  els.canvas.addEventListener('pointerup', (e) => {
    const rect = els.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (!state.pointerMoved) {
      const hit = findNodeAt(sx, sy);
      if (hit !== null) {
        if (state.toolMode === 'add' && state.viewMode === 'original') {
          addLeafTo(hit);
        } else if (state.toolMode === 'del' && state.viewMode === 'original') {
          pruneNode(hit);
        } else {
          state.inspectedNode = hit;
          state.startNode = hit;
          state.analysis.split = computeComponentSplit(hit);
          if (state.solveMethod === 'greedy-walk') {
            buildSolverSteps();
          }
          updateStatsUI();
          updateSplitUI();
          draw();
        }
      }
    }

    state.dragNode = null;
    state.panStart = null;
    try {
      els.canvas.releasePointerCapture(e.pointerId);
    } catch (_) {}
  });

  els.canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = els.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextScale = Math.max(0.25, Math.min(3.0, state.cam.scale * factor));
    const ratio = nextScale / state.cam.scale;
    state.cam.x = sx - (sx - state.cam.x) * ratio;
    state.cam.y = sy - (sy - state.cam.y) * ratio;
    state.cam.scale = nextScale;
    draw();
  }, { passive: false });

  window.addEventListener('resize', resizeCanvas);

  // Init
  generateTree(state.method, state.nodeCount, state.seed);
  analyzeTree();
  resizeCanvas();
  fitView();
  setViewMode('3d');
})();
