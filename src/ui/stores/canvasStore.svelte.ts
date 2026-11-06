import type { ThoughtNode, ThoughtEdge, AgentMetrics, GoalPreset } from '../../core/domain/types';
import { SimulatedLocalSLMEngine } from '../../infrastructure/llm/SimulatedLocalSLMEngine';
import { AgentOrchestrator } from '../../core/services/AgentOrchestrator';

export const PRESET_GOALS: GoalPreset[] = [
  {
    id: 'raft-consensus',
    title: 'Raft Distributed Consensus Engine',
    description: 'Design and verify leader election and log replication with Byzantine fault resilience.',
    prompt: 'Implement a zero-allocation Raft consensus state machine with bounded network partition recovery.'
  },
  {
    id: 'micro-frontend-wasm',
    title: 'Micro-Frontend Wasm Orchestrator',
    description: 'Architect a sandboxed WebAssembly plugin system with zero-copy shared memory.',
    prompt: 'Build an in-browser plugin loader using WebAssembly memory buffers and fine-grained reactivity.'
  },
  {
    id: 'ai-agent-evaluator',
    title: 'Multi-Agent Tree-of-Thoughts Router',
    description: 'Autonomous reasoning graph with self-reflection, Monte Carlo branch scoring, and pruning.',
    prompt: 'Orchestrate a Tree-of-Thoughts agent loop that prunes low-confidence branches automatically.'
  }
];

class CanvasStore {
  // Svelte 5 Runes for fine-grained reactive state
  nodes = $state<ThoughtNode[]>([]);
  edges = $state<ThoughtEdge[]>([]);
  selectedNodeId = $state<string | null>(null);
  activeGoal = $state<string>('');
  isRunning = $state<boolean>(false);
  zoom = $state<number>(1);
  panX = $state<number>(0);
  panY = $state<number>(0);

  metrics = $state<AgentMetrics>({
    totalTokensGenerated: 0,
    tokensPerSecond: 0,
    activeAgents: 0,
    completedTasks: 0,
    averageConfidence: 0
  });

  private orchestrator: AgentOrchestrator | null = null;
  private tokenIntervalTimer: any = null;

  // Svelte 5 $derived runes: computed properties automatically updated
  completedNodes = $derived(this.nodes.filter((n) => n.status === 'completed'));
  activeNodes = $derived(this.nodes.filter((n) => n.status === 'thinking' || n.status === 'executing'));
  selectedNode = $derived(this.nodes.find((n) => n.id === this.selectedNodeId) || null);

  progressPercentage = $derived(
    this.nodes.length === 0 ? 0 : Math.round((this.completedNodes.length / this.nodes.length) * 100)
  );

  overallConfidence = $derived(
    this.completedNodes.length === 0
      ? 0
      : Math.round(
          (this.completedNodes.reduce((acc, curr) => acc + curr.confidence, 0) /
            this.completedNodes.length) *
            100
        )
  );

  constructor() {
    this.setupInitialState();
  }

  private setupInitialState() {
    this.activeGoal = PRESET_GOALS[0].prompt;
  }

  public selectNode(id: string | null) {
    this.selectedNodeId = id;
  }

  public updateZoom(delta: number) {
    this.zoom = Math.min(Math.max(0.4, this.zoom + delta), 2.2);
  }

  public updatePan(dx: number, dy: number) {
    this.panX += dx;
    this.panY += dy;
  }

  public resetView() {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
  }

  public async startExecution(goalPrompt?: string) {
    if (this.isRunning) return;

    const targetGoal = goalPrompt || this.activeGoal;
    this.activeGoal = targetGoal;
    this.isRunning = true;
    this.nodes = [];
    this.edges = [];
    this.selectedNodeId = null;

    this.metrics.totalTokensGenerated = 0;
    this.metrics.tokensPerSecond = 0;
    this.metrics.activeAgents = 0;
    this.metrics.completedTasks = 0;
    this.metrics.averageConfidence = 0;

    const engine = new SimulatedLocalSLMEngine(15);

    this.orchestrator = new AgentOrchestrator(engine, {
      onNodeAdded: (node) => {
        this.nodes = [...this.nodes, node];
        this.metrics.activeAgents = this.activeNodes.length;
      },
      onNodeUpdated: (nodeId, partial) => {
        this.nodes = this.nodes.map((n) => (n.id === nodeId ? { ...n, ...partial } : n));
        this.metrics.activeAgents = this.activeNodes.length;
        this.metrics.completedTasks = this.completedNodes.length;
      },
      onEdgeAdded: (edge) => {
        this.edges = [...this.edges, edge];
      },
      onExecutionCompleted: (execMetrics) => {
        this.isRunning = false;
        this.metrics.totalTokensGenerated = execMetrics.tokenCount;
        this.metrics.tokensPerSecond = Math.round(
          execMetrics.tokenCount / (execMetrics.totalDurationMs / 1000)
        );
        this.metrics.activeAgents = 0;
        this.metrics.averageConfidence = this.overallConfidence;
        if (this.nodes.length > 0 && !this.selectedNodeId) {
          this.selectedNodeId = this.nodes[this.nodes.length - 1].id;
        }
      }
    });

    try {
      await this.orchestrator.runGoal(targetGoal);
    } catch (err) {
      console.error('Orchestration failed', err);
      this.isRunning = false;
    }
  }

  public stopExecution() {
    if (this.orchestrator) {
      this.orchestrator.stop();
    }
    this.isRunning = false;
  }
}

export const canvasStore = new CanvasStore();
