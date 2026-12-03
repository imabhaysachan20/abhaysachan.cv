const canvas = document.getElementById("treeCanvas");
const ctx = canvas.getContext("2d");
const distCanvas = document.getElementById("distCanvas");
const distCtx = distCanvas.getContext("2d");

const modeEl = document.getElementById("mode");
const depthEl = document.getElementById("depth");
const branchingEl = document.getElementById("branching");
const pLeftEl = document.getElementById("pLeft");
const maxStepsEl = document.getElementById("maxSteps");
const speedEl = document.getElementById("speed");
const batchSizeEl = document.getElementById("batchSize");

const depthVal = document.getElementById("depthVal");
const branchingVal = document.getElementById("branchingVal");
const pLeftVal = document.getElementById("pLeftVal");
const maxStepsVal = document.getElementById("maxStepsVal");
const speedVal = document.getElementById("speedVal");
const batchSizeVal = document.getElementById("batchSizeVal");

const stepBtn = document.getElementById("stepBtn");
const playBtn = document.getElementById("playBtn");
const playLabel = document.getElementById("playLabel");
const resetBtn = document.getElementById("resetBtn");
const batchBtn = document.getElementById("batchBtn");
const batchBtnLabel = document.getElementById("batchBtnLabel");
const alignBtn = document.getElementById("alignBtn");
const alignBtnLabel = document.getElementById("alignBtnLabel");

const statNode = document.getElementById("statNode");
const statOffset = document.getElementById("statOffset");
const statDepth = document.getElementById("statDepth");
const statSteps = document.getElementById("statSteps");
const statMove = document.getElementById("statMove");
const statLeaves = document.getElementById("statLeaves");
const statTrials = document.getElementById("statTrials");
const pathTrace = document.getElementById("pathTrace");
const moveKeycaps = document.getElementById("moveKeycaps");
const distPeak = document.getElementById("distPeak");
const distToggleBtns = document.querySelectorAll(".seg-btn[data-dist]");
const nodeLabelBtns = document.querySelectorAll(".seg-btn[data-node-label]");

const state = {
  currentNode: 1,
  path: [1],
  choices: [],
  tree: { nodes: [], byId: new Map(), leaves: [], maxOffset: 0 },
  endpointCounts: {},
  offsetCounts: {},
  exactProbs: new Map(),
  distView: "offset",
  nodeLabelMode: "offset",
  alignTarget: 0,
  alignProgress: 0,
  alignAnimId: null,
  totalTrials: 0,
  timer: null,
};

function getBatchSize() {
  const parsed = Math.floor(Number(batchSizeEl.value));
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(100000, parsed);
}

function maxDepthForBranching(k) {
  if (k <= 2) return 6;
  if (k === 3) return 5;
  return 4;
}

function getConfig() {
  const branching = Number(branchingEl.value);
  const maxD = maxDepthForBranching(branching);
  if (Number(depthEl.max) !== maxD) {
    depthEl.max = String(maxD);
  }
  if (Number(depthEl.value) > maxD) {
    depthEl.value = String(maxD);
  }
  return {
    mode: modeEl.value,
    depth: Number(depthEl.value),
    branching,
    pLeft: Number(pLeftEl.value),
    maxSteps: Number(maxStepsEl.value),
    speed: Number(speedEl.value),
    batchSize: getBatchSize(),
  };
}

function childStepOffsets(k) {
  if (k === 1) return [0];
  if (k === 2) return [-1, 1];
  return Array.from({ length: k }, (_, i) => i - (k - 1) / 2);
}

function childWeights(k, pLeft) {
  if (k === 1) return [1];
  if (k === 2) return [pLeft, 1 - pLeft];
  const raw = Array.from({ length: k }, (_, i) => {
    const t = i / (k - 1);
    return (1 - t) * pLeft + t * (1 - pLeft);
  });
  const sum = raw.reduce((a, b) => a + b, 0);
  return sum > 0 ? raw.map((w) => w / sum) : raw.map(() => 1 / k);
}

