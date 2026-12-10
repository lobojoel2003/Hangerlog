import { ENVIRONMENTS, ROUTE_TYPES } from '#lib/domain.ts';
import { FormError, num, oneOf, required, str, uuid } from './form';
import type { CragInput, RouteInput } from './mutations';

function coords(form: FormData) {
	const lat = num(form, 'lat', { min: -90, max: 90 });
	const lng = num(form, 'lng', { min: -180, max: 180 });
	if ((lat === null) !== (lng === null))
		throw new FormError('Enter both latitude and longitude, or neither');
	return { lat, lng };
}

export function parseCrag(form: FormData): CragInput {
	return {
		name: required(form, 'name', 120),
		region: str(form, 'region', 120),
		description: str(form, 'description', 4000),
		environment: oneOf(form, 'environment', ENVIRONMENTS, 'inland'),
		defaultBoltedYear: num(form, 'defaultBoltedYear', { min: 1950, max: 2100, int: true }),
		organizationId: uuid(form, 'organizationId'),
		...coords(form)
	};
}

export function parseRoute(form: FormData): RouteInput {
	return {
		name: required(form, 'name', 120),
		grade: str(form, 'grade', 20),
		sector: str(form, 'sector', 120),
		routeType: oneOf(form, 'routeType', ROUTE_TYPES, 'sport'),
		lengthM: num(form, 'lengthM', { min: 1, max: 2000 }),
		traffic: num(form, 'traffic', { min: 1, max: 5, int: true }) ?? 3,
		boltedYear: num(form, 'boltedYear', { min: 1950, max: 2100, int: true }),
		firstAscent: str(form, 'firstAscent', 200),
		description: str(form, 'description', 4000),
		...coords(form)
	};
}
