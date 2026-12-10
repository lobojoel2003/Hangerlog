// Risk model: turns reports, hardware age and route traffic into a ranked work list.
//
//   likelihood (0-100) = union of two independent signals
//       condition  — the worst open report on the bolt, raised by corroborating reports
//       age        — years in the rock against the expected life of that steel in that climate
//   hazard     (0-100) = likelihood × consequence (anchors and the first clips matter most)
//   priority           = route hazard × traffic factor (busy routes get fixed first)
//
// The numbers are deliberately simple so a volunteer can explain a ranking at a board meeting.

import type { BoltKind, Environment, Issue, Method, Severity, SteelGrade } from './domain.ts';

export type Band = 'good' | 'watch' | 'replace' | 'urgent';

export const BAND_INFO: Record<Band, { label: string; color: string; description: string }> = {
	good: { label: 'Good', color: '#2f9e6b', description: 'No action needed' },
	watch: { label: 'Watch', color: '#d9a400', description: 'Inspect on the next visit' },
	replace: { label: 'Replace soon', color: '#e8710a', description: 'Plan a rebolting day' },
	urgent: { label: 'Urgent', color: '#d43a2f', description: 'Fix before the next busy weekend' }
};

export function bandFor(score: number): Band {
	if (score >= 75) return 'urgent';
	if (score >= 50) return 'replace';
	if (score >= 25) return 'watch';
	return 'good';
}

export interface OpenReport {
	issue: Issue;
	severity: Severity;
}

export interface BoltFacts {
	kind: BoltKind;
	position: number;
	/** Total number of bolts (including the anchor) on the route. */
	routeBoltCount: number;
	openReports: OpenReport[];
	hardware: {
		installedYear: number;
		steelGrade: SteelGrade;
		method: Method;
	} | null;
	/** Year the route was bolted if no installation was logged. */
	routeBoltedYear: number | null;
	/** Crag-wide fallback for the bolting year. */
	cragBoltedYear: number | null;
	environment: Environment;
	/** Most recent date anyone looked at this bolt (any report, including "looks good"). */
	lastInspected: Date | null;
}

export interface BoltRisk {
	condition: number;
	age: number;
	ageYears: number | null;
	expectedLifeYears: number;
	likelihood: number;
	consequence: number;
	hazard: number;
	band: Band;
	confidence: 'high' | 'low';
	reasons: string[];
}

// Severity "High: replace soon" lands in the replace-soon band on its own; it becomes urgent
// when the bolt is also old, low on the route, an anchor, or confirmed by a second report.
const SEVERITY_SCORE: Record<Severity, number> = { 0: 0, 1: 15, 2: 40, 3: 62, 4: 100 };

/**
 * Expected service life in years before hardware should be replaced.
 * Sources: UIAA and Access Fund guidance on corrosion; plated and 304 steel suffer
 * stress corrosion cracking near the sea, so their life collapses on coastal crags.
 */
const LIFESPAN: Record<Exclude<SteelGrade, 'unknown'>, Record<Environment, number>> = {
	plated: { inland: 25, humid: 15, coastal: 6, desert: 30, alpine: 25 },
	'304': { inland: 40, humid: 30, coastal: 12, desert: 45, alpine: 40 },
	'316': { inland: 50, humid: 40, coastal: 25, desert: 50, alpine: 50 },
	hcr: { inland: 60, humid: 60, coastal: 50, desert: 60, alpine: 60 },
	titanium: { inland: 80, humid: 80, coastal: 70, desert: 80, alpine: 80 }
};

/** Mechanical bolts loosen and corrode at the sleeve; glue-ins last longer. */
const METHOD_FACTOR: Record<Method, number> = { 'glue-in': 1, mechanical: 0.85, unknown: 0.9 };

/** Without a logged installation, assume the steel typical for the era. */
export function assumedSteel(year: number): Exclude<SteelGrade, 'unknown'> {
	if (year < 1995) return 'plated';
	if (year < 2010) return '304';
	return '316';
}

export function expectedLife(
	steel: SteelGrade,
	method: Method,
	environment: Environment,
	installedYear: number | null
): number {
	const grade = steel === 'unknown' ? assumedSteel(installedYear ?? 1990) : steel;
	return Math.round(LIFESPAN[grade][environment] * METHOD_FACTOR[method]);
}

/** 0 when new, 70 at the end of expected life, 100 at 1.5× expected life. */
export function ageScore(ageYears: number, lifeYears: number): number {
	const ratio = Math.max(0, ageYears) / Math.max(1, lifeYears);
	if (ratio <= 1) return 70 * ratio * ratio;
	return Math.min(100, 70 + 60 * (ratio - 1));
}

export function conditionScore(reports: OpenReport[]): number {
	const problems = reports.filter((r) => r.issue !== 'ok' && r.severity > 0);
	if (problems.length === 0) return 0;
	const worst = Math.max(...problems.map((r) => SEVERITY_SCORE[r.severity]));
	// Each extra climber reporting the same bolt makes the problem more certain.
	return Math.min(100, worst + 8 * (problems.length - 1));
}

export function consequenceFor(kind: BoltKind, position: number): number {
	if (kind === 'anchor') return 1.5; // everyone lowers off it
	if (position <= 2) return 1.25; // ground-fall or ledge-fall zone
	return 1;
}

const AGE_WEIGHT = 0.6; // age counts for less than a climber's eyes on the bolt
const AGE_ONLY_CAP = 74; // highest score in the replace-soon band
const UNKNOWN_AGE_SCORE = 35;
const STALE_INSPECTION_YEARS = 3;

