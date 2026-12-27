import type { PlotEdge, PlotNode } from "@/types/story";

/**
 * Returns plot nodes ordered topologically from roots to leaves (with x-position fallback
 * for disconnected nodes or cycles). Used for arc timelines and upstream context tracing.
 */
export function orderNodesTopologically(nodes: PlotNode[], edges: PlotEdge[]): PlotNode[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    adjacency.get(edge.source)?.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  const queue = nodes
    .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y)
    .map((n) => n.id);

  const ordered: PlotNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (!currentId || visited.has(currentId)) continue;
    visited.add(currentId);
    const node = nodeMap.get(currentId);
    if (node) ordered.push(node);

    const neighbors = adjacency.get(currentId) ?? [];
    for (const nextId of neighbors) {
      const nextDegree = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDegree);
      if (nextDegree <= 0 && !visited.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  // Append any remaining nodes (e.g., inside a cycle) sorted left-to-right.
  const remaining = nodes
    .filter((n) => !visited.has(n.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);

  return [...ordered, ...remaining];
}

/**
 * Traces all upstream ancestor plot nodes leading into `nodeId` in topological order.
 */
export function getUpstreamNodes(nodeId: string, nodes: PlotNode[], edges: PlotEdge[]): PlotNode[] {
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    const list = incoming.get(edge.target) ?? [];
    list.push(edge.source);
    incoming.set(edge.target, list);
  }

  const ancestors = new Set<string>();
  const stack = [...(incoming.get(nodeId) ?? [])];

  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || id === nodeId || ancestors.has(id)) continue;
    ancestors.add(id);
    for (const parentId of incoming.get(id) ?? []) {
      if (!ancestors.has(parentId)) stack.push(parentId);
    }
  }

  const orderedAll = orderNodesTopologically(nodes, edges);
  return orderedAll.filter((n) => ancestors.has(n.id));
}

/**
 * Computes a clean left-to-right layered layout for the plot flow canvas.
 */
export function computeAutoLayout(
  nodes: PlotNode[],
  edges: PlotEdge[],
): Record<string, { x: number; y: number }> {
  if (nodes.length === 0) return {};

  const ordered = orderNodesTopologically(nodes, edges);
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    const list = incoming.get(edge.target) ?? [];
    list.push(edge.source);
    incoming.set(edge.target, list);
  }

  const depthMap = new Map<string, number>();
  for (const node of ordered) {
    const parents = incoming.get(node.id) ?? [];
    if (parents.length === 0) {
      depthMap.set(node.id, 0);
    } else {
      const maxParentDepth = Math.max(...parents.map((p) => depthMap.get(p) ?? 0));
      depthMap.set(node.id, maxParentDepth + 1);
    }
  }

  const columns = new Map<number, PlotNode[]>();
  for (const node of ordered) {
    const depth = depthMap.get(node.id) ?? 0;
    const list = columns.get(depth) ?? [];
    list.push(node);
    columns.set(depth, list);
  }

  const colSpacing = 350;
  const rowSpacing = 225;
  const positions: Record<string, { x: number; y: number }> = {};

  for (const [colIndex, colNodes] of columns.entries()) {
    const totalHeight = (colNodes.length - 1) * rowSpacing;
    const startY = 180 - totalHeight / 2;
    colNodes.forEach((node, rowIndex) => {
      positions[node.id] = {
        x: 80 + colIndex * colSpacing,
        y: Math.round(startY + rowIndex * rowSpacing),
      };
    });
  }

  return positions;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
