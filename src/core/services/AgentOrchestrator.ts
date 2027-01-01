import type { LLMEnginePort, OrchestratorObserver } from '../ports/interfaces';
import type { ThoughtNode, ThoughtEdge, AgentRole, EdgeRelation, SLMStreamChunk } from '../domain/types';
import { GraphLayoutEngine } from './GraphLayoutEngine';

export class AgentOrchestrator {
  private llmEngine: LLMEnginePort;
  private observer: OrchestratorObserver;
  private isCancelled: boolean = false;
  private abortController: AbortController | null = null;
  private activeRunId: number = 0;

  constructor(llmEngine: LLMEnginePort, observer: OrchestratorObserver) {
    this.llmEngine = llmEngine;
    this.observer = observer;
  }

  public stop(): void {
    this.isCancelled = true;
    this.abortController?.abort();
  }

  private isRunCancelled(runId: number, signal: AbortSignal): boolean {
    return this.isCancelled || signal.aborted || this.activeRunId !== runId;
  }

  private static countTokens(text: string): number {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  public async runGoal(goal: string): Promise<void> {
    const normalizedGoal = goal.trim();
    if (!normalizedGoal) {
      throw new Error('Goal prompt cannot be empty');
    }

    // Cancel any previous in-flight run before starting a new orchestration DAG.
    this.abortController?.abort();
    const runId = ++this.activeRunId;
    this.isCancelled = false;
    const controller = new AbortController();
    this.abortController = controller;
    const signal = controller.signal;
    const startTime = performance.now();
    const nodeTokenCounts = new Map<string, { thought: number; output: number }>();

    const nodes: ThoughtNode[] = [];
    const edges: ThoughtEdge[] = [];

    const createNode = (id: string, agentName: string, role: AgentRole, label: string): ThoughtNode => {
      const node: ThoughtNode = {
        id,
        agentId: `agent-${role}`,
        agentName,
        role,
        label,
        status: 'idle',
        thought: '',
        confidence: 0,
        x: 0,
        y: 0
      };
      nodes.push(node);
      const recomputed = GraphLayoutEngine.layout(nodes, edges);
      const updatedNode = recomputed.find((n) => n.id === node.id)!;
      this.observer.onNodeAdded(updatedNode);
      return updatedNode;
    };

    const addEdge = (id: string, sourceId: string, targetId: string, relation: EdgeRelation): void => {
      const edge: ThoughtEdge = { id, sourceId, targetId, relation, animated: true };
      edges.push(edge);
      this.observer.onEdgeAdded(edge);
      const recomputed = GraphLayoutEngine.layout(nodes, edges);
      for (const updated of recomputed) {
        this.observer.onNodeUpdated(updated.id, { x: updated.x, y: updated.y });
      }
    };

    // 1. Root: Planner Agent
    if (this.isRunCancelled(runId, signal)) return;
    const rootNode = createNode('node-1', 'Architect Agent', 'planner', 'Task Decomposition & DAG Plan');
    await this.executeNode(rootNode, normalizedGoal, nodeTokenCounts, runId, signal);
    if (this.isRunCancelled(runId, signal)) return;

    // 2. Parallel Exploration: Researcher & Coder
    const researchNode = createNode('node-2', 'Knowledge Scout', 'researcher', 'State of the Art & Benchmarks');
    addEdge('edge-1-2', rootNode.id, researchNode.id, 'causes');

    const coderNode = createNode('node-3', 'Synthesis Coder', 'coder', 'Zero-Cost Abstractions & Core Logic');
    addEdge('edge-1-3', rootNode.id, coderNode.id, 'causes');

    await Promise.all([
      this.executeNode(researchNode, `Analyze performance targets for: ${normalizedGoal}`, nodeTokenCounts, runId, signal),
      this.executeNode(coderNode, `Build concrete implementation for: ${normalizedGoal}`, nodeTokenCounts, runId, signal)
    ]);
    if (this.isRunCancelled(runId, signal)) return;

    // 3. Evaluation: Critic Agent
    const criticNode = createNode('node-4', 'Invariant Auditor', 'critic', 'Formal Verification & Reflection');
    addEdge('edge-2-4', researchNode.id, criticNode.id, 'depends_on');
    addEdge('edge-3-4', coderNode.id, criticNode.id, 'evaluates');

    await this.executeNode(criticNode, `Evaluate correctness and memory safety for: ${normalizedGoal}`, nodeTokenCounts, runId, signal);
    if (this.isRunCancelled(runId, signal)) return;

    // 4. Synthesis: Master Synthesizer Agent
    const synthNode = createNode('node-5', 'Chief Synthesizer', 'synthesizer', 'Final Artifact & Consensus Assembly');
    addEdge('edge-4-5', criticNode.id, synthNode.id, 'refines');

    await this.executeNode(synthNode, `Deliver final production artifact for: ${normalizedGoal}`, nodeTokenCounts, runId, signal);
    if (this.isRunCancelled(runId, signal)) return;

    let totalTokens = 0;
    for (const counts of nodeTokenCounts.values()) {
      totalTokens += counts.thought + counts.output;
    }

    const totalDurationMs = performance.now() - startTime;
    this.observer.onExecutionCompleted({
      totalDurationMs,
      tokenCount: totalTokens
    });
  }

  private async executeNode(
    node: ThoughtNode,
    prompt: string,
    nodeTokenCounts: Map<string, { thought: number; output: number }>,
    runId: number,
    signal: AbortSignal
  ): Promise<void> {
    const nodeStartTime = performance.now();
    const counts = { thought: 0, output: 0 };
    nodeTokenCounts.set(node.id, counts);

    try {
      await this.llmEngine.generateStream(
        node.id,
        node.role,
        prompt,
        {},
        (chunk: SLMStreamChunk) => {
          if (this.isRunCancelled(runId, signal)) return;

          if (chunk.type === 'thought') {
            counts.thought = Math.max(counts.thought, AgentOrchestrator.countTokens(chunk.content));
            this.observer.onNodeUpdated(node.id, { thought: chunk.content, status: 'thinking' });
          } else if (chunk.type === 'token') {
            counts.output = Math.max(counts.output, AgentOrchestrator.countTokens(chunk.content));
            this.observer.onNodeUpdated(node.id, { output: chunk.content, status: 'executing' });
          } else if (chunk.type === 'tool_call' && chunk.toolCall) {
            const updatedTools = [...(node.toolCalls ?? []), chunk.toolCall];
            node.toolCalls = updatedTools;
            this.observer.onNodeUpdated(node.id, {
              toolCalls: updatedTools,
              status: 'executing'
            });
          } else if (chunk.type === 'status_change' && chunk.status) {
            this.observer.onNodeUpdated(node.id, { status: chunk.status });
          } else if (chunk.type === 'complete') {
            const executionTimeMs = performance.now() - nodeStartTime;
            this.observer.onNodeUpdated(node.id, {
              status: 'completed',
              confidence: chunk.confidence ?? 0.95,
              executionTimeMs: Math.round(executionTimeMs)
            });
          }
        },
        signal
      );
    } catch (err) {
      if (this.isRunCancelled(runId, signal)) return;
      const message = err instanceof Error ? err.message : 'Unknown execution failure';
      this.observer.onNodeUpdated(node.id, {
        status: 'failed',
        output: `Execution error: ${message}`,
        executionTimeMs: Math.round(performance.now() - nodeStartTime)
      });
      throw err;
    }
  }
}