function round1(n: number) {
	return Math.round(n * 10) / 10;
}

export function scoreBolt(facts: BoltFacts, now: Date = new Date()): BoltRisk {
	const reasons: string[] = [];
	const year = now.getUTCFullYear();

	const condition = conditionScore(facts.openReports);
	if (condition > 0) {
		const n = facts.openReports.filter((r) => r.issue !== 'ok' && r.severity > 0).length;
		reasons.push(`${n} open report${n === 1 ? '' : 's'}`);
	}

	const installedYear =
		facts.hardware?.installedYear ?? facts.routeBoltedYear ?? facts.cragBoltedYear ?? null;
	const steel = facts.hardware?.steelGrade ?? 'unknown';
	const method = facts.hardware?.method ?? 'unknown';
	const life = expectedLife(steel, method, facts.environment, installedYear);

	let age: number;
	let ageYears: number | null = null;
	if (installedYear === null) {
		age = UNKNOWN_AGE_SCORE;
		reasons.push('install date unknown');
	} else {
		ageYears = Math.max(0, year - installedYear);
		age = ageScore(ageYears, life);
		if (ageYears >= life) reasons.push(`${ageYears} yrs old, past ~${life} yr life`);
		else if (age >= 25) reasons.push(`${ageYears} of ~${life} yrs used`);
	}

	const likelihood = 100 * (1 - (1 - condition / 100) * (1 - (AGE_WEIGHT * age) / 100));
	const consequence = consequenceFor(facts.kind, facts.position);
	// Without a report, age is a planning signal: it can say "replace soon" but never "urgent".
	const cap = condition > 0 ? 100 : AGE_ONLY_CAP;
	const hazard = Math.min(cap, likelihood * consequence);
	if (consequence > 1 && hazard >= 25) {
		reasons.push(facts.kind === 'anchor' ? 'anchor: no backup' : 'low clip: ground-fall zone');
	}

	const staleCutoff = new Date(now);
	staleCutoff.setUTCFullYear(year - STALE_INSPECTION_YEARS);
	const inspectedRecently = facts.lastInspected !== null && facts.lastInspected >= staleCutoff;
	const confidence = facts.hardware !== null || inspectedRecently ? 'high' : 'low';

	return {
		condition: round1(condition),
		age: round1(age),
		ageYears,
		expectedLifeYears: life,
		likelihood: round1(likelihood),
		consequence,
		hazard: round1(hazard),
		band: bandFor(hazard),
		confidence,
		reasons
	};
}

/** Busy routes get fixed first: traffic 1-5 maps to 0.6×-1.4×. */
export function trafficFactor(traffic: number): number {
	const t = Math.min(5, Math.max(1, Math.round(traffic)));
	return 0.6 + 0.2 * (t - 1);
}

export interface RouteRisk {
	hazard: number;
	priority: number;
	band: Band;
	boltsByBand: Record<Band, number>;
	worstBoltIndex: number | null;
	openReports: number;
	lowConfidence: number;
}

export function scoreRoute(
	bolts: { risk: BoltRisk; openReports: number }[],
	traffic: number
): RouteRisk {
	const boltsByBand: Record<Band, number> = { good: 0, watch: 0, replace: 0, urgent: 0 };
	let worst = 0;
	let worstBoltIndex: number | null = null;
	let flagged = 0;
	let openReports = 0;
	let lowConfidence = 0;

	bolts.forEach((b, i) => {
		boltsByBand[b.risk.band]++;
		openReports += b.openReports;
		if (b.risk.confidence === 'low') lowConfidence++;
		if (b.risk.hazard >= 50) flagged++;
		if (b.risk.hazard > worst) {
			worst = b.risk.hazard;
			worstBoltIndex = i;
		}
	});

	// A route with three bad bolts is worse than one with a single bad bolt. Unreported
	// routes stay below "urgent" however many old bolts they have.
	const hazard = Math.min(
		openReports > 0 ? 100 : AGE_ONLY_CAP,
		worst + 5 * Math.max(0, flagged - 1)
	);
	return {
		hazard: round1(hazard),
		priority: round1(hazard * trafficFactor(traffic)),
		band: bandFor(hazard),
		boltsByBand,
		worstBoltIndex,
		openReports,
		lowConfidence
	};
}

export interface CragHealth {
	/** 100 = every route healthy. */
	health: number;
	band: Band;
	routesByBand: Record<Band, number>;
	routeCount: number;
	openReports: number;
}

export function scoreCrag(routes: { risk: RouteRisk; traffic: number }[]): CragHealth {
	const routesByBand: Record<Band, number> = { good: 0, watch: 0, replace: 0, urgent: 0 };
	let weighted = 0;
	let weights = 0;
	let openReports = 0;
	for (const r of routes) {
		routesByBand[r.risk.band]++;
		const w = trafficFactor(r.traffic);
		weighted += r.risk.hazard * w;
		weights += w;
		openReports += r.risk.openReports;
	}
	const meanHazard = weights === 0 ? 0 : weighted / weights;
	const worst = routes.reduce((m, r) => Math.max(m, r.risk.hazard), 0);
	// Blend the average with the worst route so a single urgent anchor shows up on the map.
	const hazard = 0.7 * meanHazard + 0.3 * worst;
	return {
		health: Math.round(100 - hazard),
		band: bandFor(hazard),
		routesByBand,
		routeCount: routes.length,
		openReports
	};
}
