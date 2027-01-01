import type { NodeStatus, ThoughtEdge, ThoughtNode } from '../domain/types';

export interface CriticalPathResult {
  readonly pathNodeIds: string[];
  readonly totalDurationMs: number;
  readonly averageConfidence: number;
}

export interface GraphValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface GraphExecutionSummary {
  readonly totalNodes: number;
  readonly totalEdges: number;
  readonly statusCounts: Readonly<Record<NodeStatus, number>>;
  readonly totalExecutionTimeMs: number;
  readonly criticalPathMs: number;
  readonly averageConfidence: number;
  readonly maxParallelWidth: number;
  readonly bottleneckNodeId: string | null;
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

  /**
   * Validates structural DAG invariants: unique node/edge IDs, valid endpoints,
   * and absence of self-loops or cycles.
   */
  public static validateGraph(nodes: ThoughtNode[], edges: ThoughtEdge[]): GraphValidationResult {
    const errors: string[] = [];
    const nodeIds = new Set<string>();
    for (const node of nodes) {
      if (nodeIds.has(node.id)) {
        errors.push(`Duplicate node ID "${node.id}"`);
      }
      nodeIds.add(node.id);
    }

    const edgeIds = new Set<string>();
    for (const edge of edges) {
      if (edgeIds.has(edge.id)) {
        errors.push(`Duplicate edge ID "${edge.id}"`);
      }
      edgeIds.add(edge.id);
      if (!nodeIds.has(edge.sourceId)) {
        errors.push(`Edge "${edge.id}" references missing source node "${edge.sourceId}"`);
      }
      if (!nodeIds.has(edge.targetId)) {
        errors.push(`Edge "${edge.id}" references missing target node "${edge.targetId}"`);
      }
      if (edge.sourceId === edge.targetId) {
        errors.push(`Edge "${edge.id}" creates a self-loop on "${edge.sourceId}"`);
      }
    }

    if (errors.length === 0 && this.hasCycle(nodes, edges)) {
      errors.push('Thought graph contains a cycle');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Aggregates execution telemetry across the thought DAG, including layer
   * parallelism width and the single slowest bottleneck node.
   */
  public static summarizeGraph(nodes: ThoughtNode[], edges: ThoughtEdge[]): GraphExecutionSummary {
    const statusCounts: Record<NodeStatus, number> = {
      idle: 0,
      thinking: 0,
      executing: 0,
      completed: 0,
      failed: 0
    };

    if (nodes.length === 0) {
      return {
        totalNodes: 0,
        totalEdges: edges.length,
        statusCounts,
        totalExecutionTimeMs: 0,
        criticalPathMs: 0,
        averageConfidence: 0,
        maxParallelWidth: 0,
        bottleneckNodeId: null
      };
    }

    let totalExecutionTimeMs = 0;
    let totalConfidence = 0;
    let bottleneckNodeId: string | null = null;
    let maxNodeDuration = -1;

    for (const node of nodes) {
      statusCounts[node.status] = (statusCounts[node.status] ?? 0) + 1;
      const duration = Math.max(0, node.executionTimeMs ?? 0);
      totalExecutionTimeMs += duration;
      totalConfidence += node.confidence;
      if (duration > maxNodeDuration) {
        maxNodeDuration = duration;
        bottleneckNodeId = node.id;
      }
    }

    const ordered = this.topologicalOrder(nodes, edges);
    const outgoing = new Map<string, string[]>();
    for (const node of ordered) {
      outgoing.set(node.id, []);
    }
    for (const edge of edges) {
      if (outgoing.has(edge.sourceId) && outgoing.has(edge.targetId)) {
        outgoing.get(edge.sourceId)!.push(edge.targetId);
      }
    }

    const depth = new Map<string, number>();
    const layerCounts = new Map<number, number>();
    for (const node of ordered) {
      const d = depth.get(node.id) ?? 0;
      layerCounts.set(d, (layerCounts.get(d) ?? 0) + 1);
      for (const nextId of outgoing.get(node.id) ?? []) {
        const nextDepth = Math.max(depth.get(nextId) ?? 0, d + 1);
        depth.set(nextId, nextDepth);
      }
    }

    let maxParallelWidth = 0;
    for (const count of layerCounts.values()) {
      if (count > maxParallelWidth) {
        maxParallelWidth = count;
      }
    }

    const criticalPath = this.computeCriticalPath(nodes, edges);

    return {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      statusCounts,
      totalExecutionTimeMs,
      criticalPathMs: criticalPath.totalDurationMs,
      averageConfidence: Number((totalConfidence / nodes.length).toFixed(4)),
      maxParallelWidth,
      bottleneckNodeId
    };
  }
}
