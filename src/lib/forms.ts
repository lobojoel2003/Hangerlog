import type { SubmitFunction } from '$app/forms';

/**
 * Progressive enhancement for forms that post to an action on the page they are on.
 * SvelteKit 3 otherwise follows the submission like a native form would, which drops the
 * query string (such as the selected `?bolt=`) and resets scroll. This applies the result
 * in place instead and refreshes the page's data.
 */
export const stayOnPage: SubmitFunction = () => {
	return async ({ update }) => update({ navigate: false });
};
