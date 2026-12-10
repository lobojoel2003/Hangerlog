// Shared vocabulary for bolts, reports and hardware. Used by both server and client.

export const ROLES = ['climber', 'rebolter', 'steward', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
	climber: 'Climber',
	rebolter: 'Rebolter',
	steward: 'Steward',
	admin: 'Admin'
};

export type Action =
	| 'report' // file a bolt condition report
	| 'log-installation' // record replacement hardware
	| 'triage' // acknowledge, resolve or dismiss reports
	| 'edit-topo' // place bolts on a photo topo, add or remove bolts
	| 'manage-crags' // create crags and routes, import from OpenBeta
	| 'view-grant-report'
	| 'manage-users';

const ROLE_RANK: Record<Role, number> = { climber: 0, rebolter: 1, steward: 2, admin: 3 };

const ACTION_MIN_ROLE: Record<Action, Role> = {
	report: 'climber',
	'log-installation': 'rebolter',
	triage: 'rebolter',
	'edit-topo': 'rebolter',
	'manage-crags': 'steward',
	'view-grant-report': 'steward',
	'manage-users': 'admin'
};

export function can(role: Role | null | undefined, action: Action): boolean {
	if (!role) return false;
	return ROLE_RANK[role] >= ROLE_RANK[ACTION_MIN_ROLE[action]];
}

export function isRole(value: unknown): value is Role {
	return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Condition reports
// ---------------------------------------------------------------------------

export const ISSUES = [
	'ok',
	'spinner',
	'rust',
	'cracked_hanger',
	'loose_nut',
	'worn_anchor',
	'missing',
	'glue_failure',
	'rock_damage',
	'other'
] as const;
export type Issue = (typeof ISSUES)[number];

export interface IssueInfo {
	label: string;
	hint: string;
	/** Severity pre-selected in the report form. */
	defaultSeverity: Severity;
}

export const ISSUE_INFO: Record<Issue, IssueInfo> = {
	ok: { label: 'Looks good', hint: 'Inspected, no problems found', defaultSeverity: 0 },
	spinner: {
		label: 'Spinner',
		hint: 'Bolt or hanger turns in the hole',
		defaultSeverity: 3
	},
	rust: {
		label: 'Rust / corrosion',
		hint: 'Surface rust, pitting or bleeding',
		defaultSeverity: 2
	},
	cracked_hanger: {
		label: 'Cracked hanger',
		hint: 'Visible crack in the hanger or ring',
		defaultSeverity: 4
	},
	loose_nut: { label: 'Loose nut', hint: 'Nut backed off, can be hand-turned', defaultSeverity: 2 },
	worn_anchor: {
		label: 'Worn anchor',
		hint: 'Grooved rings, chains or lowering hardware',
		defaultSeverity: 2
	},
	missing: { label: 'Missing hanger', hint: 'Hanger or bolt is gone', defaultSeverity: 3 },
	glue_failure: {
		label: 'Glue failure',
		hint: 'Glue-in moves, cracked or missing epoxy',
		defaultSeverity: 4
	},
	rock_damage: {
		label: 'Rock damage',
		hint: 'Fractured or hollow rock around the bolt',
		defaultSeverity: 3
	},
	other: { label: 'Other', hint: 'Anything else worth a look', defaultSeverity: 1 }
};

export const SEVERITIES = [0, 1, 2, 3, 4] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_INFO: Record<Severity, { label: string; hint: string }> = {
	0: { label: 'None', hint: 'No problem found' },
	1: { label: 'Low', hint: 'Cosmetic, keep an eye on it' },
	2: { label: 'Moderate', hint: 'Should be replaced in the next season' },
	3: { label: 'High', hint: 'Replace soon, clip with care' },
	4: { label: 'Critical', hint: 'Do not trust this bolt' }
};

export const REPORT_STATUSES = ['open', 'acknowledged', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

// ---------------------------------------------------------------------------
// Hardware
// ---------------------------------------------------------------------------

export const STEEL_GRADES = ['plated', '304', '316', 'hcr', 'titanium', 'unknown'] as const;
export type SteelGrade = (typeof STEEL_GRADES)[number];

export const STEEL_LABELS: Record<SteelGrade, string> = {
	plated: 'Zinc-plated steel',
	'304': 'Stainless 304',
	'316': 'Stainless 316',
	hcr: 'High corrosion resistant (HCR)',
	titanium: 'Titanium',
	unknown: 'Unknown'
};

export const METHODS = ['glue-in', 'mechanical', 'unknown'] as const;
export type Method = (typeof METHODS)[number];

export const METHOD_LABELS: Record<Method, string> = {
	'glue-in': 'Glue-in',
	mechanical: 'Mechanical (expansion)',
	unknown: 'Unknown'
};

export const ENVIRONMENTS = ['inland', 'humid', 'coastal', 'desert', 'alpine'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export const ENVIRONMENT_LABELS: Record<Environment, string> = {
	inland: 'Inland (temperate)',
	humid: 'Humid / forested',
	coastal: 'Coastal / sea cliff',
	desert: 'Desert / arid',
	alpine: 'Alpine'
};

export const BOLT_KINDS = ['bolt', 'anchor'] as const;
export type BoltKind = (typeof BOLT_KINDS)[number];

export const ROUTE_TYPES = ['sport', 'mixed', 'trad', 'top-rope'] as const;
export type RouteType = (typeof ROUTE_TYPES)[number];

export const TRAFFIC_LABELS: Record<number, string> = {
	1: 'Rarely climbed',
	2: 'Occasional',
	3: 'Moderate',
	4: 'Popular',
	5: 'Classic / very busy'
};

export function boltLabel(bolt: { kind: BoltKind; position: number; label?: string | null }) {
	if (bolt.label) return bolt.label;
	return bolt.kind === 'anchor' ? 'Anchor' : `Bolt ${bolt.position}`;
}
