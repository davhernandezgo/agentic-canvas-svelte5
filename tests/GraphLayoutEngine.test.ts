import { describe, it, expect } from 'vitest';
import { GraphLayoutEngine } from '../src/core/services/GraphLayoutEngine';
import type { ThoughtNode, ThoughtEdge } from '../src/core/domain/types';

describe('GraphLayoutEngine', () => {
  it('returns empty array when no nodes are provided', () => {
    const result = GraphLayoutEngine.layout([], []);
    expect(result).toEqual([]);
  });

  it('assigns initial position for a single root node', () => {
    const nodes: ThoughtNode[] = [
      {
        id: 'node-1',
        agentId: 'agent-planner',
        agentName: 'Planner',
        role: 'planner',
        label: 'Root Node',
        status: 'idle',
        thought: '',
        confidence: 0.9,
        x: 0,
        y: 0
      }
    ];

    const result = GraphLayoutEngine.layout(nodes, []);
    expect(result).toHaveLength(1);
    expect(result[0].x).toBe(80);
    expect(result[0].y).toBeGreaterThanOrEqual(80);
  });

  it('correctly layers hierarchical dependencies across multiple layers', () => {
    const nodes: ThoughtNode[] = [
      {
        id: 'n1',
        agentId: 'a1',
        agentName: 'Architect',
        role: 'planner',
        label: 'Step 1',
        status: 'completed',
        thought: '',
        confidence: 0.95,
        x: 0,
        y: 0
      },
      {
        id: 'n2',
        agentId: 'a2',
        agentName: 'Engineer',
        role: 'coder',
        label: 'Step 2',
        status: 'idle',
        thought: '',
        confidence: 0.8,
        x: 0,
        y: 0
      },
      {
        id: 'n3',
        agentId: 'a3',
        agentName: 'Auditor',
        role: 'critic',
        label: 'Step 3',
        status: 'idle',
        thought: '',
        confidence: 0.85,
        x: 0,
        y: 0
      }
    ];

    const edges: ThoughtEdge[] = [
      { id: 'e1', sourceId: 'n1', targetId: 'n2', relation: 'causes' },
      { id: 'e2', sourceId: 'n2', targetId: 'n3', relation: 'evaluates' }
    ];

    const layout = GraphLayoutEngine.layout(nodes, edges);

    const n1 = layout.find((n) => n.id === 'n1')!;
    const n2 = layout.find((n) => n.id === 'n2')!;
    const n3 = layout.find((n) => n.id === 'n3')!;

    // Layer 0 < Layer 1 < Layer 2 in X coordinates
    expect(n1.x).toBeLessThan(n2.x);
    expect(n2.x).toBeLessThan(n3.x);
  });
});
