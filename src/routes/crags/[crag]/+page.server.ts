import { error } from '@sveltejs/kit';
import { db } from '#lib/server/db.ts';
import { getCrag } from '#lib/server/queries.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const crag = await getCrag(db(), params.crag);
	if (!crag) error(404, 'Crag not found');
	return { crag };
};
