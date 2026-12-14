export const resolveAppName = (value) => (typeof value === 'string' ? value.trim() : '') || 'Desgarrados';
export const appName = resolveAppName(import.meta.env?.VITE_APP_NAME);

export function pageTitle(title, name = appName) {
    const page = (title || '').trim();
    if (!page) return name;
    if (page === name || page.startsWith(`${name} | `) || page.endsWith(` | ${name}`) || page.endsWith(` — ${name}`) || page.endsWith(` - ${name}`)) return page;
    return `${page} | ${name}`;
}
