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

  it('accumulates multiple tool calls per node without overwriting previous calls', async () => {
    const nodes: ThoughtNode[] = [];
    let reportedTokens = 0;

    const multiToolEngine = {
      isReady: () => true,
      getEngineName: () => 'MockMultiToolSLM',
      generateStream: async (
        nodeId: string,
        _role: unknown,
        _prompt: string,
        _ctx: Record<string, unknown>,
        onChunk: (chunk: any) => void
      ) => {
        onChunk({ type: 'thought', nodeId, content: 'Inspecting state graph' });
        onChunk({
          type: 'tool_call',
          nodeId,
          content: 'Tool 1',
          toolCall: { toolName: 'ast_scanner', parameters: { file: 'a.ts' }, durationMs: 12 }
        });
        onChunk({
          type: 'tool_call',
          nodeId,
          content: 'Tool 2',
          toolCall: { toolName: 'invariant_checker', parameters: { strict: true }, durationMs: 18 }
        });
        onChunk({ type: 'token', nodeId, content: 'Verified output summary' });
        onChunk({ type: 'complete', nodeId, content: 'Verified output summary', confidence: 0.97 });
        return { thought: 'Inspecting state graph', output: 'Verified output summary', confidence: 0.97 };
      }
    };

    const orchestrator = new AgentOrchestrator(multiToolEngine as any, {
      onNodeAdded: (node) => nodes.push(node),
      onNodeUpdated: (nodeId, partial) => {
        const idx = nodes.findIndex((n) => n.id === nodeId);
        if (idx !== -1) {
          nodes[idx] = { ...nodes[idx], ...partial };
        }
      },
      onEdgeAdded: () => {},
      onExecutionCompleted: (metrics) => {
        reportedTokens = metrics.tokenCount;
      }
    });

    await orchestrator.runGoal('Verify multi-tool persistence');

    expect(nodes[0].toolCalls).toHaveLength(2);
    expect(nodes[0].toolCalls?.map((t) => t.toolName)).toEqual(['ast_scanner', 'invariant_checker']);
    // 5 nodes * (3 thought words + 3 output words) = 30 exact streamed tokens
    expect(reportedTokens).toBe(30);
  });

  it('propagates AbortSignal on stop() and marks node failed when LLM engine rejects', async () => {
    const nodes: ThoughtNode[] = [];
    let receivedSignal: AbortSignal | undefined;

    const abortAwareEngine = {
      isReady: () => true,
      getEngineName: () => 'AbortAwareSLM',
      generateStream: vi.fn(
        async (
          _nodeId: string,
          _role: unknown,
          _prompt: string,
          _ctx: Record<string, unknown>,
          _onChunk: (chunk: any) => void,
          signal?: AbortSignal
        ) => {
          receivedSignal = signal;
          throw new Error('WebGPU device lost');
        }
      )
    };

    const orchestrator = new AgentOrchestrator(abortAwareEngine as any, {
      onNodeAdded: (node) => nodes.push(node),
      onNodeUpdated: (nodeId, partial) => {
        const idx = nodes.findIndex((n) => n.id === nodeId);
        if (idx !== -1) {
          nodes[idx] = { ...nodes[idx], ...partial };
        }
      },
      onEdgeAdded: () => {},
      onExecutionCompleted: () => {}
    });

    await expect(orchestrator.runGoal('Trigger GPU failure')).rejects.toThrow('WebGPU device lost');
    expect(receivedSignal).toBeDefined();
    expect(receivedSignal?.aborted).toBe(false);
    expect(nodes[0].status).toBe('failed');
    expect(nodes[0].output).toContain('WebGPU device lost');

    orchestrator.stop();
    expect(receivedSignal?.aborted).toBe(true);
  });

  it('rejects empty or whitespace-only goals before creating nodes', async () => {
    const engine = new SimulatedLocalSLMEngine(0);
    const nodes: ThoughtNode[] = [];
    const orchestrator = new AgentOrchestrator(engine, {
      onNodeAdded: (node) => nodes.push(node),
      onNodeUpdated: () => {},
      onEdgeAdded: () => {},
      onExecutionCompleted: () => {}
    });

    await expect(orchestrator.runGoal('   ')).rejects.toThrow(/cannot be empty/i);
    expect(nodes).toHaveLength(0);
  });

  it('aborts an active run when a newer runGoal starts concurrently', async () => {
    const signals: AbortSignal[] = [];
    const addedNodeLabels: string[] = [];
    let completedCount = 0;

    const slowEngine = {
      isReady: () => true,
      getEngineName: () => 'SlowConcurrentSLM',
      generateStream: async (
        nodeId: string,
        _role: unknown,
        prompt: string,
        _ctx: Record<string, unknown>,
        onChunk: (chunk: any) => void,
        signal?: AbortSignal
      ) => {
        if (signal) signals.push(signal);
        await new Promise((resolve) => setTimeout(resolve, 25));
        if (signal?.aborted) {
          return { thought: '', output: '', confidence: 0 };
        }
        onChunk({ type: 'thought', nodeId, content: `Thinking on ${prompt}` });
        onChunk({ type: 'token', nodeId, content: `Result for ${prompt}` });
        onChunk({ type: 'complete', nodeId, content: `Result for ${prompt}`, confidence: 0.96 });
        return { thought: 'ok', output: 'ok', confidence: 0.96 };
      }
    };

    const orchestrator = new AgentOrchestrator(slowEngine as any, {
      onNodeAdded: (node) => addedNodeLabels.push(node.label),
      onNodeUpdated: () => {},
      onEdgeAdded: () => {},
      onExecutionCompleted: () => {
        completedCount++;
      }
    });

    const firstRun = orchestrator.runGoal('First superseded goal');
    await new Promise((resolve) => setTimeout(resolve, 5));
    const secondRun = orchestrator.runGoal('Second active goal');

    await Promise.all([firstRun, secondRun]);

    expect(signals[0]?.aborted).toBe(true);
    expect(completedCount).toBe(1);
    expect(addedNodeLabels.length).toBeGreaterThanOrEqual(5);
  });
});
