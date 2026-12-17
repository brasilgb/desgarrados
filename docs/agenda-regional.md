# Agenda Regional Inteligente (DESG-22)

A agenda continua sendo a tabela `regional_events`, a mesma das etapas anteriores. A DESG-22 acrescentou o motor de importação, as filas de revisão e a nova página pública. **Nenhum evento importado é publicado sem revisão:** a publicação automática existe, mas está desligada.

## Fontes reais verificadas (16/12/2026)

| Fonte | Formato | Situação |
|---|---|---|
| MTG RS: Calendário de Rodeios 2026 (planilha Google ligada a https://www.mtg.org.br/calendarios-de-rodeio/) | CSV | Cadastrada, inativa, `force_category` = Rodeios crioulos |
| MTG RS: Calendário Geral 2026 | CSV | Cadastrada, inativa, com palavras excluídas (reunião, prazo, inscrições, cursos…) e regra própria para seminários |

- Nenhum órgão oficial do RS publica eventos em iCalendar, JSON-LD `schema.org/Event` ou API. As duas planilhas do MTG são o único dado estruturado encontrado.
- Fontes que **não** podem ser lidas automaticamente: Secretaria de Turismo do RS (só HTML), Porto Alegre (`/agenda` responde 403), Caxias do Sul (`robots.txt` proíbe robôs), Passo Fundo (o RSS não traz a data do evento e o site reserva os direitos), Pelotas, Santa Maria, CBTG e FEGART.
- Os endereços das planilhas do MTG **mudam a cada temporada**: confira a página do MTG e cadastre os novos.
- O MTG não tem termos que autorizem ou proíbam o reuso. Importamos só fatos (nome, município, datas) e citamos a fonte com link. É recomendável pedir ao MTG uma confirmação formal.

O relatório completo da pesquisa está no `executed.md` da DESG-22.

## Arquitetura

| Peça | Arquivo | Papel |
|---|---|---|
| Fontes | `event_sources`, `App\Models\EventSource` | Endereço, formato, frequência, ativação, oficial, publicação automática, configurações |
| Execuções | `event_imports`, `App\Models\EventImport` | Cada leitura: resultado, HTTP, bytes, contadores, avisos |
| Alterações | `regional_event_changes` | O que mudou em cada evento: aplicado ou retido por correção manual |
| Leitura segura | `App\Services\Agenda\SafeFetcher` | Só http/https nas portas 80/443, IPs públicos fixados na conexão, redirecionamentos conferidos, 2 MB, tempo limite |
| Adaptadores | `App\Services\Agenda\Adapters\*` | iCalendar, JSON-LD Event, RSS (só com data do evento) e CSV (colunas configuradas) |
| Normalização | `App\Services\Agenda\EventNormalizer` | Município pelo código do IBGE, texto puro e curto (400 caracteres), categoria por palavras ou padrão da fonte |
| Importação | `App\Actions\Agenda\ImportEventSource` | Trava por fonte, intervalo por domínio, conciliação, duplicidades, simulação |
| Fila | `App\Jobs\ImportEventSourceJob` | 3 tentativas (2 e 10 minutos), sem sobreposição por fonte |
| Agendador | `bootstrap/app.php` | `agenda:importar --devidas` a cada 5 minutos, só para as fontes vencidas |

**Regras da conciliação:**

- Mesmo evento é identificado pela fonte com o identificador externo ou, sem ele, por nome, data e município.
- O que mudou é comparado com a **última importação**, não com o que está no portal. Uma correção feita no painel não é confundida com mudança na fonte.
- Campo corrigido à mão fica protegido (`locked_fields`). A diferença é registrada como "não aplicada".
- Data diferente marca o evento como **remarcado**. `STATUS:CANCELLED` ou `EventCancelled` marca como **cancelado**.
- Evento parecido de outra fonte (mesmo município, datas que se cruzam e nome 80% igual, ou o mesmo local específico) vai para **Possíveis duplicidades**. Nada é fundido nem apagado.
- Fonte com falha ou evento que sumiu do feed: nada é apagado. A fonte espera mais antes de tentar de novo (até oito vezes a frequência).
- Evento rejeitado não volta para a fila em novas importações.

## Confiabilidade das leituras (DESG-22.1)

- **Uma só decisão:** `ImportEventSource::plan()` decide cada item só consultando o banco. A simulação para aí; a importação aplica exatamente essas decisões. Linhas repetidas no mesmo arquivo entram uma vez.
- **Simulação:** grava apenas o próprio registro em `event_imports` e a cópia dos bytes lidos. Não cria eventos nem alterações, não mexe na fonte e não põe nada na fila.
- **Rastro:** cada leitura guarda SHA-256, estatísticas do arquivo e a decisão de cada linha. A cópia dos bytes (`storage/app/private/agenda/leituras`) e as decisões são apagadas depois de 30 dias por `agenda:limpar-leituras`, todo dia às 03:40.
- **Ausências:** um evento futuro que falta em **duas leituras completas seguidas** da mesma fonte e temporada gera um único aviso em "Alterações detectadas". Ele nunca é cancelado, despublicado ou apagado por isso. Se voltar, o aviso é resolvido e o histórico fica.
  - A comparação usa todas as linhas da fonte, antes das palavras excluídas e dos filtros de data.
  - Não contam: simulação, falha, leitura vazia, cortada ou com menos da metade dos itens da anterior. Uma resposta 304 repete a última leitura completa.
  - RSS e páginas com JSON-LD não permitem saber se a lista está inteira: o painel pede a revisão da fonte.
- **Temporada:** é o `year` das configurações mais o endereço da fonte.
- **Fim da cobertura:** campo da fonte. O painel avisa a partir de 30 dias antes e depois do vencimento. Nada é trocado sozinho.
- **MTG 2027:** em 16/12/2026 às 19h07 não havia calendário oficial de 2027 em https://www.mtg.org.br/calendarios-de-rodeio/, na página inicial nem no RSS do MTG.

## Seminários (DESG-23.1)

A palavra "seminário" deixou de excluir tudo. As configurações da fonte CSV aceitam `only_with`, aplicado **depois** de `exclude`:

```json
{"exclude": ["reuniao", "inscricao"], "only_with": {"seminario": ["cultural", "tradicionalista", "campeira", "prendas"]}}
```

- Com um dos temas no nome, como palavra inteira, o seminário segue o caminho normal e entra na revisão.
- Sem tema, fica fora e aparece em "Importações" como **Para análise**, na simulação e na importação. Erros de digitação não são adivinhados: "SEMINÁRIO ESTADUAL DE PENDAS" cai aqui.
- As palavras administrativas continuam valendo: "Inscrições para o seminário…" fica fora.
- A migração `2026_12_16_700002` troca a regra na fonte já cadastrada e mantém o que um administrador tiver mudado.

## Duplicidades (DESG-23.1)

São candidatos os eventos não rejeitados do mesmo município, com datas que se cruzam, quando:

- **Nome parecido:** 80% igual, sem acentos, caixa, pontuação e números de edição (regra antiga, mantida); ou
- **Mesmo local:** local igual, sem acentos, caixa, espaços a mais e o município escrito depois dele. Locais vazios ou genéricos ("Parque Municipal", "Salão Paroquial", "a definir") são ignorados.

O painel mostra os motivos e as diferenças. Aprovar exige marcar "Comparei…" ou vincular. Nada é rejeitado ou fundido sozinho.
Grafias realmente diferentes do local ("Pq. da Harmonia" e "Parque da Harmonia") não são reconhecidas como iguais.

## Calendários de 2027 (DESG-24)

Em 16/12/2026 nenhum calendário oficial de 2027 foi encontrado. Nada foi cadastrado. Quando o MTG publicar:

1. Abra https://www.mtg.org.br/calendarios-de-rodeio/ e copie o endereço de cada planilha, trocando o final por `/export?format=csv`.
2. Confira se os títulos das colunas são os mesmos de 2026. Se mudaram, ajuste `columns`.
3. Em `database/data/agenda/fontes.json`, copie o bloco de 2026 e mude só: `name` e `slug` (2027), `url`, `year` (2027) e `coverage_ends_on` (`2027-12-31`). As palavras excluídas e a regra dos seminários continuam iguais.
4. `php artisan agenda:fontes` cadastra **inativa** e sem publicação automática, sem mexer nas de 2026.
5. `php artisan agenda:importar {slug} --dry-run`: leia as linhas inválidas e os itens "Para análise".
6. Com a autorização do MTG, importe. Tudo entra em **Aguardando revisão**.

## Comandos

```bash
php artisan migrate                                    # tabelas e categorias da agenda
php artisan agenda:fontes                              # cadastra as fontes verificadas (inativas)
php artisan agenda:importar mtg-calendario-de-rodeios-2026 --dry-run   # simula: lê e compara, não grava
php artisan agenda:importar mtg-calendario-de-rodeios-2026             # importa para a fila de revisão
php artisan agenda:importar --devidas                  # o que o agendador roda
php artisan agenda:reprocessar {fonte} --leitura=12 --data=2026-12-16T17:25 --json=/tmp/decisoes.json   # relê os mesmos bytes, relógio congelado; --gravar aplica
php artisan agenda:limpar-leituras                     # apaga cópias com mais de 30 dias
```

Em produção, o worker da fila precisa estar no ar para "Ler agora" no painel e para as leituras agendadas.

## Variáveis

| Variável | Padrão | Para quê |
|---|---|---|
| `AGENDA_AUTO_PUBLISH` | `false` | Liga a publicação sem revisão. Mesmo ligada, só vale para fonte oficial marcada, com dados completos e sem suspeita de duplicidade |
| `AGENDA_USER_AGENT` | genérico | Identificação do importador nos pedidos |
| `AGENDA_MAX_BYTES` | 2097152 | Tamanho máximo de uma resposta |
| `AGENDA_HOST_INTERVAL` | 10 | Segundos entre dois pedidos ao mesmo domínio |

## Painel

- **Agenda regional:** filas Aguardando revisão, Possíveis duplicidades, Alterações detectadas, Cancelados e Publicados, com Publicar, Rejeitar e Editar.
  - Publicar exige município do catálogo do IBGE e categoria definida.
- **Fontes da agenda** (só administradores): cadastro, simulação, leitura imediata, ativação e histórico de importações.

## Divulgue seu evento (DESG-23)

Página pública `/divulgue-seu-evento`, sem cadastro. Em cada evento publicado há também "Informar correção ou cancelamento" (`/agenda-regional/{slug}/corrigir`).

**Caminho de um envio:** formulário → prévia (público e privado separados) → link por e-mail → "Confirmar" → fila **Enviados pelo público** → decisão de uma pessoa da redação. Só a aprovação explícita cria ou muda um evento.

| Peça | Arquivo | Papel |
|---|---|---|
| Pedidos privados | `event_submissions`, `event_submission_logs` | Tipo, estado, dados propostos, contato cifrado, decisão e histórico. Nunca aparecem no portal |
| Registro público | `regional_events` (`origin = community`) | Só ganha uma linha na aprovação |
| Envio e reenvio | `App\Actions\Agenda\SubmitEvent` | Limites por IP e por caixa de e-mail, imagem, transação |
| Link | `App\Jobs\SendSubmissionConfirmation` | Cria o token na hora do envio: a fila leva só o número do pedido, e o banco só o hash |
| Confirmação | `App\Actions\Agenda\ConfirmSubmission` | POST, uma vez, com trava. Abrir o link não confirma nada |
| Decisão | `App\Actions\Agenda\DecideSubmission` | Aprovar, aplicar correção, vincular ou rejeitar; uma decisão por vez |
| Aviso da decisão | `event_submission_notices`, `App\Jobs\SendSubmissionDecision` | Uma mensagem por pedido e decisão (DESG-23.1) |
| Duplicidades | `App\Services\Agenda\DuplicateFinder` | A mesma regra da importação, contra eventos manuais, importados e da comunidade |
| Imagem | `App\Support\Agenda\EventImage` | Confere cabeçalho e pixels antes de decodificar, regrava em WebP sem metadados, pública só enquanto o evento estiver publicado |

- **Token:** vem depois de `#` no link, então não chega a logs do servidor nem ao Referer. Vale 24 horas e uma vez. Um reenvio invalida o anterior na hora.
- **Correções:** o pedido guarda os valores da época. A decisão confere se o evento mudou desde que a página foi aberta; se mudou, nada é aplicado. Em evento importado, os campos aplicados ficam protegidos (`locked_fields`), e as proteções antigas continuam.
- **Confirmar o e-mail não prova autoridade sobre o evento.**

### Aviso da decisão (DESG-23.1)

| Pedido | Decisão | Assunto | Link |
|---|---|---|---|
| Evento | Aprovado | Seu evento foi aprovado | Página do evento, se estiver publicada |
| Evento | Vinculado | Seu evento já era conhecido pela redação | Página do evento existente, se estiver publicada. Senão, nem o nome dele aparece |
| Correção | Aprovada | Sua correção foi aceita | Página do evento, se estiver publicada |
| Cancelamento | Aprovado | O cancelamento foi registrado | Página do evento, se estiver publicada |
| Qualquer um | Rejeitado | Resposta sobre o seu envio para a agenda | Nenhum |

- **Nunca vão na mensagem:** motivo interno, nome do editor, contato e token de confirmação.
- **Uma por decisão:** a linha em `event_submission_notices` tem chave única (pedido e decisão) e é gravada na mesma transação. O job só entra na fila depois da gravação, e leva apenas o número do aviso.
- **Contato:** lido do pedido na hora do envio. Se já foi apagado, nada sai ("skipped").
- **Retentativas:** 4 tentativas, com 1, 5 e 30 minutos entre elas. Depois, `failed`. A decisão nunca é desfeita.
- **Limite da garantia:** "entregue" quer dizer aceito pelo servidor de e-mail, não lido nem recebido. Se o processo cair durante o envio, ninguém sabe se a mensagem saiu: o aviso vira `uncertain` e **não** é repetido sozinho. Se o servidor aceitar a mensagem e a conexão cair antes da resposta, a nova tentativa pode repeti-la.
- **Antispam:** os limites de envio e reenvio não mudaram. O aviso fica fora do teto diário de mensagens, porque só sai por ação da redação e no máximo uma vez por pedido confirmado.

```bash
php artisan agenda:avisos              # situação de todos; recoloca na fila os perdidos há mais de 2 h (roda de hora em hora)
php artisan agenda:avisos --falhos     # tenta de novo os que esgotaram as tentativas
php artisan agenda:avisos --incertos   # reenvia os interrompidos; a pessoa pode receber duas vezes
```

### Imagens de até 5 MB

| Camada | Limite | Onde |
|---|---|---|
| Navegador | 5 MB por arquivo | `create.tsx`, recusa antes de enviar |
| Nginx | 12 MB de corpo | `docs/producao.md`, seção 5. No ambiente local não há proxy |
| PHP web | 6 MB por arquivo, 8 MB de corpo | `Dockerfile`; local: `docker/php/uploads.ini` |
| Laravel | 5 MB (5.242.880 bytes), 6.000 px de lado, 24 megapixels | `StoreEventSubmissionRequest`, `EventImage` |

- **Entre 5 e 6 MB**, o Laravel responde "A imagem pode ter até 5 MB." ao lado do campo. **De 6 a 8 MB**, o PHP descarta o arquivo, e a mensagem é "Envie uma imagem JPEG, PNG ou WebP de até 5 MB.". **Acima disso**, a resposta é 413, e a página mantém os dados e explica em português.
- **`display_startup_errors = Off` é necessário.** Sem ele, o PHP imprime um aviso e responde 200 no lugar do 413.
- **No ambiente local**, o `.env` precisa de `COMPOSE_FILE=compose.yaml:compose.lan.yaml:compose.uploads.yaml`. Recrie com `docker compose up -d --no-deps app` e depois `docker compose up -d --no-deps --force-recreate ssr`.

### E-mail, fila e agendador

- **E-mail:** use `MAIL_MAILER=smtp` e as demais `MAIL_*`. Com `MAIL_MAILER=log`, o link aparece no log: só serve para desenvolvimento.
- **Fila:** `php artisan queue:work` precisa estar no ar, senão o link não sai. São 3 tentativas (1 e 5 minutos). O log de falha guarda só o número do pedido e o tipo do erro.
- **Agendador:** `agenda:limpar-envios`, todo dia às 03:50. Apaga envios não confirmados há 7 dias, imagens sem dono há mais de um dia e contatos 90 dias depois da decisão.

| Variável | Padrão | Para quê |
|---|---|---|
| `AGENDA_ENVIOS_POR_IP` | 5 por hora | Envios e correções por IP |
| `AGENDA_ENVIOS_POR_EMAIL` | 3 por dia | Por caixa de e-mail (`nome+algo@` conta como `nome@`) |
| `AGENDA_REENVIOS_POR_IP` / `AGENDA_REENVIOS_POR_EMAIL` | 10 / 3 por hora | Pedidos de novo link |
| `AGENDA_MENSAGENS_POR_EMAIL` | 6 por dia | Teto de mensagens a uma mesma caixa |
| `AGENDA_LINK_HORAS` | 24 | Validade do link |
| `AGENDA_ABANDONADOS_DIAS` / `AGENDA_CONTATO_DIAS` | 7 / 90 | Limpeza |
| `AGENDA_FORMULARIO` | fechado em produção, aberto nos outros ambientes | Abre "Divulgue seu evento" e as correções. Fechado, respondem 404; os links já enviados por e-mail continuam valendo |
| `AGENDA_RETENCAO` | `false` | Prazo dos pedidos sem decisão e anonimização dos decididos: `docs/retencao-agenda.md` |

### Antes de abrir ao público

Faça na ordem. Nenhuma credencial real fica no repositório.

1. **Política de Privacidade:** aprovar e publicar a minuta de `docs/proposta-privacidade-agenda.md`.
2. **SMTP:** preencha `MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` e `MAIL_FROM_ADDRESS` no servidor, recrie `app` e `worker`, e confira SPF, DKIM e DMARC do domínio. Envie um evento de teste com um e-mail seu: o link precisa chegar, com o endereço público do portal, e fora do spam.
3. **Worker:** `docker compose ps worker` e `php artisan queue:monitor database:default`. Um envio de teste deve sair em segundos. Depois de cada publicação, rode `php artisan queue:restart`.
4. **Agendador:** um só por ambiente. `php artisan schedule:list | grep agenda` deve mostrar `agenda:importar`, `agenda:avisos`, `agenda:limpar-leituras`, `agenda:limpar-envios` e `agenda:retencao`.
5. **Expurgo:** rode `php artisan agenda:limpar-envios` à mão e leia a contagem. No dia seguinte, confirme que a execução das 03:50 aconteceu.
6. **Falhas:** rejeite um envio de teste com a senha do SMTP errada. O painel mostra "na fila"; o log traz só o número do aviso e o tipo do erro. Corrija a senha, e o aviso sai na tentativa seguinte. Acompanhe `php artisan agenda:avisos` e `php artisan queue:failed`.
7. **Imagem:** envie um arquivo de 3 a 5 MB e outro de 9 MB, e confira as mensagens.
8. **Abrir:** só então `AGENDA_FORMULARIO=true`.

**Prazos da agenda:**
- Os cinco rodeios importados começam em **18/12/2026** e continuam em revisão. Publicar ou não é decisão da redação.
- **Falta a autorização do MTG** para reusar os calendários (pedido pronto para envio: `docs/minuta-autorizacao-mtg.md`). As fontes ficam inativas até lá.
- A cobertura das duas fontes termina em **31/12/2026**. Depois, é preciso cadastrar os calendários de 2027, quando saírem.

### Ensaio de ponta a ponta

`tests/e2e/agenda/run.sh` sobe MySQL, proxy, fila e captura de e-mail descartáveis, e roda o percurso inteiro no navegador. Não toca no banco de trabalho.

```bash
tests/e2e/agenda/run.sh limpar && tests/e2e/agenda/run.sh   # base limpa
tests/e2e/agenda/run.sh                                     # de novo, sobre os dados da primeira
tests/e2e/agenda/run.sh parar                               # remove tudo
```

### Validar

```bash
php artisan test --filter="AgendaReliability|EventSubmission|AgendaImport"
php artisan agenda:limpar-envios
php artisan schedule:list | grep agenda
```
