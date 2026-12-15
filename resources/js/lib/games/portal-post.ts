/** A POST without a body to the portal, with the protection against requests of other sites. */
export function portalPost(path: string): Promise<Response> {
    const token = document.cookie.split('; ').find(item => item.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length) ?? '';
    return fetch(path, { method: 'POST', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(token) } });
}
