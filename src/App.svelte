<script lang="ts">
  import Navbar from './ui/components/Navbar.svelte';
  import CanvasViewport from './ui/components/CanvasViewport.svelte';
  import InspectorDrawer from './ui/components/InspectorDrawer.svelte';
  import GoalInputBar from './ui/components/GoalInputBar.svelte';
</script>

<main class="app-layout">
  <Navbar />
  <div class="workspace-area">
    <div class="canvas-wrapper">
      <CanvasViewport />
      <GoalInputBar />
    </div>
    <InspectorDrawer />
  </div>
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    background: #090d16;
    color: #f8fafc;
    overflow: hidden;
    height: 100vh;
    width: 100vw;
  }
  .app-layout {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
  }
  .workspace-area {
    display: flex;
    flex: 1;
    height: calc(100vh - 65px);
    overflow: hidden;
    position: relative;
  }
  .canvas-wrapper {
    flex: 1;
    position: relative;
    height: 100%;
    overflow: hidden;
  }
</style>
