# Produção: preparar, publicar e voltar atrás

Guia escrito na DESG-19. Os passos foram ensaiados em um ambiente local isolado (MySQL 8.4, PHP-FPM, Nginx com HTTPS, SSR, worker, scheduler, Redis e servidor de jogos). **A VPS real não foi acessada**: os nomes de serviços, volumes e caminhos abaixo são os do ensaio e precisam ser conferidos com os de lá antes de usar.

Nos comandos, `app`, `worker`, `scheduler`, `ssr`, `nginx`, `mysql`, `redis` e `game-server` são serviços do Docker Compose, e `desgarrados_public` é o volume da pasta `public/`.

## 1. Variáveis

| Variável | Valor em produção | Se faltar |
| --- | --- | --- |
| `APP_ENV`, `APP_DEBUG` | `production`, `false` | Busca bloqueada e erros expostos |
| `APP_URL` | `https://desgarrados.com.br`, sem barra no fim | Links e e-mails com endereço errado |
| `APP_KEY` | A mesma de hoje. Nunca gere outra | Sessões e dados cifrados se perdem |
| `TRUSTED_PROXIES` | Rede ou IP do proxy que termina o HTTPS, por exemplo `10.77.0.0/24` | CSS e JS saem com `http://` e o navegador os bloqueia; todos os visitantes dividem o mesmo limite de acessos |
| `SESSION_SECURE_COOKIE` | `true` | O cookie poderia ir por HTTP |
| `LOG_CHANNEL`, `LOG_LEVEL` | `stderr`, `warning` | Registro dentro do contêiner, perdido na troca |
| `MAIL_*`, `MAIL_FROM_ADDRESS` | Servidor de e-mail real | Confirmação de conta e nova senha não chegam |
| `QUEUE_CONNECTION`, `CACHE_STORE`, `SESSION_DRIVER` | `database` | |
| `INERTIA_SSR_ENABLED`, `INERTIA_SSR_URL` | `true`, `http://ssr:13714` | As páginas só são montadas no navegador |
| `INERTIA_DEVTOOLS_ENABLED` | Não definir | Com `true`, dados das telas ficam acessíveis |
| `GAMES_INTERNAL_SECRET` | 32 caracteres ou mais, igual no portal e no servidor de jogos | Mesas online indisponíveis |
| `GAMES_SERVER_INTERNAL_URL` | `http://game-server:8091` | Idem |
| `ALLOWED_ORIGINS` (servidor de jogos) | Só `https://desgarrados.com.br` | Outro site poderia tentar abrir conexão |
| `TRUSTED_PROXIES` (servidor de jogos) | Quantos proxies há na frente: `1` ou `2` | Todos dividem o limite de conexões de um IP |
| `ADS_COUNTRY_HEADER` | Vazio. Ver a seção 10 | Nenhum anúncio aparece |

Nenhum segredo vai para o Git nem para a imagem.

## 2. Cópia de segurança

Sempre antes de publicar. Guarde fora do servidor: a cópia contém dados pessoais.

```bash
D=/var/backups/desgarrados/$(date +%Y%m%d-%H%M); mkdir -p -m 700 $D
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --quick --routines --no-tablespaces "$MYSQL_DATABASE"' | gzip > $D/banco.sql.gz
docker compose exec -T app tar -C /var/www/html/storage -czf - app > $D/arquivos.tar.gz
gzip -t $D/banco.sql.gz && tar -tzf $D/arquivos.tar.gz >/dev/null && (cd $D && sha256sum * > SHA256SUMS && ls -l)
```

Prove que ela volta, em um banco **novo**, sem tocar no atual:

```bash
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "CREATE DATABASE prova_restauracao"'
gunzip -c $D/banco.sql.gz | docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot prova_restauracao'
```

No ensaio, as 57 tabelas voltaram com somas de verificação idênticas.

## 3. Publicação

