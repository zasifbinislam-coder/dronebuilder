/** Next gives a repeated query parameter (?q=a&q=b) as an array: take the first value. */
export const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

/** The link when it is http(s), else null, so a bad row can never put a javascript: or data: link in the page. */
export const httpUrl = (u: string | null | undefined): string | null => (u && /^https?:\/\//i.test(u) ? u : null);
