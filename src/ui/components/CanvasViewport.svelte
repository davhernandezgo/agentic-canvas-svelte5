<script lang="ts">
  import { canvasStore } from '../stores/canvasStore.svelte';
  import ThoughtNodeView from './ThoughtNodeView.svelte';

  let isPanning = $state(false);
  let startX = $state(0);
  let startY = $state(0);

  function handleMouseDown(e: MouseEvent) {
    // Only pan if clicking on canvas background
    if ((e.target as HTMLElement).closest('.node-card')) return;
    isPanning = true;
    startX = e.clientX - canvasStore.panX;
    startY = e.clientY - canvasStore.panY;
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isPanning) return;
    canvasStore.panX = e.clientX - startX;
    canvasStore.panY = e.clientY - startY;
  }

  function handleMouseUp() {
    isPanning = false;
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const zoomDelta = e.deltaY < 0 ? 0.08 : -0.08;
    canvasStore.updateZoom(zoomDelta);
  }

  // Helper to compute smooth cubic bezier path for DAG edges
  function getEdgePath(sourceId: string, targetId: string) {
    const source = canvasStore.nodes.find((n) => n.id === sourceId);
    const target = canvasStore.nodes.find((n) => n.id === targetId);

    if (!source || !target) return '';

    // Connect from right of source node to left of target node
    const sx = source.x + 260; // node width
    const sy = source.y + 75;  // center of node
    const tx = target.x;
    const ty = target.y + 75;

    const dx = Math.abs(tx - sx) * 0.55;
    return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`;
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="canvas-viewport"
  onmousedown={handleMouseDown}
  onmousemove={handleMouseMove}
  onmouseup={handleMouseUp}
  onwheel={handleWheel}
>
  <!-- Background Grid Pattern -->
  <div
    class="grid-layer"
    style="background-position: {canvasStore.panX}px {canvasStore.panY}px; transform: scale({canvasStore.zoom});"
  ></div>

  <!-- Transformable World Container -->
  <div
    class="canvas-world"
    style="transform: translate({canvasStore.panX}px, {canvasStore.panY}px) scale({canvasStore.zoom});"
  >
    <!-- SVG Vector Edge Layer -->
    <svg class="edges-svg">
      <defs>
        <linearGradient id="edge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#6366f1" />
          <stop offset="100%" stop-color="#38bdf8" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {#each canvasStore.edges as edge (edge.id)}
        <path
          d={getEdgePath(edge.sourceId, edge.targetId)}
          class="edge-path"
          class:animated={edge.animated}
        />
      {/each}
    </svg>

    <!-- Nodes Layer -->
    {#each canvasStore.nodes as node (node.id)}
      <ThoughtNodeView
        {node}
        isSelected={canvasStore.selectedNodeId === node.id}
        onSelect={(id) => canvasStore.selectNode(id)}
      />
    {/each}

    {#if canvasStore.nodes.length === 0}
      <div class="empty-state">
        <div class="empty-icon">🧠</div>
        <h2>Agentic Reasoning Graph Empty</h2>
        <p>Select a preset objective below or write your own goal to trigger the autonomous reasoning cycle.</p>
      </div>
    {/if}
  </div>

  <!-- Floating Controls -->
  <div class="canvas-controls">
    <button class="ctrl-btn" onclick={() => canvasStore.updateZoom(0.15)} title="Zoom In">+</button>
    <button class="ctrl-btn" onclick={() => canvasStore.updateZoom(-0.15)} title="Zoom Out">−</button>
    <button class="ctrl-btn" onclick={() => canvasStore.resetView()} title="Center View">⛶</button>
  </div>
</div>

<style>
  .canvas-viewport {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #090d16;
    cursor: grab;
  }
  .canvas-viewport:active {
    cursor: grabbing;
  }
  .grid-layer {
    position: absolute;
    inset: -100%;
    width: 300%;
    height: 300%;
    background-image: radial-gradient(circle, #1e293b 1px, transparent 1px);
    background-size: 32px 32px;
    opacity: 0.6;
    pointer-events: none;
  }
  .canvas-world {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    transform-origin: 0 0;
  }
  .edges-svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 5000px;
    height: 5000px;
    pointer-events: none;
    overflow: visible;
  }
  .edge-path {
    fill: none;
    stroke: url(#edge-grad);
    stroke-width: 2.5;
    stroke-opacity: 0.8;
  }
  .edge-path.animated {
    stroke-dasharray: 8 6;
    animation: flowDash 1.2s linear infinite;
  }
  @keyframes flowDash {
    from { stroke-dashoffset: 28; }
    to { stroke-dashoffset: 0; }
  }
  .empty-state {
    position: absolute;
    left: 200px;
    top: 180px;
    background: rgba(15, 23, 42, 0.7);
    border: 1px dashed #334155;
    backdrop-filter: blur(8px);
    border-radius: 1rem;
    padding: 2.5rem;
    text-align: center;
    max-width: 480px;
    color: #94a3b8;
  }
  .empty-icon {
    font-size: 3rem;
    margin-bottom: 0.75rem;
  }
  .empty-state h2 {
    color: #e2e8f0;
    font-size: 1.2rem;
    margin: 0 0 0.5rem 0;
  }
  .empty-state p {
    font-size: 0.85rem;
    line-height: 1.5;
    margin: 0;
  }
  .canvas-controls {
    position: absolute;
    right: 1.5rem;
    bottom: 6.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    background: #0f172a;
    border: 1px solid #1e293b;
    border-radius: 0.5rem;
    padding: 0.3rem;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    z-index: 15;
  }
  .ctrl-btn {
    width: 2rem;
    height: 2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #1e293b;
    border: none;
    border-radius: 0.35rem;
    color: #e2e8f0;
    font-size: 1.1rem;
    cursor: pointer;
    transition: background 0.15s;
  }
  .ctrl-btn:hover {
    background: #334155;
  }
</style>
