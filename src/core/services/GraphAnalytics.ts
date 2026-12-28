import type { ThoughtEdge, ThoughtNode } from '../domain/types';

export interface CriticalPathResult {
  readonly pathNodeIds: string[];
  readonly totalDurationMs: number;
  readonly averageConfidence: number;
}

export class GraphAnalytics {
  /**
   * Computes a deterministic topological ordering of the thought DAG using Kahn's algorithm.
   * Throws an Error if a cycle is detected.
   */
  public static topologicalOrder(nodes: ThoughtNode[], edges: ThoughtEdge[]): ThoughtNode[] {
    if (nodes.length === 0) return [];

    const nodeById = new Map<string, ThoughtNode>();
    const inDegree = new Map<string, number>();
    const outgoing = new Map<string, string[]>();

    for (const node of nodes) {
      nodeById.set(node.id, node);
      inDegree.set(node.id, 0);
      outgoing.set(node.id, []);
    }

    for (const edge of edges) {
      if (!nodeById.has(edge.sourceId) || !nodeById.has(edge.targetId)) continue;
      if (edge.sourceId === edge.targetId) {
        throw new Error(`Thought graph contains a self-loop on node "${edge.sourceId}"`);
      }
      outgoing.get(edge.sourceId)!.push(edge.targetId);
      inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
    }

    const queue: string[] = [];
    for (const node of nodes) {
      if (inDegree.get(node.id) === 0) {
        queue.push(node.id);
      }
    }

    const ordered: ThoughtNode[] = [];
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      ordered.push(nodeById.get(currentId)!);

      for (const nextId of outgoing.get(currentId) ?? []) {
        const nextDegree = (inDegree.get(nextId) ?? 0) - 1;
        inDegree.set(nextId, nextDegree);
        if (nextDegree === 0) {
          queue.push(nextId);
        }
      }
    }

    if (ordered.length !== nodes.length) {
      throw new Error('Thought graph contains a cycle');
    }

    return ordered;
  }

  public static hasCycle(nodes: ThoughtNode[], edges: ThoughtEdge[]): boolean {
    try {
      this.topologicalOrder(nodes, edges);
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Computes the longest-latency critical path across the DAG using dynamic programming
   * over topological order.
   */
  public static computeCriticalPath(nodes: ThoughtNode[], edges: ThoughtEdge[]): CriticalPathResult {
    if (nodes.length === 0) {
      return { pathNodeIds: [], totalDurationMs: 0, averageConfidence: 0 };
    }

    const ordered = this.topologicalOrder(nodes, edges);
    const outgoing = new Map<string, string[]>();
    const nodeById = new Map<string, ThoughtNode>();

    for (const node of ordered) {
      nodeById.set(node.id, node);
      outgoing.set(node.id, []);
    }

    for (const edge of edges) {
      if (outgoing.has(edge.sourceId) && nodeById.has(edge.targetId)) {
        outgoing.get(edge.sourceId)!.push(edge.targetId);
      }
    }

    const dist = new Map<string, number>();
    const prev = new Map<string, string | null>();

    for (const node of ordered) {
      const weight = Math.max(0, node.executionTimeMs ?? 0);
      dist.set(node.id, weight);
      prev.set(node.id, null);
    }

    for (const node of ordered) {
      const currentDist = dist.get(node.id) ?? 0;
      for (const nextId of outgoing.get(node.id) ?? []) {
        const nextNode = nodeById.get(nextId)!;
        const candidate = currentDist + Math.max(0, nextNode.executionTimeMs ?? 0);
        if (candidate > (dist.get(nextId) ?? -1)) {
          dist.set(nextId, candidate);
          prev.set(nextId, node.id);
        }
      }
    }

    let endNodeId = ordered[0].id;
    let bestDist = dist.get(endNodeId) ?? 0;
    for (const node of ordered) {
      const d = dist.get(node.id) ?? 0;
      if (d > bestDist) {
        bestDist = d;
        endNodeId = node.id;
      }
    }

    const pathNodeIds: string[] = [];
    let cursor: string | null = endNodeId;
    while (cursor !== null) {
      pathNodeIds.unshift(cursor);
      cursor = prev.get(cursor) ?? null;
    }

    const confidenceSum = pathNodeIds.reduce(
      (sum, id) => sum + (nodeById.get(id)?.confidence ?? 0),
      0
    );

    return {
      pathNodeIds,
      totalDurationMs: bestDist,
      averageConfidence:
        pathNodeIds.length > 0 ? Number((confidenceSum / pathNodeIds.length).toFixed(4)) : 0
    };
  }

  /**
   * Exports the reasoning graph as a valid Mermaid flowchart for reports and documentation.
   */
  public static exportAsMermaid(nodes: ThoughtNode[], edges: ThoughtEdge[]): string {
    const sanitize = (value: string): string =>
      value.replace(/"/g, "'").replace(/[\r\n]+/g, ' ').trim();

    const lines: string[] = ['flowchart LR'];
    for (const node of nodes) {
      const id = node.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const label = sanitize(`${node.agentName}: ${node.label} [${node.status}]`);
      lines.push(`  ${id}["${label}"]`);
    }
    for (const edge of edges) {
      const src = edge.sourceId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const dst = edge.targetId.replace(/[^a-zA-Z0-9_-]/g, '_');
      lines.push(`  ${src} -->|${sanitize(edge.relation)}| ${dst}`);
    }
    return lines.join('\n');
  }
}
