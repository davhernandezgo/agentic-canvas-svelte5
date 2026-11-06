<script lang="ts">
  import { canvasStore } from '../stores/canvasStore.svelte';

  const node = $derived(canvasStore.selectedNode);
</script>

{#if node}
  <aside class="inspector-drawer">
    <div class="drawer-header">
      <div class="header-left">
        <span class="node-id-chip">{node.id}</span>
        <h3 class="node-title">{node.label}</h3>
      </div>
      <button class="close-btn" onclick={() => canvasStore.selectNode(null)}>✕</button>
    </div>

    <div class="drawer-content">
      <!-- Agent Identity & Meta -->
      <div class="meta-section">
        <div class="meta-row">
          <span class="meta-label">Assigned Agent</span>
          <span class="meta-value">{node.agentName} ({node.role})</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Status</span>
          <span class="status-chip {node.status}">{node.status.toUpperCase()}</span>
        </div>
        <div class="meta-row">
          <span class="meta-label">Confidence Score</span>
          <span class="confidence-val">{Math.round(node.confidence * 100)}%</span>
        </div>
        {#if node.executionTimeMs}
          <div class="meta-row">
            <span class="meta-label">Inference Latency</span>
            <span class="meta-value">{node.executionTimeMs} ms</span>
          </div>
        {/if}
      </div>

      <!-- Chain of Thought -->
      <div class="section-block">
        <div class="section-title">
          <span>🧠</span>
          <h4>Internal Chain-of-Thought (ReAct Loop)</h4>
        </div>
        <div class="thought-box">
          {#if node.thought}
            <pre class="code-font">{node.thought}</pre>
          {:else}
            <p class="empty-note">No reasoning tokens recorded yet.</p>
          {/if}
        </div>
      </div>

      <!-- Tool Invocations -->
      {#if node.toolCalls && node.toolCalls.length > 0}
        <div class="section-block">
          <div class="section-title">
            <span>⚙️</span>
            <h4>Deterministic Tool Invocations ({node.toolCalls.length})</h4>
          </div>
          {#each node.toolCalls as tool, i (i)}
            <div class="tool-card">
              <div class="tool-name">{tool.toolName}</div>
              <div class="tool-details">
                <span class="sublabel">Arguments:</span>
                <pre class="code-font">{JSON.stringify(tool.parameters, null, 2)}</pre>
                {#if tool.result}
                  <span class="sublabel">Execution Result:</span>
                  <div class="result-badge">{tool.result}</div>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Synthesized Artifact Output -->
      {#if node.output}
        <div class="section-block">
          <div class="section-title">
            <span>📦</span>
            <h4>Synthesized Output Artifact</h4>
          </div>
          <div class="output-box">
            <p>{node.output}</p>
          </div>
        </div>
      {/if}
    </div>
  </aside>
{/if}

<style>
  .inspector-drawer {
    width: 380px;
    height: 100%;
    background: #0f172a;
    border-left: 1px solid #1e293b;
    display: flex;
    flex-direction: column;
    color: #e2e8f0;
    box-shadow: -10px 0 30px rgba(0, 0, 0, 0.4);
    z-index: 25;
    animation: slideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes slideIn {
    from { transform: translateX(100%); }
    to { transform: translateX(0); }
  }
  .drawer-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid #1e293b;
    background: #1e293b;
  }
  .header-left {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .node-id-chip {
    font-family: ui-monospace, monospace;
    font-size: 0.7rem;
    color: #818cf8;
  }
  .node-title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
  }
  .close-btn {
    background: transparent;
    border: none;
    color: #94a3b8;
    font-size: 1.1rem;
    cursor: pointer;
    padding: 0.3rem;
  }
  .close-btn:hover {
    color: #fff;
  }
  .drawer-content {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }
  .meta-section {
    background: #1e293b;
    border-radius: 0.5rem;
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    font-size: 0.78rem;
  }
  .meta-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .meta-label {
    color: #94a3b8;
  }
  .meta-value {
    font-weight: 500;
  }
  .status-chip {
    font-size: 0.68rem;
    font-weight: 700;
    padding: 0.15rem 0.45rem;
    border-radius: 0.25rem;
  }
  .status-chip.thinking { background: #0369a1; color: #bae6fd; }
  .status-chip.executing { background: #047857; color: #a7f3d0; }
  .status-chip.completed { background: #1e3a8a; color: #bfdbfe; }
  .status-chip.idle { background: #334155; color: #cbd5e1; }
  .confidence-val {
    font-weight: 700;
    color: #a855f7;
  }
  .section-block {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .section-title {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .section-title h4 {
    margin: 0;
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #94a3b8;
  }
  .thought-box, .output-box {
    background: #090d16;
    border: 1px solid #1e293b;
    border-radius: 0.5rem;
    padding: 0.85rem;
    font-size: 0.78rem;
    line-height: 1.45;
  }
  .output-box p {
    margin: 0;
    color: #f8fafc;
  }
  .code-font {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: ui-monospace, monospace;
    color: #38bdf8;
  }
  .empty-note {
    margin: 0;
    color: #64748b;
    font-style: italic;
  }
  .tool-card {
    background: #090d16;
    border: 1px solid #334155;
    border-radius: 0.5rem;
    padding: 0.75rem;
  }
  .tool-name {
    font-size: 0.8rem;
    font-weight: 600;
    color: #34d399;
    margin-bottom: 0.4rem;
  }
  .tool-details {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.75rem;
  }
  .sublabel {
    color: #64748b;
    font-size: 0.68rem;
  }
  .result-badge {
    background: #1e293b;
    color: #e2e8f0;
    padding: 0.35rem;
    border-radius: 0.3rem;
    border-left: 3px solid #10b981;
  }
</style>
