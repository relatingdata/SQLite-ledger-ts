<script lang="ts">
  // The org chart a forms screen's Org Chart section draws: typed boxes
  // (groups of locations, locations, departments, employees), their
  // containment lines, and a dashed line from each employee to their
  // manager. Clicking a box (or Enter on it) picks it; what is done with
  // the box picked is the screen's own sections (docs/pm-frontend-reference.md).
  //
  // Not a graph-layout library: org-chart-layout.ts is a small, pure,
  // tested layout; this component turns its boxes into absolutely
  // positioned elements and one overlaid <svg> for the lines.
  import { translations } from '$lib/state.svelte';
  import { layoutOrgChart, BOX_WIDTH, BOX_HEIGHT, type OrgChartBox, type OrgChartBoxKind } from '$lib/org-chart-layout';

  let {
    nodes,
    selectedKey = null,
    onSelect = () => {},
    groupLabel = '',
  }: {
    nodes: OrgChartBox[];
    selectedKey?: string | null;
    onSelect?: (node: OrgChartBox) => void;
    /** The name of the location hierarchy the group boxes are values of. */
    groupLabel?: string;
  } = $props();

  const byKey = $derived(new Map(nodes.map((n) => [n.key, n])));
  const layout = $derived(layoutOrgChart(nodes.map((n) => ({ id: n.key, parentId: n.parentId, label: n.label, kind: n.kind, managerId: n.managerId }))));
  const boxAt = $derived(new Map(layout.boxes.map((b) => [b.id, b])));

  function kindLabel(kind: OrgChartBoxKind): string {
    const map: Record<OrgChartBoxKind, string> = {
      division: groupLabel || 'Group',
      location: 'Location',
      department: 'Department',
      employee: 'Employee',
      unassigned: 'Unassigned',
    };
    return translations.current[map[kind]] ?? map[kind];
  }
</script>

<div class="chart-wrap">
  <div class="canvas" style="width: {layout.width}px; height: {layout.height}px;">
    <svg class="lines" width={layout.width} height={layout.height}>
      {#each layout.boxes as box (box.id)}
        {#if box.parentId && boxAt.get(box.parentId)}
          {@const parent = boxAt.get(box.parentId)!}
          <line x1={parent.x + BOX_WIDTH / 2} y1={parent.y + BOX_HEIGHT} x2={box.x + BOX_WIDTH / 2} y2={box.y} class="containment-line" />
        {/if}
      {/each}
      {#each layout.connectors as c (c.fromId + '>' + c.toId)}
        {@const from = boxAt.get(c.fromId)}
        {@const to = boxAt.get(c.toId)}
        {#if from && to}
          <line x1={from.x + BOX_WIDTH / 2} y1={from.y} x2={to.x + BOX_WIDTH / 2} y2={to.y + BOX_HEIGHT} class="reports-to-line" />
        {/if}
      {/each}
    </svg>

    {#each layout.boxes as box (box.id)}
      {@const node = byKey.get(box.id)}
      {#if node}
        <div
          class="box box-{box.kind}"
          class:selected={selectedKey === node.key}
          style="left: {box.x}px; top: {box.y}px; width: {BOX_WIDTH}px; height: {BOX_HEIGHT}px;"
          onclick={() => onSelect(node)}
          onkeydown={(e) => { if (e.key === 'Enter') onSelect(node); }}
          role="button"
          tabindex="0"
        >
          <span class="box-kind">{kindLabel(box.kind)}</span>
          <span class="box-label">{translations.current[node.label] ?? node.label}</span>
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .chart-wrap {
    display: flex;
    gap: 1rem;
    align-items: flex-start;
  }
  .canvas {
    position: relative;
    flex: 1;
    min-height: 4rem;
    overflow: auto;
  }
  .lines {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
    overflow: visible;
  }
  .containment-line {
    stroke: var(--rule-strong);
    stroke-width: 1.5;
  }
  .reports-to-line {
    stroke: var(--brass);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
  }
  .box {
    position: absolute;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.1rem;
    padding: 0.35rem 0.6rem;
    border-radius: 7px;
    border: 1px solid var(--rule);
    border-left: 4px solid var(--rule-strong);
    background: var(--paper);
    cursor: pointer;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  }
  .box:hover {
    background: var(--paper-dim);
  }
  .box.selected {
    border-color: var(--brass);
    box-shadow: 0 0 0 2px rgba(169, 129, 47, 0.25);
  }
  .box-division {
    border-left-color: #6a8caf;
  }
  .box-location {
    border-left-color: var(--brass);
  }
  .box-department {
    border-left-color: #7a9a6a;
  }
  .box-employee {
    border-left-color: #a97b8c;
  }
  .box-unassigned {
    border-left-color: var(--rule-strong);
    opacity: 0.8;
  }
  .box-kind {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    color: var(--ink-soft);
  }
  .box-label {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