function childMoveLabel(k, idx) {
  if (k === 1) return "D";
  if (k === 2) return idx === 0 ? "L" : "R";
  return `B${idx + 1}`;
}

function buildTree(cfg = getConfig()) {
  const { depth, branching: k } = cfg;
  const stepOffsets = childStepOffsets(k);
  const nodes = [];
  const byId = new Map();
  const leaves = [];

  const root = {
    id: 1,
    parent: null,
    children: [],
    level: 0,
    indexInLevel: 0,
    offset: 0,
  };
  nodes.push(root);
  byId.set(1, root);

  let nextId = 2;
  let levelStart = 0;
  for (let level = 0; level < depth; level++) {
    const levelCount = nodes.length - levelStart;
    let nextLevelIdx = 0;
    for (let j = 0; j < levelCount; j++) {
      const parent = nodes[levelStart + j];
      for (let i = 0; i < k; i++) {
        const child = {
          id: nextId++,
          parent: parent.id,
          children: [],
          level: level + 1,
          indexInLevel: nextLevelIdx++,
          offset: parent.offset + stepOffsets[i],
        };
        parent.children.push(child.id);
        nodes.push(child);
        byId.set(child.id, child);
      }
    }
    levelStart += levelCount;
  }

  for (const node of nodes) {
    if (node.children.length === 0) leaves.push(node);
  }

  const maxOffset = depth * Math.max(...stepOffsets.map(Math.abs));
  state.tree = { nodes, byId, leaves, maxOffset };
}

function getNode(id) {
  return state.tree.byId.get(id);
}

function formatOffset(val) {
  const num = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return val > 0 ? `+${num}` : num;
}

function formatProb(p) {
  if (p <= 0) return "0%";
  if (p >= 0.9995) return "100%";
  const pct = p * 100;
  if (pct >= 10) return `${pct.toFixed(0)}%`;
  if (pct >= 0.1) return `${pct.toFixed(1)}%`;
  return "<.1%";
}

