import { describe, expect, it } from 'vitest';
import {
	ageScore,
	assumedSteel,
	bandFor,
	conditionScore,
	consequenceFor,
	expectedLife,
	scoreBolt,
	scoreCrag,
	scoreRoute,
	trafficFactor,
	type BoltFacts
} from '../../src/lib/risk';

const NOW = new Date('2026-06-01T12:00:00Z');

function facts(overrides: Partial<BoltFacts> = {}): BoltFacts {
	return {
		kind: 'bolt',
		position: 4,
		routeBoltCount: 9,
		openReports: [],
		hardware: { installedYear: 2024, steelGrade: '316', method: 'glue-in' },
		routeBoltedYear: null,
		cragBoltedYear: null,
		environment: 'inland',
		lastInspected: new Date('2026-05-01'),
		...overrides
	};
}

describe('bands', () => {
	it('maps scores to bands at 25/50/75', () => {
		expect(bandFor(0)).toBe('good');
		expect(bandFor(24.9)).toBe('good');
		expect(bandFor(25)).toBe('watch');
		expect(bandFor(50)).toBe('replace');
		expect(bandFor(75)).toBe('urgent');
		expect(bandFor(100)).toBe('urgent');
	});
});

describe('expected life', () => {
	it('shortens life for plated and 304 steel near the sea', () => {
		expect(expectedLife('plated', 'glue-in', 'coastal', 1990)).toBeLessThan(
			expectedLife('plated', 'glue-in', 'desert', 1990)
		);
		expect(expectedLife('304', 'glue-in', 'coastal', 2005)).toBe(12);
		expect(expectedLife('titanium', 'glue-in', 'coastal', 2020)).toBe(70);
	});

	it('penalises mechanical bolts', () => {
		expect(expectedLife('316', 'mechanical', 'inland', 2010)).toBeLessThan(
			expectedLife('316', 'glue-in', 'inland', 2010)
		);
	});

	it('assumes era-typical steel when unknown', () => {
		expect(assumedSteel(1988)).toBe('plated');
		expect(assumedSteel(2001)).toBe('304');
		expect(assumedSteel(2015)).toBe('316');
		expect(expectedLife('unknown', 'glue-in', 'inland', 1988)).toBe(
			expectedLife('plated', 'glue-in', 'inland', 1988)
		);
	});
});

describe('age score', () => {
	it('is 0 when new, 70 at end of life, 100 at 1.5x life', () => {
		expect(ageScore(0, 40)).toBe(0);
		expect(ageScore(40, 40)).toBeCloseTo(70);
		expect(ageScore(60, 40)).toBeCloseTo(100);
		expect(ageScore(200, 40)).toBe(100);
	});
});

describe('condition score', () => {
	it('ignores "looks good" check-ins', () => {
		expect(conditionScore([{ issue: 'ok', severity: 0 }])).toBe(0);
	});

	it('uses the worst report and adds corroboration', () => {
		expect(conditionScore([{ issue: 'rust', severity: 2 }])).toBe(40);
		expect(
			conditionScore([
				{ issue: 'rust', severity: 2 },
				{ issue: 'spinner', severity: 3 }
			])
		).toBe(70);
		expect(
			conditionScore([
				{ issue: 'cracked_hanger', severity: 4 },
				{ issue: 'rust', severity: 1 }
			])
		).toBe(100);
	});
});

describe('consequence', () => {
	it('weights anchors and the first clips', () => {
		expect(consequenceFor('anchor', 9)).toBe(1.5);
		expect(consequenceFor('bolt', 1)).toBe(1.25);
		expect(consequenceFor('bolt', 2)).toBe(1.25);
		expect(consequenceFor('bolt', 3)).toBe(1);
	});
});

