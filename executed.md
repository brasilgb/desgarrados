# DESG-03 — SEO, indexação e renderização no servidor

Data: 14/12/2026. Ambiente: desenvolvimento local (host nativo, SQLite descartável no scratchpad). `correio.md` SHA-256: `b736543a3abef59b2d3466adad165ab786b6ecfcf5bd69d8839f70d7c671aa5c` (anterior `2b8508dd…`: mudou, então foi executado).
Sem push, deploy, acesso à VPS ou alteração da infra externa (`infra-abrasil`).

## 0. Preservação

Commit local de consolidação da DESG-02/02.1: `f9186da`. Ele inclui `executed.md` com o histórico. O `correio.md` da DESG-03 ficou fora do commit. Nada foi enviado ao remoto.

## 1. Arquitetura SSR

- Integração oficial do Inertia v3 (`@inertiajs/vite` 3.8 + `inertia-laravel` 3.5). Não há app paralela, e o frontend não foi reescrito.
- `resources/js/inertia-shared.tsx`: título, resolução de layout e providers compartilhados. `app.tsx` (navegador) e `ssr.tsx` (servidor) usam exatamente a mesma árvore, o que evita divergência de hidratação.
- `resources/js/ssr.tsx`: `createServer` com `host` e `port` lidos em tempo de execução (`INERTIA_SSR_HOST`, padrão `127.0.0.1`; `INERTIA_SSR_PORT`, padrão `13714`). O servidor do Inertia expõe `/render` e `/shutdown` sem autenticação, por isso o padrão é loopback.
- `vite.config.ts`: `ssr.noExternal: true`. O bundle `bootstrap/ssr/ssr.js` é autocontido (1,7 MB, 352 KB gzip) e roda só com Node, sem `node_modules`. Isso foi validado executando o bundle copiado para fora do projeto.
- `config/inertia.php`: SSR configurável por env, `bundle` explícito e `timeout` de 3 s.
- **Fallback:** com o processo SSR parado, o Laravel responde 200 renderizando no navegador (validado: TTFB de 34 ms, página e calculadora funcionais). Quando o processo volta, o SSR retoma sem reiniciar o PHP.
- **Áreas privadas fora do SSR** (`AppServiceProvider::configureServerSideRendering`): admin, settings, dashboard, login etc. usam a mesma lista de `AddRobotsHeaders::PRIVATE_PATHS`.
- **APIs de navegador:** `use-appearance` e `location-preference` já protegiam `window`/`localStorage`. Nenhum erro de SSR apareceu nas 172 URLs.

## 2. SEO

- Os metadados já existiam em `PortalSeo`/`JsonLd` (title, description, canonical absoluto, OG, Twitter, robots e JSON-LD). Com o SSR, eles agora saem na resposta HTTP inicial. A `<title>` do Blade só aparece no fallback, porque o `<x-inertia::head>` a substitui pelo head do SSR. Na prática há sempre exatamente um title, uma description e um canonical.
- **Ferramentas (17, com URLs preservadas):** cada uma ganhou `seoTitle` específico (ex.: "Conversor de peso: quilo, grama, tonelada e libra") e `method`, uma nova seção "Como a conta é feita" com as fórmulas conferidas em `regional-calculations.js`. Um título renomeado no admin continua tendo prioridade.
- **Fora de produção:** além do `robots.txt` (`Disallow: /`), toda resposta leva `X-Robots-Tag: noindex, nofollow`. O ambiente `testing` fica fora dessa regra para a suíte validar a política de produção.
- `.env.example`: documenta `APP_ENV=production` e `APP_URL` de produção, além das variáveis `INERTIA_SSR_*`.

## 3. PHPStan

Os 5 erros foram corrigidos na causa, sem supressão: as opções da CLI chegam como `mixed`. `ImportEditorialArchive` ganhou `stringOption()` e `json_encode` com `JSON_THROW_ON_ERROR`. `InstallFeaturesCommand` ganhou `providedAnswers()`, que valida que `--answers` é um objeto JSON. Resultado: 0 erros, nível 7.

## 4. Validação (local)

