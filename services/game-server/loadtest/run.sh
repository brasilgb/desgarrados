#!/usr/bin/env bash
# Teste de carga das mesas online, em ambiente próprio e descartável.
#   services/game-server/loadtest/run.sh [segundos] [mesas...]        padrão: 120 s com 10, 50, 100 e 200 mesas
# Com FORMAT=duplas, quatro pessoas por mesa; sem ele, duas.
# Depois de cada medição, todos perdem a conexão no mesmo instante, e campeonatos com o mesmo número de
# confrontos abrem mesas, aplicam W.O. e recebem resultados enquanto as outras mesas seguem jogando.
# Com KILL=1, em seguida de cada medição reinicia o Node e o Redis e para o PHP por 8 s.
# Exige Linux com cgroup v2. Os resultados valem para a máquina em que rodam, não para a produção.
set -euo pipefail
cd "$(dirname "$0")"
seconds=${1:-120}; shift || true
tables=("$@"); [ ${#tables[@]} -gt 0 ] || tables=(10 50 100 200)
export BENCH_FORMAT=${FORMAT:-individual}
services=(game-server fpm nginx mysql redis)
trap 'docker compose --profile client down -v --remove-orphans >/dev/null 2>&1' EXIT

sql() { docker compose exec -T -e MYSQL_PWD=bench mysql mysql -uroot -N desgarrados_bench -e "$1"; }
group() { echo "/sys/fs/cgroup/system.slice/docker-$(docker compose ps -q "$1").scope"; }
cpu() { awk '/^usage_usec/ {print $2}' "$(group "$1")/cpu.stat"; }
memory() { echo $(( ($(cat "$(group "$1")/memory.current") - $(awk '/^inactive_file/ {print $2}' "$(group "$1")/memory.stat")) / 1048576 )); }
questions() { sql "show global status like 'Questions'" | cut -f2; }
wait_for() { until [ -f "$out/$1" ]; do [ -n "$(docker ps -q --filter "id=$client")" ] || { docker logs "$client" 2>&1 | tail -20; exit 1; }; sleep 0.5; done; }

docker compose up -d --build --wait mysql fpm nginx redis game-server >/dev/null || { docker compose logs --tail 30; exit 1; }
for n in "${tables[@]}"; do
    # Um diretório novo por medição, guardado em /tmp para conferência.
    out=$(mktemp -d /tmp/desgarrados-bench.XXXXXX); chmod 777 "$out"; export BENCH_OUT=$out
    sql 'set foreign_key_checks=0; truncate tournament_pairings; delete from tournaments; set foreign_key_checks=1; delete from game_rooms'; docker compose restart redis game-server >/dev/null 2>&1; sleep 3
    docker compose exec -T fpm php /app/services/game-server/loadtest/seed.php "$n" "$BENCH_FORMAT" > "$out/rooms.json"
    client=$(docker compose run -d client node loadtest/client.ts "$seconds" 2>/dev/null)
    client=$(docker inspect -f '{{.Id}}' "$client")
    wait_for started
    declare -A before; for s in "${services[@]}"; do before[$s]=$(cpu "$s"); done
    q0=$(questions); t0=$(date +%s%N)
    wait_for measured
    t1=$(date +%s%N); q1=$(questions)
    echo "== $n mesas, $BENCH_FORMAT ($out)"
    for s in "${services[@]}"; do echo "$s cpu=$(( ($(cpu "$s") - ${before[$s]}) * 100000 / (t1 - t0) ))% memoria=$(memory "$s")MB"; done
    echo "consultas=$((q1 - q0)) por_segundo=$(( (q1 - q0) * 1000000000 / (t1 - t0) ))"
    wait_for regrouped
    echo "campeonatos: $(docker compose exec -T fpm php /app/services/game-server/loadtest/championship.php "$n" 2>&1)"
    if [ "${KILL:-0}" = 1 ]; then
        docker compose restart game-server >/dev/null 2>&1; sleep 25
        docker compose logs --no-log-prefix --tail 400 game-server | grep -oE '"time":"[^"]+"|"event":"(stopping|matches_recovered|listening)"' | grep -B1 event | sed 's/"[a-z]*":"\(.*\)"/\1/' | grep -v '^--' | paste -d' ' - - | tail -3
        docker compose restart redis >/dev/null 2>&1; sleep 15
        docker compose stop -t 1 fpm >/dev/null 2>&1; sleep 8; docker compose start fpm >/dev/null 2>&1; sleep 20
        echo 'falhas provocadas: Node reiniciado, Redis reiniciado, PHP parado por 8 s'
    fi
    touch "$out/release"
    docker wait "$client" >/dev/null; docker logs "$client" 2>&1 | tail -5; docker rm "$client" >/dev/null
    tr -d '\n' < "$out/client.json"; echo
    sql 'select action_id from game_match_events' | sort > "$out/stored.txt"
    sort "$out/accepted.txt" > "$out/accepted.sorted"
    echo "aceitas_fora_do_banco=$(comm -23 "$out/accepted.sorted" "$out/stored.txt" | grep -c . || true) gravadas_em_dobro=$(uniq -d "$out/stored.txt" | grep -c . || true) jogadas_no_banco=$(wc -l < "$out/stored.txt")"
    echo "partidas_com_lacuna=$(sql 'select count(*) from (select m.id from game_matches m left join game_match_events e on e.game_match_id=m.id group by m.id, m.last_seq having count(e.id)<>m.last_seq or coalesce(max(e.seq),0)<>m.last_seq) x') automaticas=$(sql 'select count(*) from game_match_events where automatic=1')"
    echo "encerramentos: $(sql 'select concat(coalesce(end_reason, "em jogo"), "=", count(*)) from game_matches group by end_reason' | tr '\n' ' ')"
    docker compose logs game-server 2>/dev/null | grep -E '"level":"(error|warn)"' | sed 's/.*"event":"\([a-z_]*\)".*/aviso do servidor: \1/' | sort | uniq -c || true
done