function getOffsetGroupInfo() {
  const groups = new Map();
  for (const node of state.tree.nodes) {
    const key = `${node.level}:${node.offset}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(node.id);
  }
  const lookup = new Map();
  for (const ids of groups.values()) {
    ids.forEach((id, idx) => {
      lookup.set(id, { idx, size: ids.length });
    });
  }
  return lookup;
}

function isLeaf(nodeId) {
  const node = getNode(nodeId);
  return !node || node.children.length === 0;
}

function getMoveOptions(nodeId, cfg) {
  const node = getNode(nodeId);
  if (!node) return [];
  const weights = childWeights(cfg.branching, cfg.pLeft);

  if (cfg.mode === "downward") {
    if (node.children.length === 0) return [];
    return node.children.map((childId, i) => ({
      label: childMoveLabel(cfg.branching, i),
      nextNode: childId,
      weight: weights[i],
    }));
  }

  const options = [];
  if (node.parent !== null) {
    options.push({ label: "U", nextNode: node.parent, weight: 1 });
  }
  node.children.forEach((childId, i) => {
    options.push({
      label: childMoveLabel(cfg.branching, i),
      nextNode: childId,
      weight: cfg.branching * weights[i],
    });
  });
  return options;
}

function chooseNextMove(nodeId, cfg) {
  const options = getMoveOptions(nodeId, cfg);
  if (options.length === 0) return null;
  const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
  if (totalWeight <= 0) return options[options.length - 1];
  let pick = Math.random() * totalWeight;
  for (const opt of options) {
    pick -= opt.weight;
    if (pick <= 0) return opt;
  }
  return options[options.length - 1];
}

function computeExactProbs(cfg = getConfig()) {
  let dist = new Map([[1, 1]]);
  for (let s = 0; s < cfg.maxSteps; s++) {
    const next = new Map();
    for (const [nodeId, p] of dist.entries()) {
      const options = getMoveOptions(nodeId, cfg);
      if (options.length === 0) {
        next.set(nodeId, (next.get(nodeId) || 0) + p);
        continue;
      }
      const totalW = options.reduce((sum, opt) => sum + opt.weight, 0);
      if (totalW <= 0) {
        const last = options[options.length - 1];
        next.set(last.nextNode, (next.get(last.nextNode) || 0) + p);
        continue;
      }
      for (const opt of options) {
        if (opt.weight <= 0) continue;
        const share = p * (opt.weight / totalW);
        next.set(opt.nextNode, (next.get(opt.nextNode) || 0) + share);
      }
    }
    dist = next;
  }
  state.exactProbs = dist;
}

function stopPlayback() {
  if (state.timer !== null) {
    clearInterval(state.timer);
    state.timer = null;
  }
  playLabel.textContent = "Play";
}

function stepWalk() {
  const cfg = getConfig();
  if (state.choices.length >= cfg.maxSteps) {
    stopPlayback();
    return false;
  }

  const move = chooseNextMove(state.currentNode, cfg);
  if (!move) {
    stopPlayback();
    return false;
  }

  state.currentNode = move.nextNode;
  state.path.push(move.nextNode);
  state.choices.push(move.label);
  render();
  return true;
}

function resetWalk(clearHeatmap = false) {
  stopPlayback();
  state.currentNode = 1;
  state.path = [1];
  state.choices = [];
  computeExactProbs();
  if (clearHeatmap) {
    state.endpointCounts = {};
    state.offsetCounts = {};
    state.totalTrials = 0;
    renderDistribution();
  }
  render();
}

function runBatchTrials(trials = getBatchSize()) {
  stopPlayback();
  const cfg = getConfig();
  const counts = { ...state.endpointCounts };
  const offsets = { ...state.offsetCounts };
  let lastPath = [1];
  let lastChoices = [];

  for (let t = 0; t < trials; t++) {
    let nodeId = 1;
    const path = [1];
    const choices = [];

    for (let s = 0; s < cfg.maxSteps; s++) {
      const move = chooseNextMove(nodeId, cfg);
      if (!move) break;
      nodeId = move.nextNode;
      path.push(nodeId);
      choices.push(move.label);
    }

    const endOffset = getNode(nodeId).offset;
    counts[nodeId] = (counts[nodeId] || 0) + 1;
    offsets[endOffset] = (offsets[endOffset] || 0) + 1;
    lastPath = path;
    lastChoices = choices;
  }

  state.endpointCounts = counts;
  state.offsetCounts = offsets;
  state.totalTrials += trials;
  state.path = lastPath;
  state.choices = lastChoices;
  state.currentNode = lastPath[lastPath.length - 1];

  renderDistribution();
  render();
}

function renderDistribution() {
  const rect = distCanvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  distCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
  distCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
  distCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = rect.width;
  const h = rect.height;
  distCtx.clearRect(0, 0, w, h);

  const cfg = getConfig();
  const padLeft = 36;
  const padRight = 12;
  const padTop = 20;
  const padBottom = 24;
  const plotW = Math.max(1, w - padLeft - padRight);
  const plotH = Math.max(1, h - padTop - padBottom);

  let entries = [];
  if (state.distView === "offset") {
    if (cfg.mode === "downward") {
      const targetLevel = Math.min(cfg.depth, cfg.maxSteps);
      const targetOffsets = [
        ...new Set(
          state.tree.nodes.filter((n) => n.level === targetLevel).map((n) => n.offset)
        ),
      ].sort((a, b) => a - b);
      for (const off of targetOffsets) {
        entries.push([formatOffset(off), state.offsetCounts[off] || 0]);
      }
    } else {
      const keys = Object.keys(state.offsetCounts).map(Number).sort((a, b) => a - b);
      if (keys.length === 0) {
        const leafOffsets = [...new Set(state.tree.leaves.map((n) => n.offset))].sort(
          (a, b) => a - b
        );
        for (const off of leafOffsets) {
          entries.push([formatOffset(off), 0]);
        }
      } else {
        for (const off of keys) {
          entries.push([formatOffset(off), state.offsetCounts[off] || 0]);
        }
      }
    }
  } else if (cfg.mode === "downward") {
    const targetLevel = Math.min(cfg.depth, cfg.maxSteps);
    for (const node of state.tree.nodes) {
      if (node.level === targetLevel) {
        entries.push([`#${node.id}`, state.endpointCounts[node.id] || 0]);
      }
    }
  } else {
    entries = Object.entries(state.endpointCounts)
      .map(([n, count]) => [`#${n}`, count, Number(n)])
      .sort((a, b) => a[2] - b[2])
      .map(([label, count]) => [label, count]);
    if (entries.length === 0) {
      for (const node of state.tree.leaves) {
        entries.push([`#${node.id}`, 0]);
      }
    }
  }

  const maxCount = Math.max(0, ...entries.map(([, c]) => c));
  const maxPct = state.totalTrials > 0 && maxCount > 0 ? (maxCount / state.totalTrials) * 100 : 100;

  if (!state.totalTrials || maxCount === 0) {
    distPeak.textContent = "Run walks to plot";
  } else {
    const peakLabels = entries
      .filter(([, c]) => c === maxCount)
      .map(([label]) => label)
      .slice(0, 4)
      .join(", ");
    distPeak.textContent = `Peak: ${peakLabels} (${maxPct.toFixed(1)}%)`;
  }

  distCtx.font = '400 10px "IBM Plex Mono", monospace';
  distCtx.textAlign = "right";
  distCtx.textBaseline = "middle";
  for (let i = 0; i <= 2; i++) {
    const frac = i / 2;
    const y = padTop + plotH * (1 - frac);
    distCtx.strokeStyle = i === 0 ? "rgba(237, 237, 237, 0.14)" : "rgba(237, 237, 237, 0.05)";
    distCtx.lineWidth = 1;
    distCtx.beginPath();
    distCtx.moveTo(padLeft, y);
    distCtx.lineTo(w - padRight, y);
    distCtx.stroke();

    const tickVal = state.totalTrials ? `${(maxPct * frac).toFixed(0)}%` : `${Math.round(frac * 100)}%`;
    distCtx.fillStyle = "#85858b";
    distCtx.fillText(tickVal, padLeft - 6, y);
  }

  const count = entries.length;
  const slotW = plotW / Math.max(1, count);
  const barW = Math.max(2, Math.min(28, slotW * 0.68));
  const showAllLabels = count <= 16;

  entries.forEach(([label, hits], idx) => {
    const x = padLeft + idx * slotW + (slotW - barW) / 2;
    const ratio = maxCount > 0 ? hits / maxCount : 0;
    const barH = hits > 0 ? Math.max(2, ratio * plotH) : 0;
    const y = padTop + plotH - barH;
    const isPeak = maxCount > 0 && hits === maxCount;

    if (barH > 0) {
      distCtx.fillStyle = isPeak ? "#e5a93c" : "#3a3a3f";
      distCtx.beginPath();
      const r = Math.min(4, barW / 2, barH);
      distCtx.moveTo(x, y + barH);
      distCtx.lineTo(x, y + r);
      distCtx.quadraticCurveTo(x, y, x + r, y);
      distCtx.lineTo(x + barW - r, y);
      distCtx.quadraticCurveTo(x + barW, y, x + barW, y + r);
      distCtx.lineTo(x + barW, y + barH);
      distCtx.closePath();
      distCtx.fill();

      if (showAllLabels || isPeak) {
        const pct = ((hits / state.totalTrials) * 100).toFixed(1);
        distCtx.fillStyle = isPeak ? "#e5a93c" : "#a1a1a6";
        distCtx.font = '500 10px "IBM Plex Mono", monospace';
        distCtx.textAlign = "center";
        distCtx.textBaseline = "bottom";
        distCtx.fillText(`${pct}%`, x + barW / 2, y - 3);
      }
    }

    if (showAllLabels || isPeak || idx === 0 || idx === count - 1) {
      distCtx.fillStyle = isPeak ? "#ededed" : "#85858b";
      distCtx.font = '400 10px "IBM Plex Mono", monospace';
      distCtx.textAlign = "center";
      distCtx.textBaseline = "top";
      distCtx.fillText(label, x + barW / 2, padTop + plotH + 6);
    }
  });
}