- **HTML sem JavaScript:** foram auditadas as 158 URLs do sitemap mais as seções extras (172 no total). Todas retornaram 200 com SSR, um title, uma description, canonical absoluto igual ao `<loc>`, OG e Twitter, exatamente um `<h1>`, `lang="pt-BR"` e JSON-LD válido. Não houve títulos nem descrições duplicados. Famílias cobertas: home, Nossa Terra, 17 ferramentas, 7 cadernos, 105 publicações, 11 coleções, guias, páginas institucionais e legais.
- **Exemplo real** (`/nossa-terra/ferramentas/area-rural`):
  ```html
  <title data-inertia="">Conversor de área rural: hectare, m² e alqueire | Desgarrados</title>
  <link rel="canonical" href="http://127.0.0.1:8765/nossa-terra/ferramentas/area-rural" data-inertia="canonical">
  ```
  O corpo traz o `<h1>`, "Para que serve", "Como usar", as fórmulas e até o resultado inicial da calculadora.
- **Hidratação (Chromium headless):** 29 páginas sem nenhum erro ou aviso de console nem divergência de hidratação. A calculadora recalcula depois da hidratação (2000 kg → 2 t). Na navegação Inertia após o SSR, o head é atualizado e mantém um único canonical.
- **Testes:** PHP 190 aprovados e 2 ignorados (de 192; foram adicionados `SsrRenderingTest` e o teste de `noindex` em staging). JS 26/26. TypeScript, Pint e PHPStan limpos. `git diff --check` só aponta espaços finais no `correio.md` (texto do correio, não alterado).
- **Ressalva:** a última rodada completa da suíte foi antes dos ajustes em `vite.config.ts` (`noExternal`), `Dockerfile` e `.env.example`. Depois deles, só o build SSR, a auditoria de HTML e a hidratação foram refeitos. Por decisão do usuário, os testes reais serão feitos em produção.

## 5. Desempenho (php -S single-thread, mesma base, 20 requisições por URL, mediana do TTFB)

| URL | Sem SSR | Com SSR | HTML sem → com |
|---|---:|---:|---:|
| / | 60 ms | 97–103 ms | 77 → 144 KB |
| /nossa-terra | 22 ms | 56–60 ms | 8 → 93 KB |
| ferramenta | 22 ms | 46–48 ms | 8 → 54 KB |
| caderno | 47 ms | 76–80 ms | 49 → 91 KB |
| publicação | 37 ms | 63–66 ms | 40 → 81 KB |

O processo Node do SSR ocupa cerca de 140 MB de RSS ao iniciar e de 158 a 166 MB depois de algumas centenas de renders. O PHP não muda. Com `php-fpm` e nginx (gzip) na VPS, os valores absolutos tendem a ser menores.

## 6. Deploy (preparado, não aplicado)

`Dockerfile`: o estágio frontend roda `npm run build:ssr`, e a imagem final recebe o binário `node` e `bootstrap/ssr`. **Não validado:** o Docker não está ativo no host. Serviço sugerido no compose da infra:

```yaml
desgarrados-ssr:
  image: <mesma imagem do serviço desgarrados>
  command: ["node", "bootstrap/ssr/ssr.js"]
  environment: { INERTIA_SSR_HOST: 0.0.0.0, INERTIA_SSR_PORT: 13714 }
  restart: unless-stopped   # sem "ports:": só na rede interna
```
Nos serviços `desgarrados` (web), worker e scheduler: `INERTIA_SSR_URL=http://desgarrados-ssr:13714`, além do `APP_ENV: production` e do `APP_URL` já preparados na DESG-02.1. O worker e o scheduler não renderizam páginas.

**Validação na VPS:** `curl -s http://desgarrados-ssr:13714/health` a partir do contêiner web; `curl -s https://desgarrados.com.br/nossa-terra | grep -E '<title|canonical|<h1'`; `robots.txt` deve mostrar o `Sitemap:`; a resposta não deve ter `X-Robots-Tag` nas páginas públicas.
**Rollback:** `INERTIA_SSR_ENABLED=false` no web (efeito imediato, renderização no navegador) ou parar `desgarrados-ssr`. Para rollback de código, voltar a imagem anterior.

## 7. Pendências

- Validar build e runtime da imagem Docker e o serviço SSR na VPS (testes reais em produção, conforme o usuário).
- JSON-LD `Article.author` usa o nome da conta publicadora. Para o acervo importado isso gerava "Acervo Desgarrados", mas o usuário informou que o acervo será removido. Revisar se o mesmo cenário voltar.
- Os servidores isolados desta etapa (`php -S` nas portas 8765/8766 e o SSR na 13799) ainda podem estar ativos: `pkill -f "127.0.0.1:876[56]"; kill $(ss -ltnpH 'sport = :13799' | grep -oP 'pid=\K\d+')`.
- O `artisan serve :8000` do usuário encontra o bundle e tenta o SSR em 13714. Sem processo ativo, ele cai no fallback normalmente.

