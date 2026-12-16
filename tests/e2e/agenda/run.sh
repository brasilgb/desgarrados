#!/bin/sh
# Ensaio da agenda de ponta a ponta, em ambiente descartável (DESG-23.1).
#
#   tests/e2e/agenda/run.sh limpar   apaga o banco, os arquivos e os e-mails do ensaio, e sobe de novo
#   tests/e2e/agenda/run.sh          uma rodada; repita para rodar sobre os dados da anterior
#   tests/e2e/agenda/run.sh parar    remove tudo o que é do ensaio
#
# Precisa da imagem desgarrados-dev e do front-end compilado (npm run build:ssr).
# IBGE_SQL: arquivo com os INSERTs de territorial_units. Sem ele, os municípios vêm da API do IBGE.
# SAIDA: pasta das capturas e das dependências do roteiro (padrão: uma pasta nova em /tmp).
set -eu
cd "$(dirname "$0")"
compose() { COMPOSE_FILE= docker compose -f compose.yaml "$@"; }

case "${1:-rodar}" in
    parar) compose down -v --remove-orphans; exit ;;
    limpar) compose down -v --remove-orphans ;;
esac
compose up -d --wait
if [ "$(compose exec -T mysql mysql -uensaio -pensaio -N ensaio -e 'select count(*) from territorial_units' 2>/dev/null)" -lt 100 ]; then
    if [ -n "${IBGE_SQL:-}" ]; then
        compose exec -T mysql mysql -uensaio -pensaio --default-character-set=utf8mb4 ensaio <"$IBGE_SQL" 2>/dev/null
    else
        compose exec -T app php artisan campeira:sync ibge_locations
    fi
fi
[ "${1:-}" = limpar ] && exit

SAIDA="${SAIDA:-$(mktemp -d)}"
SENHA="$(head -c 18 /dev/urandom | base64 | tr '+/' 'xy')"
compose exec -T -e SENHA="$SENHA" app php artisan tinker --execute='$u = App\Models\User::query()->firstOrNew(["email" => "editora@exemplo.test"]); $u->forceFill(["name" => "Editora do ensaio", "password" => Illuminate\Support\Facades\Hash::make(getenv("SENHA")), "role" => App\Enums\UserRole::Editor, "email_verified_at" => now()])->save();' >/dev/null
mkdir -p "$SAIDA"
cp fluxo.mjs "$SAIDA/"
exec docker run --rm --init --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e SENHA="$SENHA" -v "$SAIDA:/w" -w /w mcr.microsoft.com/playwright:v1.57.0-noble \
    sh -ec '[ -d node_modules/mysql2 ] || npm i --no-audit --no-fund --silent playwright@1.57.0 @axe-core/playwright@4.11.0 mysql2@3.15.3; exec node fluxo.mjs'