function nodePosition(nodeId, cfg, width, height, groupLookup) {
  const node = getNode(nodeId);
  const { depth, branching: k } = cfg;
  const countInLevel = Math.pow(k, node.level);
  const padX = 32;
  const usableW = width - padX * 2;
  const treeX = ((node.indexInLevel + 0.5) / countInLevel) * usableW + padX;
  const maxOff = state.tree.maxOffset;
  const span = Math.max(1, 2 * maxOff);
  const colPitch = usableW / span;
  const alignedCenterX =
    maxOff === 0 ? width / 2 : ((node.offset + maxOff) / span) * usableW + padX;
  const baseY = ((node.level + 0.65) / (depth + 1.3)) * height;

  let dx = 0;
  let dy = 0;
  const info = groupLookup ? groupLookup.get(nodeId) : null;
  if (info && info.size > 1) {
    const rows = info.size > 4 ? 2 : 1;
    const cols = Math.ceil(info.size / rows);
    const row = Math.floor(info.idx / cols);
    const col = info.idx % cols;
    const maxClusterW = Math.max(20, colPitch * 1.65);
    const pitchX = Math.min(depth >= 5 ? 18 : 26, maxClusterW / Math.max(1, cols));
    const pitchY = depth >= 5 ? 16 : 22;
    const itemsInRow = row === rows - 1 ? info.size - row * cols : cols;
    dx = (col - (itemsInRow - 1) / 2) * pitchX;
    dy = rows > 1 ? (row - 0.5) * pitchY : 0;
  }

  const x = treeX + (alignedCenterX + dx - treeX) * state.alignProgress;
  const y = baseY + dy * state.alignProgress;
  return { x, y };
}