## 8. Git

Branch `main`, commit local `f9186da` (DESG-02). As alterações da DESG-03 não estão commitadas: 15 arquivos modificados e 3 novos (`resources/js/inertia-shared.tsx`, `resources/js/ssr.tsx`, `tests/Feature/SsrRenderingTest.php`). Sem push.

## Histórico preservado

# DESG-02.1 — Homologação final e encerramento

Data: 14/12/2026. Ambiente: desenvolvimento local (host nativo). `correio.md` SHA-256: `2b8508dd3925c3f9fa0f3cd218c2ebf08f162caa933dcd53b9ba52a8e9f11299`.
Sem commit, push, deploy ou acesso à VPS. Nenhum arquivo Docker/Compose foi alterado.

## 1. Testes PHP — locale determinístico

**Causa raiz:** `config/app.php` usa `env('APP_LOCALE', 'en')`, o checkout não tem `.env` e o `phpunit.xml` não fixava o locale. A mensagem `email` vinha do arquivo de tradução do framework em inglês; a mensagem customizada de privacidade não dependia disso. Por isso a falha aparecia só sem `APP_LOCALE=pt_BR` no shell.

**Correção (`phpunit.xml`):**

```xml
<server name="APP_LOCALE" value="pt_BR" force="true"/>
<server name="APP_FALLBACK_LOCALE" value="pt_BR" force="true"/>
```

Usei `<server>` porque o repositório `Env` do Laravel lê `$_SERVER` antes de `$_ENV`: com `<env force>`, um `APP_LOCALE=en` exportado no shell ainda vazava (comprovado). Nenhum teste foi desabilitado e nenhuma assertion foi alterada.

Prova de determinismo em `InstitutionalPagesTest`: `APP_LOCALE=en`, `pt_BR` e vazio → **15/15** nos três casos.

## 2. Calculadoras — decimais incompletos

**Problema:** o parser aceitava `\d+[.,]\d*`, ou seja, `1,` virava `1` e o painel mostrava um resultado matematicamente errado durante a digitação de `1,5`.

**Correção:**
- `regional-calculations.js`: nova `IncompleteNumberError` (exportada). Entradas `1,`, `1.`, `,`, `.` (com espaços externos) lançam esse erro; o regex de valor válido exige dígitos após o separador. `,5`, `6,5`, `1.5` continuam válidos.
- `regional-tool-calculator.tsx`: o estado incompleto mostra um aviso neutro ("Termine de digitar … para ver o resultado.") com `role="status"`, sem estilo de erro e sem `role="alert"`. O texto digitado é preservado no campo.
- `tests/js/regional-regressions.test.mjs`: novo teste "incomplete decimals while typing never produce a result" (inclui campo inteiro `2,` e garante que `1,,` continua erro de validação comum).

As 17 ferramentas foram revalidadas pelo teste de defaults reais. URLs, slugs, catálogo e fórmulas não mudaram.

## 3. Infraestrutura (somente leitura e preparação)

- `infra-abrasil/.gitmodules`: `gateway/desgarrados` → `https://github.com/brasilgb/desgarrados.git`, `branch = main`. `git submodule status`: `dad5134` (heads/main). O `origin` do submódulo coincide. **Confirmado.**
- **Causa provável do `robots.txt` bloqueado:** no `docker-compose.yml` da infra, o serviço `desgarrados` herda `APP_ENV: ${APP_ENV:-local}` da âncora `x-laravel-environment` e, diferente de outros serviços do mesmo arquivo, não define `APP_ENV: production`. Assim `SeoController::robots` retorna `Disallow: /`.

### Correção preparada para produção (NÃO aplicada)

Patch em `infra-abrasil/docker-compose.yml`, serviço `desgarrados`, bloco `environment`. É o mesmo padrão já usado em outros serviços do arquivo:

```diff
     environment:
       <<: *laravel-environment
+      APP_ENV: production
       APP_NAME: Desgarrados
       APP_URL: ${DESGARRADOS_APP_URL:-http://desgarrados.localhost}
```

Para não afetar o ambiente local, aplicar só no checkout/compose da VPS. A alternativa é um `docker-compose.override.yml` exclusivo da VPS com `services.desgarrados.environment.APP_ENV: production`. Confirmar também `DESGARRADOS_APP_URL=https://desgarrados.com.br` no `.env` da VPS.

### Procedimento de publicação e validação do robots.txt

