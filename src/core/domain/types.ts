/**
 * Core Domain Entities and Types for Agentic Canvas
 * Designed with Clean Architecture principles and strict typing.
 */

export type AgentRole = 'planner' | 'critic' | 'coder' | 'researcher' | 'synthesizer';

export type NodeStatus = 'idle' | 'thinking' | 'executing' | 'completed' | 'failed';

export type EdgeRelation = 'causes' | 'depends_on' | 'evaluates' | 'refines';

export interface ToolCall {
  toolName: string;
  parameters: Record<string, unknown>;
  result?: string;
  durationMs?: number;
}

export interface ThoughtNode {
  id: string;
  agentId: string;
  agentName: string;
  role: AgentRole;
  label: string;
  status: NodeStatus;
  thought: string;
  output?: string;
  confidence: number; // 0.0 to 1.0
  x: number;
  y: number;
  executionTimeMs?: number;
  toolCalls?: ToolCall[];
}

export interface ThoughtEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relation: EdgeRelation;
  animated?: boolean;
}

export interface AgentMetrics {
  totalTokensGenerated: number;
  tokensPerSecond: number;
  activeAgents: number;
  completedTasks: number;
  averageConfidence: number;
}

export interface SLMStreamChunk {
  type: 'token' | 'thought' | 'tool_call' | 'complete' | 'status_change';
  nodeId: string;
  content: string;
  status?: NodeStatus;
  confidence?: number;
  toolCall?: ToolCall;
}

export interface GoalPreset {
  id: string;
  title: string;
  description: string;
  prompt: string;
}