function animateAlign(target) {
  state.alignTarget = target;
  alignBtnLabel.textContent = target === 1 ? "Restore tree layout" : "Align by offset";
  if (state.nodeLabelMode !== "prob") {
    state.nodeLabelMode = target === 1 ? "id" : state.distView === "offset" ? "offset" : "id";
    nodeLabelBtns.forEach((b) =>
      b.classList.toggle("active", b.dataset.nodeLabel === state.nodeLabelMode)
    );
  }
  if (state.alignAnimId !== null) {
    cancelAnimationFrame(state.alignAnimId);
  }
  const start = state.alignProgress;
  const startTime = performance.now();
  const duration = 520;

  function tick(now) {
    const raw = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - raw, 3);
    state.alignProgress = start + (target - start) * eased;
    render();
    if (raw < 1) {
      state.alignAnimId = requestAnimationFrame(tick);
    } else {
      state.alignProgress = target;
      state.alignAnimId = null;
      render();
    }
  }

  state.alignAnimId = requestAnimationFrame(tick);
}

function syncLabels() {
  const cfg = getConfig();
  depthVal.textContent = String(cfg.depth);
  branchingVal.textContent = String(cfg.branching);
  pLeftVal.textContent = cfg.pLeft.toFixed(2);
  maxStepsVal.textContent = String(cfg.maxSteps);
  speedVal.textContent = `${cfg.speed} ms`;
  batchSizeVal.textContent = cfg.batchSize.toLocaleString();
  batchBtnLabel.textContent = `Run ${cfg.batchSize.toLocaleString()} ${cfg.batchSize === 1 ? "walk" : "walks"}`;
}

function updateStats() {
  const cur = getNode(state.currentNode);
  const lastMove = state.choices.length ? state.choices[state.choices.length - 1] : "—";
  statNode.textContent = String(state.currentNode);
  statOffset.textContent = formatOffset(cur ? cur.offset : 0);
  statDepth.textContent = String(cur ? cur.level : 0);
  statSteps.textContent = String(state.choices.length);
  statMove.textContent = lastMove;
  statLeaves.textContent = String(state.tree.leaves.length);
  statTrials.textContent = String(state.totalTrials);
  pathTrace.textContent = state.path.join(" -> ");

  moveKeycaps.innerHTML = "";
  if (state.choices.length === 0) {
    const note = document.createElement("span");
    note.className = "empty-note";
    note.textContent = "Start at root 1";
    moveKeycaps.appendChild(note);
  } else {
    for (const move of state.choices) {
      const cap = document.createElement("span");
      cap.className = move === "U" ? "keycap up" : "keycap";
      cap.textContent = move;
      moveKeycaps.appendChild(cap);
    }
  }
}