1. Publicar o código (commit e push do submódulo, depois atualizar o ponteiro na `infra-abrasil`) somente após aprovação.
2. Na VPS: `git pull && git submodule update --init gateway/desgarrados`.
3. Aplicar a correção de `APP_ENV` acima.
4. `docker compose up -d --build desgarrados`. O entrypoint roda `php artisan optimize` com `APP_ENV=production`.
5. Validar sem expor segredos:
   ```sh
   docker compose exec -T desgarrados sh -lc 'printf "APP_ENV=%s\nAPP_URL=%s\n" "$APP_ENV" "$APP_URL"'
   docker compose exec -T desgarrados php artisan about --only=environment
   curl -fsS https://desgarrados.com.br/robots.txt
   ```
   O esperado é `Allow`/`Disallow` apenas para `/admin`, `/settings` e `/busca/`, com `Sitemap: https://desgarrados.com.br/sitemap.xml`, e não `Disallow: /`.
6. `curl -fsSI https://desgarrados.com.br/sitemap.xml` deve retornar 200. Depois, solicitar nova leitura no Google Search Console.
7. Rollback: remover a linha `APP_ENV: production` e repetir o passo 4.

## 4. Validação final (sequencial, sem concorrência)

| Etapa | Resultado |
|---|---|
| `npm run test:calculators` | **26 aprovados, 0 falhas** (25 anteriores + 1 novo) |
| `npm run types:check` | aprovado |
| `npm run build` | aprovado |
| `APP_LOCALE=en php artisan test --compact` | **187 testes: 185 aprovados, 2 ignorados, 0 falhas** (2771 assertions) |
| `vendor/bin/pint --test --dirty` | aprovado |
| `git diff --check` | aprovado em todos os arquivos do trabalho. Avisos apenas em `correio.md` (linhas 3–5: espaços finais de quebra de linha Markdown, de autoria do usuário, preservados) |

`git diff --stat`: 13 arquivos rastreados, 155 inserções e 1048 deletions. A maior parte é a substituição de `correio.md` e `executed.md`; os arquivos funcionais somam aproximadamente 95 linhas. Mais 2 arquivos novos não rastreados.

`git status --short`:

```
 M config/app.php
 M correio.md
 M executed.md
 M phpunit.xml
 M resources/js/app.tsx
 M resources/js/components/regional-tool-calculator.tsx
 M resources/js/lib/regional-calculations.js
 M resources/js/lib/regional-tools.ts
 M resources/js/pages/portal/home.tsx
 M resources/js/pages/portal/nossa-terra.tsx
 M resources/js/pages/portal/regional-tool.tsx
 M resources/views/app.blade.php
 M tests/Feature/SeoIndexingTest.php
?? resources/js/lib/page-title.js
?? tests/js/regional-regressions.test.mjs
```

## 5. Arquivos alterados nesta rodada

- `phpunit.xml`: locale de teste fixo em pt_BR via `<server force>`.
- `resources/js/lib/regional-calculations.js`: `IncompleteNumberError` e regex estrito.
- `resources/js/components/regional-tool-calculator.tsx`: estado "aguardando digitação".
- `tests/js/regional-regressions.test.mjs`: regressão de decimais incompletos.
- `executed.md`: este relatório.

## 6. Pendências reais

- Aprovar a publicação e aplicar a correção de `APP_ENV` na VPS. O `robots.txt` público só muda depois disso. **Produção não está corrigida até a validação externa.**
- Teste manual em teclado móvel real (vírgula no teclado `decimal` de iOS e Android).
- Fora de escopo, mantido para DESG-03: SSR/metadados no HTML inicial e os 5 erros de PHPStan pré-existentes.

**DESG-02 pronta para aprovação final.**

---

## Histórico preservado

# DESG-02 — Execução das correções críticas

Data: 14/12/2026. Escopo: alterações locais e testes; sem commit, push, deploy ou mudança na VPS.

## 1. Comparação e estado inicial

`correio.md` não estava vazio e foi alterado localmente da solicitação editorial antiga para DESG-02. O `executed.md` anterior registrava a auditoria DESG-01, que identificou bloqueio em `robots.txt`, fallback Laravel, falha na calculadora de combustível, rejeição de vírgula decimal e resultados infinitos. Este relatório substitui integralmente o anterior, conforme solicitado.

