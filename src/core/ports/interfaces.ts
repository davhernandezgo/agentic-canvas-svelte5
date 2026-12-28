import type { ThoughtNode, ThoughtEdge, SLMStreamChunk, AgentRole } from '../domain/types';

export interface LLMEnginePort {
  /**
   * Generates a streaming reasoning response token by token
   */
  generateStream(
    nodeId: string,
    role: AgentRole,
    prompt: string,
    context: Record<string, unknown>,
    onChunk: (chunk: SLMStreamChunk) => void,
    signal?: AbortSignal
  ): Promise<{ thought: string; output: string; confidence: number }>;

  isReady(): boolean;
  getEngineName(): string;
}

export interface OrchestratorObserver {
  onNodeAdded(node: ThoughtNode): void;
  onNodeUpdated(nodeId: string, partial: Partial<ThoughtNode>): void;
  onEdgeAdded(edge: ThoughtEdge): void;
  onExecutionCompleted(metrics: { totalDurationMs: number; tokenCount: number }): void;
}