function getNodeProbability(nodeId) {
  if (state.totalTrials > 0) {
    return (state.endpointCounts[nodeId] || 0) / state.totalTrials;
  }
  return state.exactProbs.get(nodeId) || 0;
}

function render() {
  syncLabels();
  updateStats();
  renderDistribution();

  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = rect.width;
  const h = rect.height;
  const cfg = getConfig();
  const { depth, branching: k } = cfg;
  const maxHits = Math.max(1, ...Object.values(state.endpointCounts));
  const maxExactProb = Math.max(0.0001, ...state.exactProbs.values());
  const groupLookup = getOffsetGroupInfo();

  ctx.clearRect(0, 0, w, h);

  // Subtle horizontal level guides
  ctx.font = '400 11px "IBM Plex Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let level = 0; level <= depth; level++) {
    const y = ((level + 0.65) / (depth + 1.3)) * h;
    ctx.strokeStyle = "rgba(237, 237, 237, 0.04)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();

    ctx.fillStyle = "rgba(133, 133, 139, 0.7)";
    ctx.fillText(`d${level}`, 12, y - 10);
  }

  // Subtle vertical offset-column guides when aligned by offset
  if (state.alignProgress > 0.02) {
    const padX = 32;
    const usableW = w - padX * 2;
    const maxOff = state.tree.maxOffset;
    const span = Math.max(1, 2 * maxOff);
    const guideOffsets = [
      ...new Set(state.tree.nodes.map((n) => n.offset)),
    ].sort((a, b) => a - b);

    ctx.save();
    ctx.globalAlpha = state.alignProgress;
    ctx.font = '400 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (const off of guideOffsets) {
      const x = maxOff === 0 ? w / 2 : ((off + maxOff) / span) * usableW + padX;
      ctx.strokeStyle = off === 0 ? "rgba(229, 169, 60, 0.20)" : "rgba(237, 237, 237, 0.04)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, h - 22);
      ctx.stroke();

      ctx.fillStyle = off === 0 ? "rgba(229, 169, 60, 0.85)" : "rgba(133, 133, 139, 0.75)";
      ctx.fillText(formatOffset(off), x, h - 6);
    }
    ctx.restore();
  }

  // Base tree edges
  for (const node of state.tree.nodes) {
    if (node.parent === null) continue;
    const parentPos = nodePosition(node.parent, cfg, w, h, groupLookup);
    const childPos = nodePosition(node.id, cfg, w, h, groupLookup);
    ctx.strokeStyle = "rgba(237, 237, 237, 0.10)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(parentPos.x, parentPos.y);
    ctx.lineTo(childPos.x, childPos.y);
    ctx.stroke();
  }

  // Walked path edges
  for (let i = 1; i < state.path.length; i++) {
    const fromPos = nodePosition(state.path[i - 1], cfg, w, h, groupLookup);
    const toPos = nodePosition(state.path[i], cfg, w, h, groupLookup);
    ctx.strokeStyle = "#e5a93c";
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    ctx.moveTo(fromPos.x, fromPos.y);
    ctx.lineTo(toPos.x, toPos.y);
    ctx.stroke();
  }

  // Nodes
  const totalNodes = state.tree.nodes.length;
  const baseRadius = totalNodes > 150 ? 6 : totalNodes > 63 ? 8.5 : totalNodes > 31 ? 12 : 16;
  const alignedRadius = Math.max(5.5, baseRadius * 0.8);
  const radius = baseRadius + (alignedRadius - baseRadius) * state.alignProgress;
  const showLabels = totalNodes <= 90 || state.nodeLabelMode === "prob";

  for (const node of state.tree.nodes) {
    const pos = nodePosition(node.id, cfg, w, h, groupLookup);
    const hits = state.endpointCounts[node.id] || 0;
    const isCurrent = node.id === state.currentNode;
    const inPath = state.path.includes(node.id);
    const prob = getNodeProbability(node.id);

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);

    if (isCurrent) {
      ctx.fillStyle = "#e5a93c";
    } else if (state.totalTrials > 0 && hits > 0) {
      const alpha = 0.16 + 0.62 * (hits / maxHits);
      ctx.fillStyle = `rgba(229, 169, 60, ${alpha.toFixed(2)})`;
    } else if (state.nodeLabelMode === "prob" && state.totalTrials === 0 && prob > 0) {
      const alpha = 0.16 + 0.62 * (prob / maxExactProb);
      ctx.fillStyle = `rgba(229, 169, 60, ${alpha.toFixed(2)})`;
    } else if (inPath) {
      ctx.fillStyle = "#2b2b2e";
    } else {
      ctx.fillStyle = "#19191b";
    }

    ctx.fill();
    ctx.strokeStyle = isCurrent
      ? "#ededed"
      : inPath
        ? "rgba(229, 169, 60, 0.65)"
        : "rgba(237, 237, 237, 0.16)";
    ctx.lineWidth = isCurrent ? 2 : 1.2;
    ctx.stroke();

    if (showLabels && (totalNodes <= 90 || prob > 0 || isCurrent)) {
      let label;
      if (state.nodeLabelMode === "offset") {
        label = formatOffset(node.offset);
      } else if (state.nodeLabelMode === "prob") {
        label = formatProb(prob);
      } else {
        label = String(node.id);
      }
      const fontSize =
        state.nodeLabelMode === "prob"
          ? totalNodes > 63 ? 8 : 9.5
          : totalNodes > 31 ? 10 : 12;
      ctx.fillStyle = isCurrent ? "#141415" : "#ededed";
      ctx.font = `500 ${fontSize}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, pos.x, pos.y);
    }
  }
}

stepBtn.addEventListener("click", () => {
  stopPlayback();
  stepWalk();
});

playBtn.addEventListener("click", () => {
  if (state.timer !== null) {
    stopPlayback();
    return;
  }
  const cfg = getConfig();
  if (state.choices.length >= cfg.maxSteps || (cfg.mode === "downward" && isLeaf(state.currentNode))) {
    resetWalk(false);
  }
  playLabel.textContent = "Pause";
  state.timer = setInterval(() => {
    if (!stepWalk()) {
      stopPlayback();
    }
  }, cfg.speed);
});

resetBtn.addEventListener("click", () => resetWalk(true));
batchBtn.addEventListener("click", () => runBatchTrials());
alignBtn.addEventListener("click", () => animateAlign(state.alignTarget === 1 ? 0 : 1));

batchSizeEl.addEventListener("input", () => syncLabels());
batchSizeEl.addEventListener("change", () => {
  batchSizeEl.value = String(getBatchSize());
  syncLabels();
});

distToggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.distView = btn.dataset.dist;
    if (state.nodeLabelMode !== "prob") {
      state.nodeLabelMode = state.distView === "offset" ? "offset" : "id";
      nodeLabelBtns.forEach((b) =>
        b.classList.toggle("active", b.dataset.nodeLabel === state.nodeLabelMode)
      );
    }
    distToggleBtns.forEach((b) => b.classList.toggle("active", b === btn));
    render();
  });
});

nodeLabelBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.nodeLabelMode = btn.dataset.nodeLabel;
    nodeLabelBtns.forEach((b) => b.classList.toggle("active", b === btn));
    render();
  });
});

[depthEl, branchingEl].forEach((el) => {
  el.addEventListener("input", () => {
    buildTree();
    resetWalk(true);
  });
});

[modeEl, pLeftEl, maxStepsEl].forEach((el) => {
  el.addEventListener("input", () => resetWalk(true));
});

speedEl.addEventListener("input", () => {
  syncLabels();
  if (state.timer !== null) {
    stopPlayback();
    playBtn.click();
  }
});

window.addEventListener("resize", render);
buildTree();
computeExactProbs();
render();