No início, apenas `correio.md` e `executed.md` estavam modificados. HEAD: `dad5134d15ba084be6be901bcbe09a2e08001d9d`, branch `main` do submódulo em `/home/anderson/projects/laravel/infra-abrasil/gateway/desgarrados` (não estava mais em HEAD destacado). Remote `origin`: `https://github.com/brasilgb/desgarrados.git`. Nenhuma configuração Git foi modificada.

## 2. Diagnóstico do robots.txt

A consulta pública a `https://desgarrados.com.br/robots.txt` em 14/12/2026 ainda retornou `User-agent: *` e `Disallow: /`. O código de `SeoController::robots` já está correto: em produção permite rastreamento com bloqueio de `/admin`, `/settings` e `/busca/`; em outros ambientes retorna `Disallow: /`. O sitemap usa `config('app.url')`, sem confiar no Host da requisição. Não há `public/robots.txt` físico neste checkout; o Nginx do Compose inclui `laravel.inc` com fallback para `index.php` e não define resposta própria para `/robots.txt`.

O Dockerfile não executa `config:cache` no build; `.dockerignore` exclui `bootstrap/cache/*.php`. O `docker-entrypoint.sh` executa `php artisan optimize` somente quando a variável de contêiner `APP_ENV` é `production`, já no início do contêiner. O Compose em `/home/anderson/projects/laravel/infra-abrasil/docker-compose.yml` herda `APP_ENV: ${APP_ENV:-local}` e o serviço `desgarrados` não sobrescreve esse valor. Assim, se a VPS não definir `APP_ENV=production` no Compose, o bloqueio observado é esperado. **O valor efetivo na VPS ainda não foi confirmado**; também é preciso verificar imagem, cache e Nginx em execução antes de atribuir causa definitiva. O código do controller foi preservado.

Foram ampliados os testes para produção, URL exata do sitemap, áreas privadas e requisição ao domínio público em homologação; os 10 testes de `SeoIndexingTest` passaram. A resposta de produção permanece bloqueada até correção operacional e validação após deploy/configuração da VPS.

### Comandos seguros para a VPS, sem imprimir segredos

Executar a partir do diretório do Compose usado no deploy:

```sh
curl -fsS https://desgarrados.com.br/robots.txt

docker compose exec -T desgarrados sh -lc 'printf "APP_ENV=%s\nAPP_URL=%s\n" "$APP_ENV" "$APP_URL"; if test -f bootstrap/cache/config.php; then echo "config cache: presente"; else echo "config cache: ausente"; fi'

docker compose exec -T nginx sh -lc 'if test -f /var/www/desgarrados/public/robots.txt; then echo "robots físico: presente"; else echo "robots físico: ausente"; fi'

docker compose exec -T desgarrados php artisan about --only=environment
```

Se `APP_ENV` estiver `local`, ajustar **somente a configuração da VPS** para `APP_ENV=production` no serviço, reiniciar o contêiner pelo procedimento operacional e conferir o `robots.txt` novamente. Confirmar também que `APP_URL` é `https://desgarrados.com.br`. Não aplicar `optimize` com ambiente incorreto. Nenhum desses comandos foi executado na VPS nesta etapa.

## 3. Títulos e Docker/Vite

O fallback do JavaScript passou a `Desgarrados`, inclusive se `VITE_APP_NAME` estiver ausente ou vazio; nomes configurados são respeitados após remover espaços externos. A função de título evita duplicar a marca e usa ` | ` como separador. A home agora declara `Desgarrados | Cultura, histórias e tradições do Sul`; Nossa Terra, `Nossa Terra — Ferramentas e Calculadoras Rurais | Desgarrados`; a calculadora de viagem, `Calculadora de Custo de Viagem | Desgarrados`. Títulos editoriais individuais continuam próprios. O Blade e `config/app.php` também usam Desgarrados como fallback.

`VITE_APP_NAME` em `.env.example` não é garantia para o build Docker, pois o Compose injeta variáveis apenas no contêiner final, depois do estágio de frontend. O fallback compilado elimina essa dependência para a marca padrão. Nenhum segredo foi adicionado a variável VITE. Metadados e conteúdo inicial sem JavaScript continuam pendentes de SSR na DESG-03.

## 4. Calculadoras e entradas brasileiras

Combustível calcula distância, litros e custo sem exigir pedágios. Viagem preserva o campo e soma pedágios por trecho, incluindo ida e volta. Testes regressivos cobrem exatamente 100 km, 10 km/L, R$ 6,00/L: combustível R$ 60,00/R$ 120,00 e viagem com R$ 15,00 por trecho R$ 75,00/R$ 150,00. Valores padrão reais das 17 ferramentas foram testados; os de aves foram ajustados para evitar divisão por zero inicial, sem alterar fórmula.

