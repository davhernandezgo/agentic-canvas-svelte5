<script lang="ts">
  import { canvasStore } from '../stores/canvasStore.svelte';
</script>

<header class="navbar">
  <div class="brand">
    <div class="logo-badge">
      <span class="icon">⚡</span>
    </div>
    <div>
      <div class="title-row">
        <h1 class="brand-title">Agentic Canvas</h1>
        <span class="version-tag">Svelte 5 Runes</span>
      </div>
      <p class="brand-subtitle">Autonomous Multi-Agent DAG & In-Browser Local SLM</p>
    </div>
  </div>

  <div class="metrics-row">
    <div class="metric-card">
      <span class="metric-label">Active Agents</span>
      <span class="metric-value {canvasStore.metrics.activeAgents > 0 ? 'text-emerald' : ''}">
        {canvasStore.metrics.activeAgents}
      </span>
    </div>

    <div class="metric-card">
      <span class="metric-label">Tokens / Sec</span>
      <span class="metric-value">
        {canvasStore.metrics.tokensPerSecond || (canvasStore.isRunning ? '~42' : '0')}
      </span>
    </div>

    <div class="metric-card">
      <span class="metric-label">Confidence</span>
      <span class="metric-value text-indigo">
        {canvasStore.overallConfidence}%
      </span>
    </div>

    <div class="metric-card">
      <span class="metric-label">Engine</span>
      <span class="engine-pill">
        <span class="pulse-dot"></span>
        WebGPU Local SLM
      </span>
    </div>
  </div>
</header>

<style>
  .navbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.85rem 1.5rem;
    background: #0f172a;
    border-bottom: 1px solid #1e293b;
    color: #f8fafc;
    z-index: 20;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.85rem;
  }
  .logo-badge {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 0.5rem;
    background: linear-gradient(135deg, #6366f1, #a855f7);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 15px rgba(99, 102, 241, 0.4);
  }
  .icon {
    font-size: 1.3rem;
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .brand-title {
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    margin: 0;
  }
  .version-tag {
    font-size: 0.65rem;
    font-weight: 600;
    padding: 0.15rem 0.45rem;
    border-radius: 9999px;
    background: #ff3e00;
    color: #fff;
  }
  .brand-subtitle {
    margin: 0;
    font-size: 0.75rem;
    color: #94a3b8;
  }
  .metrics-row {
    display: flex;
    align-items: center;
    gap: 1.25rem;
  }
  .metric-card {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }
  .metric-label {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #64748b;
  }
  .metric-value {
    font-family: ui-monospace, monospace;
    font-size: 0.95rem;
    font-weight: 700;
    color: #e2e8f0;
  }
  .text-emerald {
    color: #10b981;
  }
  .text-indigo {
    color: #818cf8;
  }
  .engine-pill {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.75rem;
    background: #1e293b;
    padding: 0.2rem 0.5rem;
    border-radius: 0.35rem;
    color: #38bdf8;
    border: 1px solid #334155;
  }
  .pulse-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 8px #10b981;
  }
</style>
