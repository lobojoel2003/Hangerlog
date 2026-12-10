<script lang="ts" module>
	import type { Band } from '#lib/risk.ts';

	export interface TopoBolt {
		id: string;
		position: number;
		kind: 'bolt' | 'anchor';
		label: string;
		x: number | null;
		y: number | null;
		band: Band;
		lowConfidence?: boolean;
		openReports?: number;
	}

	/** Where to draw bolts that have not been traced on a photo yet: a gentle line up the wall. */
	export function schematicPosition(index: number, count: number): { x: number; y: number } {
		const t = count <= 1 ? 0 : index / (count - 1);
		return { x: 0.5 + 0.07 * Math.sin(index * 0.9) - 0.04 * t, y: 0.9 - 0.8 * t };
	}
</script>

<script lang="ts">
	import { BAND_INFO } from '#lib/risk.ts';

	let {
		bolts,
		photoUrl = null,
		aspect = null,
		selectedId = null,
		editable = false,
		onselect,
		onmove,
		routeName = 'Route'
	}: {
		bolts: TopoBolt[];
		photoUrl?: string | null;
		/** height / width of the photo */
		aspect?: number | null;
		selectedId?: string | null;
		editable?: boolean;
		onselect?: (id: string) => void;
		onmove?: (id: string, x: number, y: number) => void;
		routeName?: string;
	} = $props();

	const W = 1000;
	let H = $derived(Math.round(W * (photoUrl ? (aspect ?? 1.33) : 1.45)));
	let svg: SVGSVGElement | undefined = $state();
	let dragging: string | null = $state(null);

	let placed = $derived(
		bolts
			.slice()
			.sort((a, b) => a.position - b.position)
			.map((b, i, all) => {
				const fallback = schematicPosition(i, all.length);
				const hasPos = b.x !== null && b.y !== null;
				return {
					...b,
					px: (hasPos ? b.x! : fallback.x) * W,
					py: (hasPos ? b.y! : fallback.y) * H,
					traced: hasPos
				};
			})
	);

	let linePath = $derived(
		placed.length
			? 'M ' + placed.map((b) => `${b.px.toFixed(1)} ${b.py.toFixed(1)}`).join(' L ')
			: ''
	);

	// Start the line at the base of the wall, below bolt 1.
	let startPoint = $derived(
		placed.length ? { x: placed[0].px, y: Math.min(H - 10, placed[0].py + H * 0.09) } : null
	);

	const R = 26;

	function toLocal(e: PointerEvent): { x: number; y: number } | null {
		if (!svg) return null;
		const rect = svg.getBoundingClientRect();
		const x = (e.clientX - rect.left) / rect.width;
		const y = (e.clientY - rect.top) / rect.height;
		return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
	}

	function down(e: PointerEvent, id: string) {
		onselect?.(id);
		if (!editable) return;
		dragging = id;
		(e.currentTarget as Element).setPointerCapture(e.pointerId);
		e.preventDefault();
	}

	function move(e: PointerEvent) {
		if (!dragging) return;
		const p = toLocal(e);
		if (p) onmove?.(dragging, p.x, p.y);
	}

	function up() {
		dragging = null;
	}

	function backgroundClick(e: PointerEvent) {
		if (!editable || !selectedId || dragging) return;
		const p = toLocal(e);
		if (p) onmove?.(selectedId, p.x, p.y);
	}

	function key(e: KeyboardEvent, id: string) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onselect?.(id);
		}
		if (!editable || !onmove) return;
		const b = placed.find((p) => p.id === id);
		if (!b) return;
		const step = e.shiftKey ? 0.02 : 0.005;
		const moves: Record<string, [number, number]> = {
			ArrowUp: [0, -step],
			ArrowDown: [0, step],
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0]
		};
		const d = moves[e.key];
		if (d) {
			e.preventDefault();
			onmove(
				id,
				Math.min(1, Math.max(0, b.px / W + d[0])),
				Math.min(1, Math.max(0, b.py / H + d[1]))
			);
		}
	}
</script>

