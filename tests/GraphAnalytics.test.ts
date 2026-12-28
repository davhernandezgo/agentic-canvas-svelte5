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
});
