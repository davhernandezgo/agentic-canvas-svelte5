import { describe, it, expect } from 'vitest';
import { SimulatedLocalSLMEngine } from '../src/infrastructure/llm/SimulatedLocalSLMEngine';
import type { SLMStreamChunk } from '../src/core/domain/types';

describe('SimulatedLocalSLMEngine', () => {
  it('identifies as an in-browser local engine', () => {
    const engine = new SimulatedLocalSLMEngine(0);
    expect(engine.isReady()).toBe(true);
    expect(engine.getEngineName()).toContain('Local SLM');
  });

  it('streams thought, tools, and outputs correctly', async () => {
    const engine = new SimulatedLocalSLMEngine(0); // 0ms delay for fast test execution
    const chunks: SLMStreamChunk[] = [];

    const result = await engine.generateStream(
      'test-node',
      'coder',
      'Optimize state store',
      {},
      (chunk) => chunks.push(chunk)
    );

    expect(result.thought).toBeTruthy();
    expect(result.output).toBeTruthy();
    expect(result.confidence).toBeGreaterThan(0.9);

    const thoughtChunks = chunks.filter((c) => c.type === 'thought');
    const completeChunks = chunks.filter((c) => c.type === 'complete');
    const toolChunks = chunks.filter((c) => c.type === 'tool_call');

    expect(thoughtChunks.length).toBeGreaterThan(0);
    expect(completeChunks).toHaveLength(1);
    expect(toolChunks.length).toBeGreaterThan(0);
    expect(toolChunks[0].toolCall?.toolName).toBe('code_sandbox_eval');
  });
});
