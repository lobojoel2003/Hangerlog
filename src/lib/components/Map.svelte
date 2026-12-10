<script lang="ts" module>
	export interface MapPoint {
		id: string;
		lng: number;
		lat: number;
		color: string;
		label: string;
		sublabel?: string;
		href?: string;
		/** Circle radius in px. */
		radius?: number;
	}
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import type { FeatureCollection, Point } from 'geojson';
	import { goto } from '$app/navigation';
	import { PUBLIC_MAP_STYLE_URL } from '$app/env/public';
	import { contourPattern, fallbackStyle, mapStyleUrl, resolveStyle } from '#lib/map-style.ts';
	import 'maplibre-gl/dist/maplibre-gl.css';
	// maplibre-gl 6 looks for its worker next to its own module, which no longer exists once Vite
	// bundles it. Ship the (self-contained) worker as an asset and point maplibre at it.
	import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

	let {
		points,
		height = '420px',
		maxZoom = 15,
		label = 'Map'
	}: { points: MapPoint[]; height?: string; maxZoom?: number; label?: string } = $props();

	let container: HTMLDivElement;
	let basemapOffline = $state(false);

	function toGeoJSON(pts: MapPoint[]): FeatureCollection<Point> {
		return {
			type: 'FeatureCollection',
			features: pts.map((p) => ({
				type: 'Feature',
				id: p.id,
				geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
				properties: {
					id: p.id,
					color: p.color,
					label: p.label,
					sublabel: p.sublabel ?? '',
					href: p.href ?? '',
					radius: p.radius ?? 9
				}
			}))
		};
	}

	onMount(() => {
		let map: import('maplibre-gl').Map | undefined;
		let resizer: ResizeObserver | undefined;
		let disposed = false;

		(async () => {
			const maplibregl = await import('maplibre-gl');
			maplibregl.setWorkerUrl(maplibreWorkerUrl);
			const configured = mapStyleUrl(PUBLIC_MAP_STYLE_URL);
			const resolved = await resolveStyle(configured);
			if (disposed) return;
			const plain = resolved === null;
			// Only tell people the basemap is missing if one was configured and failed to load.
			basemapOffline = plain && configured !== null;

			const bounds = new maplibregl.LngLatBounds();
			for (const p of points) bounds.extend([p.lng, p.lat]);

			map = new maplibregl.Map({
				container,
				style: resolved ?? fallbackStyle(),
				bounds: points.length > 1 ? bounds : undefined,
				center:
					points.length === 1
						? [points[0].lng, points[0].lat]
						: points.length
							? undefined
							: [-98, 39],
				zoom: points.length === 1 ? 13 : points.length ? undefined : 3,
				fitBoundsOptions: { padding: 60, maxZoom },
				attributionControl: { compact: true },
				cooperativeGestures: false
			});
			resizer = new ResizeObserver(() => map?.resize());
			resizer.observe(container);
			map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
			map.addControl(
				new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
				'top-right'
			);

			map.on('load', () => {
				if (!map) return;
				if (plain) {
					map.addImage('topo-paper', contourPattern(), { pixelRatio: 2 });
					map.setPaintProperty('background', 'background-pattern', 'topo-paper');
				}
				map.addSource('points', { type: 'geojson', data: toGeoJSON(points) });
				map.addLayer({
					id: 'points-halo',
					type: 'circle',
					source: 'points',
					paint: {
						'circle-radius': ['+', ['get', 'radius'], 5],
						'circle-color': ['get', 'color'],
						'circle-opacity': 0.22
					}
				});
				map.addLayer({
					id: 'points',
					type: 'circle',
					source: 'points',
					paint: {
						'circle-radius': ['get', 'radius'],
						'circle-color': ['get', 'color'],
						'circle-stroke-color': '#ffffff',
						'circle-stroke-width': 2.5
					}
				});

				const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
				map.on('mouseenter', 'points', (e) => {
					if (!map) return;
					map.getCanvas().style.cursor = 'pointer';
					const f = e.features?.[0];
					if (!f) return;
					const props = f.properties as Record<string, string>;
					const el = document.createElement('div');
					const strong = document.createElement('strong');
					strong.textContent = props.label;
					el.appendChild(strong);
					if (props.sublabel) {
						const sub = document.createElement('div');
						sub.className = 'map-sub';
						sub.textContent = props.sublabel;
						el.appendChild(sub);
					}
					popup
						.setLngLat((f.geometry as Point).coordinates as [number, number])
						.setDOMContent(el)
						.addTo(map);
				});
				map.on('mouseleave', 'points', () => {
					if (!map) return;
					map.getCanvas().style.cursor = '';
					popup.remove();
				});
				map.on('click', 'points', (e) => {
					const href = (e.features?.[0]?.properties as Record<string, string> | undefined)?.href;
					if (href) goto(href);
				});
			});
		})();

		return () => {
			disposed = true;
			resizer?.disconnect();
			map?.remove();
		};
	});
</script>

<div class="map-wrap" style="height:{height}">
	<div class="map" bind:this={container} role="region" aria-label={label}></div>
	{#if basemapOffline}
		<div class="offline-note tiny">Basemap unavailable: showing crags on a plain topo sheet</div>
	{/if}
</div>

<style>
	.map-wrap {
		position: relative;
		border-radius: var(--radius);
		overflow: hidden;
		background: #ebe6da;
		border: 1px solid var(--line);
	}

	.map {
		position: absolute;
		inset: 0;
	}

	.offline-note {
		position: absolute;
		left: 10px;
		bottom: 10px;
		background: rgb(255 255 255 / 85%);
		padding: 3px 9px;
		border-radius: 99px;
		color: var(--ink-2);
		pointer-events: none;
	}

	:global(.maplibregl-popup-content) {
		font-family: var(--font);
		font-size: 0.85rem;
		padding: 8px 12px;
		border-radius: 10px;
		box-shadow: var(--shadow-lg);
	}

	:global(.map-sub) {
		color: var(--muted);
		font-size: 0.78rem;
	}
</style>
