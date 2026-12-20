// On GitHub Pages the site is served from /PersonalWebsite, not from the root.
// Next adds that prefix to its own links and scripts, but not to plain file
// paths in public/ (the resume, textures, logos), so those go through here.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const withBase = (path: string) => `${BASE_PATH}${path}`;
