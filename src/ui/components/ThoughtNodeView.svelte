<script lang="ts">
  import type { ThoughtNode } from '../../core/domain/types';

  // Svelte 5 $props rune
  interface Props {
    node: ThoughtNode;
    isSelected?: boolean;
    onSelect: (id: string) => void;
  }

  let { node, isSelected = false, onSelect }: Props = $props();

  function getRoleBadge(role: string) {
    switch (role) {
      case 'planner':
        return { label: 'Architect', bg: '#4f46e5', icon: '🏛️' };
      case 'researcher':
        return { label: 'Researcher', bg: '#0284c7', icon: '🔍' };
      case 'coder':
        return { label: 'Engineer', bg: '#16a34a', icon: '⚙️' };
      case 'critic':
        return { label: 'Auditor', bg: '#d97706', icon: '🛡️' };
      case 'synthesizer':
      default:
        return { label: 'Synthesizer', bg: '#9333ea', icon: '✨' };
    }
  }

  const roleInfo = $derived(getRoleBadge(node.role));
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="node-card {node.status} {isSelected ? 'selected' : ''}"
  style="left: {node.x}px; top: {node.y}px;"
  onclick={() => onSelect(node.id)}
>
  <div class="node-header">
    <div class="role-pill" style="background: {roleInfo.bg};">
      <span>{roleInfo.icon}</span>
      <span>{roleInfo.label}</span>
    </div>
    <div class="status-indicator {node.status}">
      {#if node.status === 'thinking'}
        <span class="spinner"></span>
      {:else if node.status === 'executing'}
        <span class="pulse-tool">⚙️</span>
      {:else if node.status === 'completed'}
        <span>✓</span>
      {:else}
        <span>•</span>
      {/if}
    </div>
  </div>

  <div class="node-title">{node.label}</div>

  <div class="thought-stream">
    {#if node.thought}
      <p class="thought-text">{node.thought}</p>
    {:else}
      <p class="placeholder-text">Awaiting execution...</p>
    {/if}
  </div>

  {#if node.status === 'completed'}
    <div class="node-footer">
      <span class="confidence-tag">Confidence: {Math.round(node.confidence * 100)}%</span>
      {#if node.executionTimeMs}
        <span class="latency-tag">{node.executionTimeMs}ms</span>
      {/if}
    </div>
  {/if}
</div>

<style>
  .node-card {
    position: absolute;
    width: 260px;
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 0.75rem;
    padding: 0.85rem;
    color: #f1f5f9;
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
    cursor: pointer;
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s, border-color 0.2s;
    user-select: none;
    z-index: 10;
  }
  .node-card:hover {
    transform: translateY(-2px);
    border-color: #64748b;
  }
  .node-card.selected {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.5), 0 12px 30px rgba(0, 0, 0, 0.5);
  }
  .node-card.thinking {
    border-color: #38bdf8;
    box-shadow: 0 0 15px rgba(56, 189, 248, 0.25);
  }
  .node-card.executing {
    border-color: #10b981;
    box-shadow: 0 0 15px rgba(16, 185, 129, 0.25);
  }
  .node-card.completed {
    border-color: #475569;
  }
  .node-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
  }
  .role-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.7rem;
    font-weight: 600;
    color: #fff;
    padding: 0.15rem 0.5rem;
    border-radius: 0.35rem;
  }
  .status-indicator {
    font-size: 0.75rem;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
  }
  .status-indicator.thinking {
    color: #38bdf8;
  }
  .status-indicator.executing {
    color: #10b981;
  }
  .status-indicator.completed {
    background: #065f46;
    color: #34d399;
  }
  .spinner {
    width: 10px;
    height: 10px;
    border: 2px solid #38bdf8;
    border-top-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  .node-title {
    font-size: 0.82rem;
    font-weight: 600;
    color: #e2e8f0;
    margin-bottom: 0.4rem;
    line-height: 1.25;
  }
  .thought-stream {
    background: #0f172a;
    border-radius: 0.4rem;
    padding: 0.5rem;
    max-height: 65px;
    overflow: hidden;
    font-family: ui-monospace, monospace;
    font-size: 0.7rem;
    color: #94a3b8;
  }
  .thought-text {
    margin: 0;
    line-height: 1.35;
    word-break: break-word;
  }
  .placeholder-text {
    margin: 0;
    color: #475569;
    font-style: italic;
  }
  .node-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 0.5rem;
    font-size: 0.68rem;
  }
  .confidence-tag {
    color: #818cf8;
    font-weight: 600;
  }
  .latency-tag {
    color: #64748b;
  }
</style>
