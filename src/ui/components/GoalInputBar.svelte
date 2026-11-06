<script lang="ts">
  import { canvasStore, PRESET_GOALS } from '../stores/canvasStore.svelte';

  let customInput = $state(canvasStore.activeGoal);

  function handleSelectPreset(prompt: string) {
    customInput = prompt;
    canvasStore.activeGoal = prompt;
  }

  function handleTrigger() {
    if (!customInput.trim()) return;
    canvasStore.startExecution(customInput);
  }
</script>

<div class="floating-bar-container">
  <!-- Preset Selection Chips -->
  <div class="presets-row">
    <span class="preset-label">Templates:</span>
    {#each PRESET_GOALS as preset (preset.id)}
      <button
        class="preset-chip"
        class:active={customInput === preset.prompt}
        onclick={() => handleSelectPreset(preset.prompt)}
      >
        {preset.title}
      </button>
    {/each}
  </div>

  <!-- Command Input Row -->
  <div class="input-card">
    <div class="input-icon">🎯</div>
    <input
      type="text"
      class="text-input"
      placeholder="Define high-level objective for autonomous multi-agent decomposition..."
      bind:value={customInput}
      disabled={canvasStore.isRunning}
      onkeydown={(e) => {
        if (e.key === 'Enter') handleTrigger();
      }}
    />

    {#if canvasStore.isRunning}
      <button class="action-btn stop-btn" onclick={() => canvasStore.stopExecution()}>
        <span class="btn-spinner"></span>
        Stop Agents
      </button>
    {:else}
      <button class="action-btn run-btn" onclick={handleTrigger}>
        <span>⚡</span>
        Run Agent DAG
      </button>
    {/if}
  </div>
</div>

<style>
  .floating-bar-container {
    position: absolute;
    bottom: 1.5rem;
    left: 50%;
    transform: translateX(-50%);
    width: 90%;
    max-width: 820px;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    z-index: 18;
  }
  .presets-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    overflow-x: auto;
    padding: 0 0.25rem;
  }
  .preset-label {
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    color: #64748b;
  }
  .preset-chip {
    background: rgba(15, 23, 42, 0.85);
    border: 1px solid #334155;
    color: #cbd5e1;
    font-size: 0.72rem;
    padding: 0.25rem 0.65rem;
    border-radius: 9999px;
    cursor: pointer;
    backdrop-filter: blur(6px);
    transition: all 0.15s;
    white-space: nowrap;
  }
  .preset-chip:hover {
    background: #1e293b;
    border-color: #64748b;
    color: #fff;
  }
  .preset-chip.active {
    background: #312e81;
    border-color: #6366f1;
    color: #e0e7ff;
  }
  .input-card {
    display: flex;
    align-items: center;
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 0.75rem;
    padding: 0.4rem 0.6rem 0.4rem 0.85rem;
    box-shadow: 0 15px 35px -5px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(12px);
    gap: 0.65rem;
  }
  .input-icon {
    font-size: 1.15rem;
  }
  .text-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: #f8fafc;
    font-size: 0.85rem;
  }
  .text-input::placeholder {
    color: #64748b;
  }
  .action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 0.55rem 1rem;
    border-radius: 0.5rem;
    border: none;
    cursor: pointer;
    transition: transform 0.1s, opacity 0.15s;
    white-space: nowrap;
  }
  .run-btn {
    background: linear-gradient(135deg, #4f46e5, #7c3aed);
    color: #fff;
    box-shadow: 0 0 12px rgba(99, 102, 241, 0.4);
  }
  .run-btn:hover {
    opacity: 0.92;
    transform: translateY(-1px);
  }
  .stop-btn {
    background: #dc2626;
    color: #fff;
  }
  .stop-btn:hover {
    background: #b91c1c;
  }
  .btn-spinner {
    width: 10px;
    height: 10px;
    border: 2px solid #fff;
    border-top-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
