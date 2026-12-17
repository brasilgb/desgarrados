#!/usr/bin/env python3
"""Rastreia as páginas públicas, só com GET, e confere o que os buscadores recebem (DESG-24).

  rastrear.py http://127.0.0.1:8000 [relatorio.json]

Parte da home e do sitemap, segue os links internos e lê o HTML do servidor, sem JavaScript: o que
aparece aqui veio da renderização SSR. Sai com erro se houver algum problema.
"""
import collections, html, json, re, ssl, sys, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = sys.argv[1].rstrip('/')
SKIP = re.compile(r'^/(admin|login|register|logout|settings|dashboard|forgot-password|storage|build|images|fonts|up)\b|\.(ics|xml|txt|webp|jpg|png|svg|ico|js|css)$|^/agenda-regional/[^/]+/corrigir|^/jogos/mesas/')
context = ssl.create_default_context()
context.check_hostname = False
context.verify_mode = ssl.CERT_NONE  # aceita certificado de ambiente de teste


class Keep(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


opener = urllib.request.build_opener(Keep, urllib.request.HTTPSHandler(context=context))


def get(path):
    request = urllib.request.Request(BASE + urllib.parse.quote(path, safe='/?=&%:+~#,;@-._'), headers={'User-Agent': 'ensaio/1.0'})
    try:
        with opener.open(request, timeout=60) as response:
            return response.status, dict((k.lower(), v) for k, v in response.headers.items()), response.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as error:
        return error.code, dict((k.lower(), v) for k, v in error.headers.items()), error.read().decode('utf-8', 'replace')


def meta(page, key):
    found = re.findall(r'<meta[^>]*(?:name|property)="' + re.escape(key) + r'"[^>]*>', page)
    return [html.unescape(re.search(r'content="([^"]*)"', tag).group(1)) for tag in found if 'content="' in tag]


def types(value):
    if isinstance(value, list):
        return [t for item in value for t in types(item)]
    if isinstance(value, dict):
        own = value.get('@type')
        return ([own] if isinstance(own, str) else own or []) + [t for item in value.values() for t in types(item)]
    return []


def read(path):
    status, headers, page = get(path)
    body = re.sub(r'<script\b.*?</script>|<style\b.*?</style>', ' ', page, flags=re.S)
    main = re.search(r'<main\b.*?</main>', body, re.S)
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', main.group(0) if main else '')))
    data, broken = [], 0
    for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', page, re.S):
        try:
            data.append(json.loads(block))
        except ValueError:
            broken += 1
    def internal(source):
        found = set()
        for href in re.findall(r'<a\b[^>]*href="([^"]+)"', source):
            href = html.unescape(href)
            if href.startswith(BASE):
                href = href[len(BASE):] or '/'
            if href.startswith('/') and not href.startswith('//'):
                found.add(href.split('#')[0])
        return found
    links, inner = internal(body), internal(main.group(0) if main else '')
    title = re.findall(r'<title[^>]*>(.*?)</title>', page, re.S)
    canonical = re.findall(r'<link[^>]*rel="canonical"[^>]*href="([^"]+)"', page) + re.findall(r'<link[^>]*href="([^"]+)"[^>]*rel="canonical"', page)
    return {'path': path, 'status': status, 'location': headers.get('location'), 'robots_header': headers.get('x-robots-tag'), 'robots': meta(page, 'robots'),
            'title': [html.unescape(t) for t in title], 'description': meta(page, 'description'), 'canonical': canonical, 'og': {k: meta(page, 'og:' + k) for k in ('title', 'description', 'url', 'image', 'type', 'locale', 'site_name', 'image:width', 'image:height')},
            'twitter': meta(page, 'twitter:card'), 'types': sorted(set(types(data))), 'broken_json': broken, 'data': data, 'h1': len(re.findall(r'<h1\b', body)), 'words': len(text.split()), 'ssr': bool(main), 'links': sorted(links), 'inner': sorted(inner),
            'images_without_alt': len([t for t in re.findall(r'<img\b[^>]*>', body) if ' alt=' not in t]), 'bytes': len(page), 'text': text}


def main():
    status, _, sitemap = get('/sitemap.xml')
    assert status == 200, 'sitemap'
    listed = [html.unescape(u) for u in re.findall(r'<loc>(.*?)</loc>', sitemap)]
    outside = [u for u in listed if not u.startswith(BASE)]
    listed = [u[len(BASE):] or '/' if u.startswith(BASE) else urllib.parse.urlparse(u).path or '/' for u in listed]
    pages, queue = {}, set(listed) | {'/'}
    while queue:
        with ThreadPoolExecutor(4) as pool:
            for page in pool.map(read, sorted(queue)):
                pages[page['path']] = page
        found = {l for p in pages.values() if p['status'] == 200 for l in p['links']} | {p['location'].replace(BASE, '') for p in pages.values() if p['location'] and p['location'].startswith((BASE, '/'))}
        queue = {l for l in found if l not in pages and not SKIP.search(l.split('?')[0])}
        # Filtros e buscas não são páginas: basta uma amostra de cada endereço.
        seen = {p.split('?')[0] for p in pages if '?' in p}
        sample = {}
        for link in sorted(queue):
            if '?' in link and not re.fullmatch(r'[^?]+\?page=\d+', link):
                queue.discard(link)
                if link.split('?')[0] not in seen:
                    sample.setdefault(link.split('?')[0], link)
        queue |= set(sample.values())

    problems = collections.defaultdict(list)
    linked = collections.defaultdict(set)
    inner = collections.defaultdict(set)
    for page in pages.values():
        for link in page['links']:
            linked[link].add(page['path'])
        for link in page['inner']:
            if link != page['path']:
                inner[link].add(page['path'])
    if outside:
        problems['sitemap_outro_dominio'] = outside[:3]
    indexable = []
    for path, page in pages.items():
        if page['status'] >= 400:
            problems['link_quebrado'].append([path, page['status'], sorted(linked[path])[:3]])
            continue
        if page['status'] >= 300:
            if path in listed:
                problems['sitemap_redireciona'].append(path)
            elif linked[path]:
                problems['link_para_redirecionamento'].append([path, sorted(linked[path])[:3]])
            continue
        hidden = any('noindex' in r for r in page['robots']) or ('follow' in (page['robots_header'] or '') and 'nofollow' not in (page['robots_header'] or ''))
        page['hidden'] = hidden
        if not page['ssr']:
            problems['sem_ssr'].append(path)
        if page['h1'] != 1:
            problems['h1'].append([path, page['h1']])
        if any('nofollow' in r for r in page['robots']):
            continue  # conta e painel: fora dos buscadores por inteiro
        for key in ('title', 'description', 'canonical'):
            if len(page[key]) != 1 or not page[key][0].strip():
                problems[key + '_unico'].append([path, len(page[key])])
        for key in ('title', 'description', 'url', 'image', 'type', 'locale', 'site_name'):
            if len(page['og'][key]) != 1:
                problems['og_' + key].append(path)
        if page['broken_json']:
            problems['json_ld_invalido'].append(path)
        if page['images_without_alt']:
            problems['imagem_sem_alt'].append(path)
        if hidden:
            if path in listed:
                problems['sitemap_noindex'].append(path)
            continue
        indexable.append(path)
        if page['canonical'] and page['canonical'][0] != BASE + (path if path != '/' else '/') and page['canonical'][0] != BASE + path.rstrip('/'):
            problems['canonical_diferente'].append([path, page['canonical'][0]])
        if '?' not in path and path not in listed:
            problems['fora_do_sitemap'].append(path)
        if page['words'] < 60:
            problems['pouco_texto'].append([path, page['words']])
        if path != '/' and 'BreadcrumbList' not in page['types']:
            problems['sem_breadcrumb'].append(path)
        if path != '/' and not linked[path] - {path}:
            problems['orfa'].append(path)
    for key in ('title', 'description', 'text'):
        groups = collections.defaultdict(list)
        for path in indexable:
            value = pages[path][key]
            groups[value if isinstance(value, str) else (value or [''])[0]].append(path)
        repeated = [v for v in groups.values() if len(v) > 1]
        if repeated:
            problems['repetido_' + key] = repeated
    weak = sorted(p for p in indexable if '?' not in p and len(inner[p]) <= 1)
    report = {'paginas': len(pages), 'indexaveis': len(indexable), 'no_sitemap': len(listed), 'problemas': problems, 'ate_um_link_no_conteudo': weak,
              'tipos': collections.Counter(t for p in indexable for t in pages[p]['types']), 'paginas_detalhe': {p: {k: v for k, v in d.items() if k not in ('links', 'inner', 'text', 'data')} for p, d in pages.items()}}
    if len(sys.argv) > 2:
        json.dump(report, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    print(f"{len(pages)} páginas lidas, {len(indexable)} indexáveis, {len(listed)} no sitemap")
    for key, items in sorted(problems.items()):
        print(f'- {key}: {len(items)}', json.dumps(items[:12], ensure_ascii=False))
    print(f'até um link no conteúdo: {len(weak)}', weak[:40])
    print('dados estruturados:', dict(report['tipos']))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
