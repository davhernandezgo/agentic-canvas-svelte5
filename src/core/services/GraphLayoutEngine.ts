import type { ThoughtNode, ThoughtEdge } from '../domain/types';

export class GraphLayoutEngine {
  private static readonly LAYER_X_SPACING = 320;
  private static readonly NODE_Y_SPACING = 160;
  private static readonly INITIAL_X = 80;
  private static readonly INITIAL_Y = 120;

  /**
   * Automatically computes hierarchical coordinates for DAG nodes.
   * Uses longest-path layering bounded by `nodes.length - 1` so cyclic
   * refinement edges never trigger infinite traversal.
   */
  public static layout(nodes: ThoughtNode[], edges: ThoughtEdge[]): ThoughtNode[] {
    if (nodes.length === 0) return [];

    const incoming = new Map<string, string[]>();
    const outgoing = new Map<string, string[]>();

    for (const node of nodes) {
      incoming.set(node.id, []);
      outgoing.set(node.id, []);
    }

    for (const edge of edges) {
      if (edge.sourceId === edge.targetId) continue;
      if (outgoing.has(edge.sourceId) && incoming.has(edge.targetId)) {
        outgoing.get(edge.sourceId)!.push(edge.targetId);
        incoming.get(edge.targetId)!.push(edge.sourceId);
      }
    }

    const layers = new Map<string, number>();
    const queue: { id: string; depth: number }[] = [];
    const maxLayer = Math.max(0, nodes.length - 1);

    // Seed root nodes (in-degree == 0)
    for (const node of nodes) {
      if ((incoming.get(node.id) || []).length === 0) {
        layers.set(node.id, 0);
        queue.push({ id: node.id, depth: 0 });
      }
    }

    // If cyclic or no roots, seed first node so disconnected/cyclic components still lay out
    if (queue.length === 0) {
      layers.set(nodes[0].id, 0);
      queue.push({ id: nodes[0].id, depth: 0 });
    }

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      if (depth >= maxLayer) continue;

      const children = outgoing.get(id) || [];
      for (const childId of children) {
        const nextDepth = depth + 1;
        const currentDepth = layers.get(childId) ?? -1;
        if (nextDepth > currentDepth && nextDepth <= maxLayer) {
          layers.set(childId, nextDepth);
          queue.push({ id: childId, depth: nextDepth });
        }
      }
    }

    // Handle any isolated cyclic subgraphs that were unreachable from roots
    for (const node of nodes) {
      if (!layers.has(node.id)) {
        layers.set(node.id, 0);
      }
    }

    // Group nodes by layer in deterministic ascending layer order
    const layerBuckets = new Map<number, ThoughtNode[]>();
    for (const node of nodes) {
      const layer = layers.get(node.id) ?? 0;
      if (!layerBuckets.has(layer)) {
        layerBuckets.set(layer, []);
      }
      layerBuckets.get(layer)!.push(node);
    }

    const sortedLayers = Array.from(layerBuckets.keys()).sort((a, b) => a - b);
    const updatedNodes: ThoughtNode[] = [];
    for (const layerIndex of sortedLayers) {
      const layerNodes = layerBuckets.get(layerIndex)!;
      const x = this.INITIAL_X + layerIndex * this.LAYER_X_SPACING;
      const totalHeight = (layerNodes.length - 1) * this.NODE_Y_SPACING;
      const startY = Math.max(80, this.INITIAL_Y + 180 - totalHeight / 2);

      layerNodes.forEach((node, index) => {
        const y = startY + index * this.NODE_Y_SPACING;
        updatedNodes.push({
          ...node,
          x,
          y
        });
      });
    }

    return updatedNodes;
  }
}
