<script lang="ts" module>
	// 24×24 stroke icons drawn for Hangerlog.
	const PATHS: Record<string, string> = {
		map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
		wrench:
			'M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.9 1.9 0 0 0 2.7 2.7l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.4-.4-.4-2.4 2.8-2.2Z',
		alert: 'M12 3 2 20h20L12 3Zm0 6v5m0 3v.01',
		camera:
			'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm8 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
		check: 'm5 12 5 5L20 7',
		download: 'M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14',
		upload: 'M12 19V8m0 0-4.5 4.5M12 8l4.5 4.5M5 5h14',
		offline:
			'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.4m6 .2a10 10 0 0 1 4 2.2M2 8.8a15 15 0 0 1 5-2.6m4-.7a15 15 0 0 1 11 3.3M12 20h.01',
		online: 'M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h.01',
		list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
		file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Zm0 0v5h5M9 13h6m-6 4h6',
		user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
		plus: 'M12 5v14M5 12h14',
		x: 'M6 6l12 12M18 6 6 18',
		chevron: 'm9 6 6 6-6 6',
		back: 'm15 6-6 6 6 6',
		pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
		clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2',
		edit: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4',
		print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7v-7Z',
		import: 'M4 14v5h16v-5M12 3v11m0 0-4-4m4 4 4-4',
		shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4',
		info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-5m0-3v.01',
		users:
			'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-15.8a3.5 3.5 0 0 1 0 6.6M21 20a6 6 0 0 0-3.5-5.4',
		layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
		search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4-4',
		logout: 'M15 4h4v16h-4M10 8l-4 4 4 4m-4-4h11',
		trash: 'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13',
		move: 'M12 3v18M3 12h18M12 3 9 6m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3m15-3-3-3m3 3-3 3'
	};
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let {
		name,
		size = 18,
		stroke = 2,
		label
	}: { name: IconName; size?: number; stroke?: number; label?: string } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={stroke}
	stroke-linecap="round"
	stroke-linejoin="round"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	style="flex:none"
>
	<path d={PATHS[name]} />
</svg>
