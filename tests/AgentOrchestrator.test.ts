import { describe, it, expect, vi } from 'vitest';
import { AgentOrchestrator } from '../src/core/services/AgentOrchestrator';
import { SimulatedLocalSLMEngine } from '../src/infrastructure/llm/SimulatedLocalSLMEngine';
import type { ThoughtNode, ThoughtEdge } from '../src/core/domain/types';

describe('AgentOrchestrator', () => {
  it('executes full multi-agent cycle and notifies observer', async () => {
    const engine = new SimulatedLocalSLMEngine(0);
    const nodes: ThoughtNode[] = [];
    const edges: ThoughtEdge[] = [];
    let completionReceived = false;

    const orchestrator = new AgentOrchestrator(engine, {
      onNodeAdded: (node) => nodes.push(node),
      onNodeUpdated: (nodeId, partial) => {
        const idx = nodes.findIndex((n) => n.id === nodeId);
        if (idx !== -1) {
          nodes[idx] = { ...nodes[idx], ...partial };
        }
      },
      onEdgeAdded: (edge) => edges.push(edge),
      onExecutionCompleted: (metrics) => {
        completionReceived = true;
        expect(metrics.tokenCount).toBeGreaterThan(0);
      }
    });

    await orchestrator.runGoal('Implement resilient message queue');

    // 5 agents in the pipeline: Planner, Researcher, Coder, Critic, Synthesizer
    expect(nodes).toHaveLength(5);
    expect(edges.length).toBeGreaterThanOrEqual(4);
    expect(completionReceived).toBe(true);

    const completedNodes = nodes.filter((n) => n.status === 'completed');
    expect(completedNodes).toHaveLength(5);
  });

  it('stops execution gracefully when cancelled', async () => {
    const engine = new SimulatedLocalSLMEngine(50);
    const nodes: ThoughtNode[] = [];

    const orchestrator = new AgentOrchestrator(engine, {
      onNodeAdded: (node) => nodes.push(node),
      onNodeUpdated: () => {},
      onEdgeAdded: () => {},
      onExecutionCompleted: () => {}
    });

    const promise = orchestrator.runGoal('Test cancellation');
    orchestrator.stop();
    await promise;

    // Should stop before expanding full 5-node graph
    expect(nodes.length).toBeLessThan(5);
  });
});
