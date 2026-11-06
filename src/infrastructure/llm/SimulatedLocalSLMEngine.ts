import type { LLMEnginePort } from '../../core/ports/interfaces';
import type { AgentRole, SLMStreamChunk, ToolCall } from '../../core/domain/types';

export class SimulatedLocalSLMEngine implements LLMEnginePort {
  private readonly tokenDelayMs: number;

  constructor(tokenDelayMs: number = 30) {
    this.tokenDelayMs = tokenDelayMs;
  }

  public isReady(): boolean {
    return true;
  }

  public getEngineName(): string {
    return 'In-Browser Local SLM (SmolLM-360M / WebGPU)';
  }

  public async generateStream(
    nodeId: string,
    role: AgentRole,
    prompt: string,
    _context: Record<string, unknown>,
    onChunk: (chunk: SLMStreamChunk) => void
  ): Promise<{ thought: string; output: string; confidence: number }> {
    const template = this.getReasoningTemplate(role, prompt);

    // 1. Stream Thought
    onChunk({
      type: 'status_change',
      nodeId,
      content: '',
      status: 'thinking'
    });

    const thoughtTokens = template.thought.split(' ');
    let currentThought = '';
    for (const token of thoughtTokens) {
      currentThought += (currentThought ? ' ' : '') + token;
      onChunk({
        type: 'thought',
        nodeId,
        content: currentThought
      });
      if (this.tokenDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.tokenDelayMs));
      }
    }

    // 2. Stream Tool Call if present
    if (template.toolCall) {
      onChunk({
        type: 'status_change',
        nodeId,
        content: '',
        status: 'executing'
      });
      onChunk({
        type: 'tool_call',
        nodeId,
        content: `Executing ${template.toolCall.toolName}`,
        toolCall: template.toolCall
      });
      if (this.tokenDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.tokenDelayMs * 3));
      }
    }

    // 3. Stream Output
    const outputTokens = template.output.split(' ');
    let currentOutput = '';
    for (const token of outputTokens) {
      currentOutput += (currentOutput ? ' ' : '') + token;
      onChunk({
        type: 'token',
        nodeId,
        content: currentOutput
      });
      if (this.tokenDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.tokenDelayMs));
      }
    }

    // 4. Complete
    onChunk({
      type: 'complete',
      nodeId,
      content: currentOutput,
      status: 'completed',
      confidence: template.confidence
    });

    return {
      thought: template.thought,
      output: template.output,
      confidence: template.confidence
    };
  }

  private getReasoningTemplate(
    role: AgentRole,
    prompt: string
  ): { thought: string; output: string; confidence: number; toolCall?: ToolCall } {
    switch (role) {
      case 'planner':
        return {
          thought: `[Decomposition Phase] Analyzing user objective: "${prompt}". Identifying prerequisite domain boundaries, critical dependencies, and atomic sub-tasks.`,
          output: `Strategy defined: Generated hierarchical execution graph with 4 verified sub-tasks prioritizing parallel execution and safety gates.`,
          confidence: 0.96
        };

      case 'researcher':
        return {
          thought: `[Exploration Phase] Scanning knowledge base for architectural trade-offs, state synchronization protocols, and benchmark standards.`,
          output: `Retrieved optimal specifications: Memory overhead < 24MB, event latency < 4ms, zero re-render overhead with fine-grained reactivity.`,
          confidence: 0.92,
          toolCall: {
            toolName: 'knowledge_retriever',
            parameters: { query: prompt, topK: 3 },
            result: 'Matched 3 relevant whitepapers with 0.89 cosine similarity',
            durationMs: 45
          }
        };

      case 'coder':
        return {
          thought: `[Synthesis Phase] Implementing reactive primitives, typed contracts, and zero-allocation pipelines. Ensuring idiomatic TypeScript and memory safety.`,
          output: `Successfully compiled reactive controller with state isolation and self-healing error boundary listeners.`,
          confidence: 0.98,
          toolCall: {
            toolName: 'code_sandbox_eval',
            parameters: { target: 'runtime/controller.ts', strict: true },
            result: 'Typecheck Passed: 0 errors, 100% type coverage',
            durationMs: 72
          }
        };

      case 'critic':
        return {
          thought: `[Evaluation Phase] Auditing execution path for potential race conditions, memory leaks, and logic hallucinations against formal constraints.`,
          output: `Invariant audit verified: No dangling listeners, clean thread termination confirmed, confidence score meets acceptance criteria.`,
          confidence: 0.94
        };

      case 'synthesizer':
      default:
        return {
          thought: `[Consolidation Phase] Aggregating multi-agent outputs, validating consensus across reasoning branches, and preparing final telemetry digest.`,
          output: `Goal successfully completed! All 5 autonomous agent branches achieved consensus with high confidence score and zero anomalies detected.`,
          confidence: 0.99
        };
    }
  }
}
