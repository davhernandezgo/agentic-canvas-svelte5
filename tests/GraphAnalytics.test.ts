import { describe, it, expect } from 'vitest';
import { GraphAnalytics } from '../src/core/services/GraphAnalytics';
import type { ThoughtEdge, ThoughtNode } from '../src/core/domain/types';

function makeNode(id: string, executionTimeMs: number, confidence = 0.9): ThoughtNode {
  return {
    id,
    agentId: `agent-${id}`,
    agentName: `Agent ${id}`,
    role: 'planner',
    label: `Step ${id}`,
    status: 'completed',
    thought: '',
    confidence,
    x: 0,
    y: 0,
    executionTimeMs
  };
}

describe('GraphAnalytics', () => {
  it('computes topological order and critical path across branching DAG', () => {
    const nodes: ThoughtNode[] = [
      makeNode('n1', 20, 0.95),
      makeNode('n2', 45, 0.9),
      makeNode('n3', 120, 0.98),
      makeNode('n4', 30, 0.94)
    ];
    const edges: ThoughtEdge[] = [
      { id: 'e12', sourceId: 'n1', targetId: 'n2', relation: 'causes' },
      { id: 'e13', sourceId: 'n1', targetId: 'n3', relation: 'causes' },
      { id: 'e24', sourceId: 'n2', targetId: 'n4', relation: 'depends_on' },
      { id: 'e34', sourceId: 'n3', targetId: 'n4', relation: 'evaluates' }
    ];

    const orderedIds = GraphAnalytics.topologicalOrder(nodes, edges).map((n) => n.id);
    expect(orderedIds[0]).toBe('n1');
    expect(orderedIds[3]).toBe('n4');
    expect(GraphAnalytics.hasCycle(nodes, edges)).toBe(false);

    const cp = GraphAnalytics.computeCriticalPath(nodes, edges);
    expect(cp.pathNodeIds).toEqual(['n1', 'n3', 'n4']);
    expect(cp.totalDurationMs).toBe(170);
    expect(cp.averageConfidence).toBeCloseTo((0.95 + 0.98 + 0.94) / 3, 4);
  });

  it('detects cycles and self-loops deterministically', () => {
    const nodes = [makeNode('a', 10), makeNode('b', 10)];
    const cyclicEdges: ThoughtEdge[] = [
      { id: 'e1', sourceId: 'a', targetId: 'b', relation: 'causes' },
      { id: 'e2', sourceId: 'b', targetId: 'a', relation: 'refines' }
    ];

    expect(GraphAnalytics.hasCycle(nodes, cyclicEdges)).toBe(true);
    expect(() => GraphAnalytics.topologicalOrder(nodes, cyclicEdges)).toThrow(/cycle/i);

    const selfLoop: ThoughtEdge[] = [{ id: 'self', sourceId: 'a', targetId: 'a', relation: 'refines' }];
    expect(GraphAnalytics.hasCycle(nodes, selfLoop)).toBe(true);
  });

  it('exports a valid sanitized Mermaid flowchart', () => {
    const nodes = [makeNode('node-1', 15)];
    nodes[0].label = 'Plan "DAG"\nStep';
    const edges: ThoughtEdge[] = [];

    const mermaid = GraphAnalytics.exportAsMermaid(nodes, edges);
    expect(mermaid).toContain('flowchart LR');
    expect(mermaid).toContain('node-1["Agent node-1: Plan \'DAG\' Step [completed]"]');
  });

  it('validates DAG invariants and detects duplicate IDs and dangling edges', () => {
    const nodes = [makeNode('n1', 10), makeNode('n2', 20)];
    const validEdges: ThoughtEdge[] = [
      { id: 'e12', sourceId: 'n1', targetId: 'n2', relation: 'causes' }
    ];
    expect(GraphAnalytics.validateGraph(nodes, validEdges)).toEqual({
      valid: true,
      errors: []
    });

    const invalidResult = GraphAnalytics.validateGraph(
      [makeNode('n1', 10), makeNode('n1', 15)],
      [
        { id: 'e1', sourceId: 'n1', targetId: 'missing', relation: 'causes' },
        { id: 'e1', sourceId: 'n1', targetId: 'n1', relation: 'refines' }
      ]
    );
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('summarizes parallel layer width, bottleneck node, and empty graphs', () => {
    const emptySummary = GraphAnalytics.summarizeGraph([], []);
    expect(emptySummary.totalNodes).toBe(0);
    expect(emptySummary.bottleneckNodeId).toBeNull();
    expect(emptySummary.maxParallelWidth).toBe(0);

    const nodes: ThoughtNode[] = [
      makeNode('n1', 20, 0.9),
      makeNode('n2', 45, 0.85),
      makeNode('n3', 120, 0.95),
      makeNode('n4', 30, 0.9)
    ];
    nodes[3].status = 'failed';
    const edges: ThoughtEdge[] = [
      { id: 'e12', sourceId: 'n1', targetId: 'n2', relation: 'causes' },
      { id: 'e13', sourceId: 'n1', targetId: 'n3', relation: 'causes' },
      { id: 'e24', sourceId: 'n2', targetId: 'n4', relation: 'depends_on' },
      { id: 'e34', sourceId: 'n3', targetId: 'n4', relation: 'evaluates' }
    ];

    const summary = GraphAnalytics.summarizeGraph(nodes, edges);
    expect(summary.totalNodes).toBe(4);
    expect(summary.totalEdges).toBe(4);
    expect(summary.maxParallelWidth).toBe(2);
    expect(summary.bottleneckNodeId).toBe('n3');
    expect(summary.criticalPathMs).toBe(170);
    expect(summary.totalExecutionTimeMs).toBe(215);
    expect(summary.statusCounts.completed).toBe(3);
    expect(summary.statusCounts.failed).toBe(1);
  });
});