describe('scoreBolt', () => {
	it('rates new stainless with no reports as good and high confidence', () => {
		const r = scoreBolt(facts(), NOW);
		expect(r.band).toBe('good');
		expect(r.confidence).toBe('high');
		expect(r.ageYears).toBe(2);
	});

	it('makes a critical report urgent regardless of age', () => {
		const r = scoreBolt(facts({ openReports: [{ issue: 'cracked_hanger', severity: 4 }] }), NOW);
		expect(r.hazard).toBe(100);
		expect(r.band).toBe('urgent');
		expect(r.reasons[0]).toBe('1 open report');
	});

	it('puts a lone "high" report mid-route in replace-soon', () => {
		const r = scoreBolt(facts({ openReports: [{ issue: 'spinner', severity: 3 }] }), NOW);
		expect(r.band).toBe('replace');
	});

	it('escalates a "high" report on an old plated bolt to urgent', () => {
		const r = scoreBolt(
			facts({
				openReports: [{ issue: 'spinner', severity: 3 }],
				hardware: { installedYear: 1989, steelGrade: 'plated', method: 'mechanical' },
				environment: 'humid'
			}),
			NOW
		);
		expect(r.band).toBe('urgent');
		expect(r.reasons.some((x) => x.includes('past'))).toBe(true);
	});

	it('never lets age alone make a bolt urgent, even an anchor', () => {
		const r = scoreBolt(
			facts({
				kind: 'anchor',
				position: 9,
				hardware: { installedYear: 1985, steelGrade: 'plated', method: 'mechanical' },
				environment: 'coastal'
			}),
			NOW
		);
		expect(r.hazard).toBe(74);
		expect(r.band).toBe('replace');
	});

	it('falls back to route then crag bolting year when no hardware is logged', () => {
		const route = scoreBolt(
			facts({ hardware: null, routeBoltedYear: 2000, cragBoltedYear: 1980 }),
			NOW
		);
		expect(route.ageYears).toBe(26);
		const crag = scoreBolt(
			facts({ hardware: null, routeBoltedYear: null, cragBoltedYear: 1980 }),
			NOW
		);
		expect(crag.ageYears).toBe(46);
	});

	it('flags unknown age with low confidence when not inspected recently', () => {
		const r = scoreBolt(facts({ hardware: null, lastInspected: null }), NOW);
		expect(r.ageYears).toBeNull();
		expect(r.age).toBe(35);
		expect(r.confidence).toBe('low');
		expect(r.reasons).toContain('install date unknown');
	});

	it('treats a recent inspection as high confidence even without hardware', () => {
		const r = scoreBolt(facts({ hardware: null, lastInspected: new Date('2025-01-01') }), NOW);
		expect(r.confidence).toBe('high');
	});
});

describe('scoreRoute', () => {
	const bolt = (hazard: number, open = 0) => ({
		risk: { ...scoreBolt(facts(), NOW), hazard, band: bandFor(hazard) },
		openReports: open
	});

	it('takes the worst bolt and adds 5 per extra flagged bolt', () => {
		const r = scoreRoute([bolt(10), bolt(60, 1), bolt(55), bolt(52)], 3);
		expect(r.hazard).toBe(70);
		expect(r.worstBoltIndex).toBe(1);
		expect(r.openReports).toBe(1);
		expect(r.boltsByBand.replace).toBe(3);
	});

	it('keeps unreported routes below urgent', () => {
		const r = scoreRoute([bolt(70), bolt(70), bolt(70), bolt(70)], 5);
		expect(r.hazard).toBe(74);
		expect(r.band).toBe('replace');
	});

	it('ranks busy routes first', () => {
		expect(trafficFactor(1)).toBeCloseTo(0.6);
		expect(trafficFactor(3)).toBeCloseTo(1);
		expect(trafficFactor(5)).toBeCloseTo(1.4);
		expect(trafficFactor(99)).toBeCloseTo(1.4);
		const busy = scoreRoute([bolt(60, 1)], 5);
		const quiet = scoreRoute([bolt(60, 1)], 1);
		expect(busy.priority).toBeGreaterThan(quiet.priority);
	});
});

describe('scoreCrag', () => {
	it('is 100 for an empty or perfect crag', () => {
		expect(scoreCrag([]).health).toBe(100);
	});

	it('lets one urgent route pull the crag down', () => {
		const good = scoreRoute(
			[{ risk: { ...scoreBolt(facts(), NOW), hazard: 5, band: 'good' }, openReports: 0 }],
			3
		);
		const urgent = scoreRoute(
			[{ risk: { ...scoreBolt(facts(), NOW), hazard: 100, band: 'urgent' }, openReports: 2 }],
			3
		);
		const routes = [...Array(9).fill({ risk: good, traffic: 3 }), { risk: urgent, traffic: 3 }];
		const health = scoreCrag(routes);
		expect(health.routesByBand.urgent).toBe(1);
		expect(health.health).toBeLessThan(80);
		expect(health.openReports).toBe(2);
	});
});