<div class="topo" class:editable class:schematic={!photoUrl}>
	<svg
		bind:this={svg}
		viewBox="0 0 {W} {H}"
		role="group"
		aria-label="Bolt diagram for {routeName}"
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
	>
		<defs>
			<linearGradient id="rock" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stop-color="#c9c2b3" />
				<stop offset="0.45" stop-color="#b9b09e" />
				<stop offset="1" stop-color="#a39a87" />
			</linearGradient>
			<filter id="grain" x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
				<feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.22  0 0 0 0 0.18  0 0 0 0.35 0" />
				<feComposite in2="SourceGraphic" operator="in" />
			</filter>
			<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
				<feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000" flood-opacity="0.35" />
			</filter>
		</defs>

		{#if photoUrl}
			<image
				href={photoUrl}
				x="0"
				y="0"
				width={W}
				height={H}
				preserveAspectRatio="xMidYMid slice"
			/>
			<rect width={W} height={H} fill="rgba(20,25,28,0.12)" />
		{:else}
			<rect width={W} height={H} fill="url(#rock)" />
			<rect width={W} height={H} fill="url(#rock)" filter="url(#grain)" />
			<g fill="none" stroke="rgba(60,52,40,0.28)" stroke-width="4" stroke-linecap="round">
				<path d="M120 0 C150 {H * 0.2} 90 {H * 0.35} 140 {H * 0.55} S 110 {H * 0.85} 160 {H}" />
				<path d="M840 0 C800 {H * 0.15} 870 {H * 0.4} 820 {H * 0.6} S 880 {H * 0.8} 850 {H}" />
				<path d="M300 {H * 0.3} l60 40 l-20 70" />
				<path d="M650 {H * 0.62} l-50 30 l30 60" />
				<path d="M600 {H * 0.18} l40 25" />
			</g>
			<rect x="0" y={H - 40} width={W} height="40" fill="rgba(70,85,60,0.55)" />
		{/if}

		{#if editable}
			<rect
				width={W}
				height={H}
				fill="transparent"
				role="presentation"
				onpointerdown={backgroundClick}
				style="cursor: crosshair"
			/>
		{/if}

		{#if linePath && startPoint}
			<path
				d="M {startPoint.x} {startPoint.y} L {placed[0].px} {placed[0].py}"
				stroke="rgba(255,255,255,0.75)"
				stroke-width="5"
				stroke-dasharray="4 14"
				stroke-linecap="round"
				fill="none"
			/>
			<path
				d={linePath}
				stroke="rgba(255,255,255,0.9)"
				stroke-width="12"
				fill="none"
				stroke-linejoin="round"
				stroke-linecap="round"
			/>
			<path
				d={linePath}
				stroke="#1f2a30"
				stroke-width="4"
				fill="none"
				stroke-dasharray="18 12"
				stroke-linejoin="round"
				stroke-linecap="round"
			/>
		{/if}

		{#each placed as b (b.id)}
			{@const selected = b.id === selectedId}
			{@const color = BAND_INFO[b.band].color}
			<g
				class="bolt"
				class:selected
				class:untraced={editable && !b.traced}
				transform="translate({b.px} {b.py})"
				role="button"
				tabindex="0"
				aria-pressed={selected}
				aria-label="{b.label}: {BAND_INFO[b.band].label}{b.openReports
					? `, ${b.openReports} open reports`
					: ''}"
				onpointerdown={(e) => down(e, b.id)}
				onkeydown={(e) => key(e, b.id)}
			>
				{#if selected}
					<circle r={R + 16} fill="none" stroke="white" stroke-width="5" class="pulse" />
				{/if}
				{#if b.kind === 'anchor'}
					<rect
						x={-R - 4}
						y={-R - 4}
						width={(R + 4) * 2}
						height={(R + 4) * 2}
						rx="12"
						fill={color}
						stroke="white"
						stroke-width="5"
						filter="url(#shadow)"
						stroke-dasharray={b.lowConfidence ? '8 6' : undefined}
					/>
					<text y="9" text-anchor="middle" class="num">A</text>
				{:else}
					<circle
						r={R}
						fill={color}
						stroke="white"
						stroke-width="5"
						filter="url(#shadow)"
						stroke-dasharray={b.lowConfidence ? '8 6' : undefined}
					/>
					<text y="9" text-anchor="middle" class="num">{b.position}</text>
				{/if}
				{#if b.openReports}
					<g transform="translate({R - 2} {-R + 2})">
						<circle r="14" fill="#1f2a30" stroke="white" stroke-width="3" />
						<text y="5.5" text-anchor="middle" class="badge">{b.openReports}</text>
					</g>
				{/if}
			</g>
		{/each}
	</svg>
</div>

<style>
	.topo {
		position: relative;
		border-radius: var(--radius);
		overflow: hidden;
		background: #2b373d;
		box-shadow: var(--shadow);
		touch-action: manipulation;
	}

	.topo.editable {
		touch-action: none;
	}

	svg {
		display: block;
		width: 100%;
		height: auto;
		user-select: none;
	}

	.bolt {
		cursor: pointer;
		outline: none;
	}

	.editable .bolt {
		cursor: grab;
	}

	.bolt:focus-visible circle:first-of-type,
	.bolt:focus-visible rect {
		stroke: #ffd29e;
	}

	.bolt.untraced {
		opacity: 0.6;
	}

	.num {
		font: 800 28px var(--font);
		fill: white;
		pointer-events: none;
	}

	.badge {
		font: 800 16px var(--font);
		fill: white;
		pointer-events: none;
	}

	.pulse {
		animation: pulse 1.6s ease-out infinite;
		transform-origin: center;
		transform-box: fill-box;
	}

	@keyframes pulse {
		0% {
			opacity: 1;
			transform: scale(0.85);
		}
		100% {
			opacity: 0;
			transform: scale(1.35);
		}
	}
</style>