```bash
# 1. Guardar a imagem atual, para poder voltar
docker image tag desgarrados:atual desgarrados:anterior

# 2. Construir. O Dockerfile já gera o frontend e o SSR (npm run build:ssr)
docker build -t desgarrados:atual .
docker build -t desgarrados-jogos:atual -f services/game-server/Dockerfile .

# 3. Banco, com a imagem nova, antes de trocar os contêineres
docker compose run --rm app php artisan migrate:status
docker compose run --rm app php artisan migrate --force

# 4. Trocar, recriando o volume de public/ (ver o aviso abaixo)
docker compose rm -sf app worker scheduler ssr nginx
docker volume rm desgarrados_public
docker compose up -d
docker compose exec -T app php artisan storage:link
docker compose exec -T nginx nginx -s reload

# 5. Correções de texto do acervo: primeiro a simulação
docker compose exec -T -u www-data app php artisan desgarrados:editorial-import --update --dry-run
docker compose exec -T -u www-data app php artisan desgarrados:editorial-import --update
```

- **Cópias responsivas das imagens (DESG-21):** depois da migração, rode `docker compose exec -T -u www-data app php artisan media:variantes`. Ele cria as versões WebP de 480, 768 e 1280 px das imagens públicas e apaga as cópias de imagens que deixaram de ser públicas. Imagens novas já ganham as cópias no envio.
- **Receitas e Cultura Regional (DESG-20 e DESG-21):** a importação com `--update` cria as seções, as categorias de receitas e os textos novos **como rascunho**. Nada disso aparece ao público antes de alguém publicar pelo painel.
- **Agenda Regional (DESG-22):** depois da migração, rode `docker compose exec -T -u www-data app php artisan agenda:fontes`. As fontes entram inativas; ative no painel depois de uma simulação. O worker precisa estar no ar, e `AGENDA_AUTO_PUBLISH` deve continuar `false` até decisão em contrário. Detalhes em `docs/agenda-regional.md`.
- **Divulgue seu evento (DESG-23):** antes de abrir ao público, configure `AGENDA_FORMULARIO` só no fim (o padrão em produção é fechado), `MAIL_MAILER=smtp` e as `MAIL_*`, com o worker e o agendador no ar. Sem isso, o link de confirmação não chega. Com `MAIL_MAILER=log`, o link iria para o log. O roteiro de conferência está em `docs/agenda-regional.md`, em "Antes de abrir ao público".
- **O volume de `public/` não se atualiza sozinho.** Com o volume antigo, as imagens retiradas na revisão de direitos continuavam abrindo pelo endereço direto, e a imagem nova da home faltava. Por isso ele é recriado. O volume de `storage/app`, com os envios, **nunca** é apagado.
- **Rode os comandos como `www-data`** (`-u www-data`), para não deixar em `storage` arquivos que o portal não consegue mudar. Só o `storage:link` usa o root.
- **Recarregue o Nginx** depois de recriar o `app`. Ele guarda o IP antigo e responde 502.
- **Migre antes** de subir `worker`, `scheduler` e `game-server`. Sem as tabelas, eles param; use `restart: unless-stopped`.
- `--update` só altera itens importados que ninguém editou no painel. Se a equipe editou a página da Festa da Uva, corrija à mão: 35ª edição, e não 95ª.
- Em um banco novo, rode `campeira:sync ibge_locations` antes da importação, para vincular os municípios.

## 4. Serviços

| Serviço | Comando | Observação |
| --- | --- | --- |
| `app` | `php-fpm -F` | Porta 9000, só na rede interna |
| `worker` | `php artisan queue:work --sleep=3 --tries=3 --max-time=3600` | E-mails e tarefas em segundo plano |
| `scheduler` | `php artisan schedule:work` | Um só. Sem ele, campeonatos não andam e a limpeza de 30 dias não acontece |
| `ssr` | `node bootstrap/ssr/ssr.js` | `INERTIA_SSR_HOST=0.0.0.0`, só na rede interna |
| `game-server` | imagem própria | `hostname` fixo; portas 8090 (jogo) e 8091 (interna) sem publicar na internet |
| `redis` | `--save "" --appendonly no --maxmemory-policy noeviction` | Só para os jogos |