O parser compartilhado aceita vírgula ou ponto decimal e espaços externos, preserva números nativos, rejeita vazio, negativo, separadores misturados/repetidos e formatos ambíguos. Campos React agora usam texto com `inputMode=decimal` ou `numeric`, permitindo vírgula, colagem e estados de digitação como `1,`; a apresentação final continua pt-BR. Contagens indivisíveis e dias de período exigem inteiros seguros. Os formatadores bloqueiam `NaN`/`Infinity` gerados por overflow e apresentam erro amigável.

## 5. Arquivos alterados e justificativa

- `resources/js/lib/regional-calculations.js`: parser, inteiros, resultado finito e separação combustível/viagem.
- `resources/js/lib/regional-tools.ts`: padrão válido de aves e marcação de dias inteiros.
- `resources/js/components/regional-tool-calculator.tsx`: entrada decimal brasileira sem perder texto intermediário.
- `resources/js/lib/page-title.js`, `resources/js/app.tsx`, `resources/views/app.blade.php`, `config/app.php`: fallback de marca e títulos sem duplicação.
- `resources/js/pages/portal/home.tsx`, `nossa-terra.tsx`, `regional-tool.tsx`: títulos públicos solicitados.
- `tests/js/regional-regressions.test.mjs`, `tests/Feature/SeoIndexingTest.php`: regressões de cálculo, defaults, marca e robots.
- `executed.md`: relatório DESG-02 limpo e reescrito. `correio.md` já estava alterado antes do trabalho e foi preservado.

## 6. Verificações e limites

Dependências instaladas com `npm ci` e `composer install` conforme os locks, sem atualizar versões. `npm run test:calculators`: **26 aprovados, 0 falhas**, incluindo os 20 anteriores e testes novos; defaults das 17 ferramentas verificados. `APP_LOCALE=pt_BR APP_FALLBACK_LOCALE=pt_BR php artisan test --compact`: **187 testes, 185 aprovados, 2 ignorados, 0 falhas**. `SeoIndexingTest`: 10 aprovados. `npm run types:check`: aprovado após geração do Wayfinder pelo build. Pint (`--test --dirty`): aprovado. `npm run build`: aprovado. `git diff --check` apontou apenas três espaços finais em `correio.md`, já presentes na alteração recebida; os arquivos de código e este relatório não apresentaram erro de whitespace.

A primeira execução PHP sem `APP_LOCALE` teve 1 falha de tradução em `InstitutionalPagesTest`; com o locale pt-BR configurado, a suíte passou. O `phpunit.xml` usa SQLite em memória e não define `APP_LOCALE`, portanto o comando de teste deve fornecê-lo ou o fixture deve ser ajustado em etapa própria. PHPStan ainda apresenta 5 erros pré-existentes em `ImportEditorialArchive.php` e `InstallFeaturesCommand.php`, fora do escopo DESG-02. Nenhum teste visual em dispositivo ou teste na VPS foi executado.

## 7. Riscos, infraestrutura e DESG-03

As alterações locais só terão efeito público após publicação autorizada. O problema de rastreamento requer verificação do `APP_ENV` efetivo, `APP_URL`, cache e configuração Nginx na VPS, seguida de nova consulta externa. Não declarar produção corrigida antes disso. O parser rejeita intencionalmente agrupamento de milhar e notação exponencial; usuários devem informar decimal simples. A mudança de `type=number` para texto mantém a validação no cálculo, mas merece teste manual de teclado e colagem em dispositivos reais. Títulos editoriais seguem dependentes de JavaScript até SSR.

Para DESG-03: implementar SSR/metadados no HTML inicial, validar SEO em páginas reais sem JavaScript, corrigir a configuração de locale isolado do teste e tratar os 5 erros de PHPStan em trabalho próprio. Não houve mudanças em URLs, slugs, conteúdo editorial, banco, identidade visual ou infraestrutura de produção.

## 8. Estado final e diff

Sem commit, push, deploy, migrations ou troca de branch. `git diff --stat` dos arquivos funcionais rastreados (sem `correio.md` e este relatório) mostrou **10 arquivos, 55 inserções e 31 remoções**; há ainda 2 arquivos novos (`page-title.js` e `regional-regressions.test.mjs`). O diff completo inclui o `correio.md` modificado antes da execução e este relatório reescrito.
