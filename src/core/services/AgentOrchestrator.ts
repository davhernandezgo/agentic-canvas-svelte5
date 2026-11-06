import type { LLMEnginePort, OrchestratorObserver } from '../ports/interfaces';
import type { ThoughtNode, ThoughtEdge, AgentRole, SLMStreamChunk } from '../domain/types';
import { GraphLayoutEngine } from './GraphLayoutEngine';

export class AgentOrchestrator {
  private llmEngine: LLMEnginePort;
  private observer: OrchestratorObserver;
  private isCancelled: boolean = false;

  constructor(llmEngine: LLMEnginePort, observer: OrchestratorObserver) {
    this.llmEngine = llmEngine;
    this.observer = observer;
  }

  public stop(): void {
    this.isCancelled = true;
  }

  public async runGoal(goal: string): Promise<void> {
    this.isCancelled = false;
    const startTime = performance.now();
    let totalTokens = 0;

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

    const addEdge = (id: string, sourceId: string, targetId: string, relation: any): void => {
      const edge: ThoughtEdge = { id, sourceId, targetId, relation, animated: true };
      edges.push(edge);
      this.observer.onEdgeAdded(edge);
      // Re-layout when edges change
      const recomputed = GraphLayoutEngine.layout(nodes, edges);
      for (const updated of recomputed) {
        this.observer.onNodeUpdated(updated.id, { x: updated.x, y: updated.y });
      }
    };

    // 1. Root: Planner Agent
    const rootNode = createNode('node-1', 'Architect Agent', 'planner', 'Task Decomposition & DAG Plan');
    if (this.isCancelled) return;

    await this.executeNode(rootNode, goal);
    totalTokens += 85;

    // 2. Parallel Exploration: Researcher & Coder
    const researchNode = createNode('node-2', 'Knowledge Scout', 'researcher', 'State of the Art & Benchmarks');
    addEdge('edge-1-2', rootNode.id, researchNode.id, 'causes');

    const coderNode = createNode('node-3', 'Synthesis Coder', 'coder', 'Zero-Cost Abstractions & Core Logic');
    addEdge('edge-1-3', rootNode.id, coderNode.id, 'causes');

    if (this.isCancelled) return;
    await Promise.all([
      this.executeNode(researchNode, `Analyze performance targets for: ${goal}`),
      this.executeNode(coderNode, `Build concrete implementation for: ${goal}`)
    ]);
    totalTokens += 190;

    // 3. Evaluation: Critic Agent
    const criticNode = createNode('node-4', 'Invariant Auditor', 'critic', 'Formal Verification & Reflection');
    addEdge('edge-2-4', researchNode.id, criticNode.id, 'depends_on');
    addEdge('edge-3-4', coderNode.id, criticNode.id, 'evaluates');

    if (this.isCancelled) return;
    await this.executeNode(criticNode, `Evaluate correctness and memory safety for: ${goal}`);
    totalTokens += 110;

    // 4. Synthesis: Master Synthesizer Agent
    const synthNode = createNode('node-5', 'Chief Synthesizer', 'synthesizer', 'Final Artifact & Consensus Assembly');
    addEdge('edge-4-5', criticNode.id, synthNode.id, 'refines');

    if (this.isCancelled) return;
    await this.executeNode(synthNode, `Deliver final production artifact for: ${goal}`);
    totalTokens += 140;

    const totalDurationMs = performance.now() - startTime;
    this.observer.onExecutionCompleted({
      totalDurationMs,
      tokenCount: totalTokens
    });
  }

  private async executeNode(node: ThoughtNode, prompt: string): Promise<void> {
    const nodeStartTime = performance.now();

    await this.llmEngine.generateStream(
      node.id,
      node.role,
      prompt,
      {},
      (chunk: SLMStreamChunk) => {
        if (this.isCancelled) return;

        if (chunk.type === 'thought') {
          this.observer.onNodeUpdated(node.id, { thought: chunk.content, status: 'thinking' });
        } else if (chunk.type === 'token') {
          this.observer.onNodeUpdated(node.id, { output: chunk.content, status: 'executing' });
        } else if (chunk.type === 'tool_call' && chunk.toolCall) {
          const currentTools = node.toolCalls || [];
          this.observer.onNodeUpdated(node.id, {
            toolCalls: [...currentTools, chunk.toolCall],
            status: 'executing'
          });
        } else if (chunk.type === 'status_change' && chunk.status) {
          this.observer.onNodeUpdated(node.id, { status: chunk.status });
        } else if (chunk.type === 'complete') {
          const executionTimeMs = performance.now() - nodeStartTime;
          this.observer.onNodeUpdated(node.id, {
            status: 'completed',
            confidence: chunk.confidence || 0.95,
            executionTimeMs: Math.round(executionTimeMs)
          });
        }
      }
    );
  }
}