No ensaio, sem carga, o conjunto usou cerca de 450 MB de memória.

## 5. Nginx, HTTPS e WebSocket

```nginx
map $http_upgrade $connection_upgrade { default upgrade; '' close; }

server {
    listen 443 ssl;
    http2 on;
    server_name desgarrados.com.br;          # nome exato, sem curinga
    server_tokens off;
    root /var/www/html/public;
    client_max_body_size 12m;
    # add_header Strict-Transport-Security "max-age=31536000" always;  # ligue quando o HTTPS estiver estável

    gzip on; gzip_vary on; gzip_comp_level 5; gzip_min_length 1024; gzip_proxied any;
    gzip_types text/css application/javascript application/json image/svg+xml application/manifest+json application/xml text/plain;

    location ^~ /internal/ { return 404; }   # só o servidor de jogos, pela rede interna
    location = /ws/jogos {
        proxy_pass http://game-server:8090/mesa;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 75s;              # o servidor fala a cada 10 s
        proxy_send_timeout 75s;
    }
    location ~ /\.(?!well-known/) { return 404; }
    location ^~ /build/assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }
    location ^~ /images/       { add_header Cache-Control "public, max-age=604800"; try_files $uri =404; }
    location ^~ /storage/      { add_header Cache-Control "public, max-age=3600"; add_header X-Content-Type-Options nosniff; try_files $uri =404; }
    location / { try_files $uri /index.php?$query_string; }
    location = /index.php {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        fastcgi_param HTTP_X_VISITOR_COUNTRY "";   # ver a seção 10
        fastcgi_pass app:9000;
    }
    location ~ \.php$ { return 404; }
}

server {                                      # rede interna: servidor de jogos → portal
    listen 8080;
    location ^~ /internal/ {
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME /var/www/html/public/index.php;
        fastcgi_param SCRIPT_NAME /index.php;
        fastcgi_pass app:9000;
    }
    location / { return 404; }
}
```

- Havendo **outro proxy** na frente, ele precisa enviar `Host`, `X-Forwarded-Proto: https` e `X-Forwarded-For`, e repassar `Upgrade` e `Connection`. Neste caso, use `$proxy_add_x_forwarded_for` em `/ws/jogos`.
- Com o proxy na frente, o `X-Forwarded-For` recebido do visitante deve ser **substituído**, não somado.
- As páginas não têm limite de visitas próprio. Se houver abuso em `/?q=`, `/localidades/municipios`, `/minha-regiao` ou `/calendario-rural`, use `limit_req` no Nginx.

## 6. Cache e compressão

- `/build/assets/`: um ano, imutável (o nome muda a cada build). Páginas: `no-cache, private`. Não coloque cache de CDN nas páginas: elas levam a sessão.
- A imagem roda `php artisan optimize` ao iniciar. Depois de mudar uma variável, **recrie** o contêiner; só reiniciar não basta.

## 7. Robots e sitemap

```bash
curl -s https://desgarrados.com.br/robots.txt      # com "Sitemap: https://…" e sem "Disallow: /" sozinho
curl -s https://desgarrados.com.br/sitemap.xml | grep -c '<loc>'
```

Com outro `APP_ENV`, o portal bloqueia a busca de propósito: ambiente de testes nunca deve usar `production` em endereço público.

## 8. Conferência depois de publicar

```bash
B=https://desgarrados.com.br
for u in / /up /jogos /jogos/salao /jogos/truco-gaucho /ferramentas /contribua /login; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done            # tudo 200
for u in /ads.txt /.env /composer.json /internal/jogos/ping /inertia-devtools; do curl -s -o /dev/null -w "%{http_code} $u\n" $B$u; done                 # tudo 404
for i in hero-cultura hero-home hero-nossa-terra hero-sobre; do curl -s -o /dev/null -w "%{http_code} $i\n" $B/images/brand/$i.webp; done               # tudo 404
curl -s $B/ | grep -c 'http://desgarrados'          # 0
curl -sI $B/ | grep -iE 'x-content-type|x-frame|content-security|set-cookie'
docker compose ps; docker compose logs --since 10m app worker scheduler game-server | grep -iE 'error|exception'
docker compose exec -T -u www-data app php artisan queue:failed
```

