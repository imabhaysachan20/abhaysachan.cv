export interface PhysicalNode {
  id: string;
  label: string;
  colorVar: string;
}

export interface VirtualNode {
  vnodeId: string;
  physicalId: string;
  label: string;
  colorVar: string;
  hash: number;
  angle: number;
}

export interface KeyAssignment {
  key: string;
  hash: number;
  angle: number;
  targetVNode: VirtualNode;
  wrappedAround: boolean;
  stepsChecked: number;
}

const MAX_UINT32 = 0xffffffff;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function hashToAngle(hash: number): number {
  return (hash / MAX_UINT32) * 360;
}

export function buildRing(
  nodes: PhysicalNode[],
  vnodesPerNode: number,
): VirtualNode[] {
  const ring: VirtualNode[] = [];
  for (const node of nodes) {
    for (let v = 0; v < vnodesPerNode; v += 1) {
      const vnodeId = `${node.id}#v${v + 1}`;
      const hash = fnv1a32(vnodeId);
      ring.push({
        vnodeId,
        physicalId: node.id,
        label: node.label,
        colorVar: node.colorVar,
        hash,
        angle: hashToAngle(hash),
      });
    }
  }
  ring.sort((a, b) => a.hash - b.hash);
  return ring;
}

export function routeKey(key: string, sortedRing: VirtualNode[]): KeyAssignment | null {
  if (sortedRing.length === 0) return null;
  const hash = fnv1a32(key);
  const angle = hashToAngle(hash);

  // Lower-bound / upper-bound binary search for the first vnode with hash >= key hash
  let lo = 0;
  let hi = sortedRing.length - 1;
  let candidate = -1;
  let steps = 0;

  while (lo <= hi) {
    steps += 1;
    const mid = (lo + hi) >>> 1;
    if (sortedRing[mid].hash >= hash) {
      candidate = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }

  const wrappedAround = candidate === -1;
  const targetIndex = wrappedAround ? 0 : candidate;

  return {
    key,
    hash,
    angle,
    targetVNode: sortedRing[targetIndex],
    wrappedAround,
    stepsChecked: steps,
  };
}
