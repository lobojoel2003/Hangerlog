<script lang="ts">
	let { size = 30, mono = false }: { size?: number; mono?: boolean } = $props();
</script>

<!-- A bolt hanger seen face-on: the plate, the bolt head and the carabiner eye. -->
<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
	<rect width="64" height="64" rx="16" fill={mono ? 'currentColor' : '#1f2a30'} />
	<path
		d="M22 12h20a6 6 0 0 1 6 6v14c0 11-7.2 20-16 20S16 43 16 32V18a6 6 0 0 1 6-6Z"
		fill={mono ? 'white' : '#e8710a'}
	/>
	<circle cx="32" cy="22" r="5" fill={mono ? 'currentColor' : '#1f2a30'} />
	<circle cx="32" cy="22" r="2" fill={mono ? 'white' : '#f6f4ef'} />
	<ellipse cx="32" cy="38.5" rx="7.5" ry="6.5" fill={mono ? 'currentColor' : '#1f2a30'} />
</svg>