Depois, à mão: entrar no painel, pedir uma nova senha (o e-mail chega, em português, com o endereço certo), jogar contra o computador e abrir uma mesa com dois aparelhos.

## 9. Auditoria de direitos no banco de produção

Primeiro **só simula**:

```bash
docker compose exec -T -u www-data app php artisan desgarrados:auditoria-autoral --relatorio=/var/www/html/storage/app/private/auditoria.json
```

O comando não grava nada no banco. Leia a lista do que sairia. Depois da cópia de segurança e da aprovação de quem responde pelo portal:

```bash
docker compose exec -T -u www-data app php artisan desgarrados:auditoria-autoral --aplicar
```

Com `--aplicar`, ele guarda uma cópia em `storage/app/private/auditoria-autoral/` antes de mudar e tira do portal o que não tem comprovação. Nada é apagado: o painel permite corrigir os direitos e publicar de novo. Página retirada responde 410.

Arquivo retirado pode continuar por um tempo no cache de um CDN e nos buscadores: limpe o CDN e peça a remoção no Search Console.

## 10. País do visitante (anúncios continuam desligados)

Não é preciso para publicar. Quando os anúncios forem aprovados:

- **Cloudflare**, com o proxy ligado e a geolocalização por IP ativa: `ADS_COUNTRY_HEADER=CF-IPCountry`. O servidor deve aceitar conexões **só** dos endereços do Cloudflare; senão, qualquer um escreve o cabeçalho.
- **Nginx com base de países** (`geoip2`): `fastcgi_param HTTP_X_VISITOR_COUNTRY $geoip2_country_code;` e `ADS_COUNTRY_HEADER=X-Visitor-Country`. O Nginx sempre sobrescreve o que o visitante mandar.

Sem país conhecido, ninguém vê anúncio. Veja `docs/publicidade.md`.

## 11. Voltar atrás

```bash
# Só o código: basta na maioria dos casos
docker image tag desgarrados:anterior desgarrados:atual
docker compose rm -sf app worker scheduler ssr nginx && docker volume rm desgarrados_public
docker compose up -d && docker compose exec -T app php artisan storage:link && docker compose exec -T nginx nginx -s reload
```

- **Não rode `migrate:rollback`.** No ensaio, o código da DESG-17 funcionou com o banco novo.
- A versão anterior não lê `TRUSTED_PROXIES`. Atrás de outro proxy, ela só gera endereços `https://` se o Nginx informar `fastcgi_param HTTPS on;`. Confira como está hoje na VPS e mantenha.
- A imagem antiga traz de volta as imagens retiradas por direitos autorais e os defeitos de segurança corrigidos. Se precisar dela, bloqueie `/images/brand/hero-{cultura,home,nossa-terra,sobre}*` no Nginx e volte à versão nova assim que puder.
- **Banco**: só se houver perda de dados. Restaure em um banco novo, confira e aponte `DB_DATABASE` para ele. Tudo o que entrou depois da cópia se perde.

## 12. Lista de conferência

- [ ] Cópia do banco e dos arquivos feita, guardada fora do servidor e restaurada em um banco de prova
- [ ] Espaço em disco para duas imagens
- [ ] Variáveis da seção 1 conferidas, com `TRUSTED_PROXIES` e e-mail real
- [ ] Imagem anterior marcada como `:anterior`
- [ ] Migração aplicada; volume de `public/` recriado; `storage:link`; Nginx recarregado
- [ ] Conferência da seção 8 sem falhas
- [ ] Auditoria de direitos simulada, lida e aprovada, e só então aplicada
- [ ] Dados do controlador, e-mail de contato e data de vigência da política preenchidos no painel
- [ ] Verificação em duas etapas ligada em todas as contas da equipe
- [ ] AdSense e apoio por Pix desligados

A lista de abertura do portal, com as decisões editoriais e de privacidade, está em `docs/lancamento.md`.
