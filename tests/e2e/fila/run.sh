#!/bin/sh
# Ensaio da fila editorial no navegador, com banco, contas e acervo descartáveis (DESG-25).
#   tests/e2e/fila/run.sh          sobe um banco limpo, importa o acervo e faz o percurso
#   tests/e2e/fila/run.sh parar    remove tudo o que é do ensaio
# Usa os serviços do ensaio da agenda com outro nome e as mesmas portas: não rode os dois juntos.
# IBGE_SQL: INSERTs de territorial_units, para o editor. Sem ele, os municípios vêm da API do IBGE.
# SAIDA: pasta das capturas e das dependências do roteiro (padrão: uma pasta nova em /tmp).
set -eu
cd "$(dirname "$0")"
compose() { COMPOSE_FILE= docker compose -p desgarrados-ensaio-fila -f ../agenda/compose.yaml "$@"; }

compose down -v --remove-orphans
[ "${1:-rodar}" = parar ] && exit
compose up -d --wait
SAIDA="${SAIDA:-$(mktemp -d)}"
SENHA="$(head -c 18 /dev/urandom | base64 | tr '+/' 'xy')"
compose exec -T -e SENHA="$SENHA" app php artisan tinker --execute='foreach (["admin" => "Admin", "editora" => "Editor", "leitora" => "User", "jogadora" => "Player"] as $name => $role) { (new App\Models\User)->forceFill(["name" => ucfirst($name)." do ensaio", "email" => "$name@exemplo.test", "password" => Illuminate\Support\Facades\Hash::make(getenv("SENHA")), "role" => constant("App\\Enums\\UserRole::$role"), "email_verified_at" => now()])->save(); }' >/dev/null
if [ -n "${IBGE_SQL:-}" ]; then
    compose exec -T mysql mysql -uensaio -pensaio --default-character-set=utf8mb4 ensaio <"$IBGE_SQL" 2>/dev/null
else
    compose exec -T app php artisan campeira:sync ibge_locations
fi
compose exec -T app php artisan desgarrados:editorial-import | tail -1
mkdir -p "$SAIDA"
cp fluxo.mjs "$SAIDA/fila.mjs"
exec docker run --rm --init --ulimit core=0 --shm-size=1g --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e SENHA="$SENHA" -v "$SAIDA:/w" -w /w mcr.microsoft.com/playwright:v1.57.0-noble \
    sh -ec '[ -d node_modules/mysql2 ] || npm i --no-audit --no-fund --silent playwright@1.57.0 @axe-core/playwright@4.11.0 mysql2@3.15.3; exec node fila.mjs'
