# Agenda Regional Inteligente (DESG-22)

A agenda continua sendo a tabela `regional_events`, a mesma das etapas anteriores. A DESG-22 acrescentou o motor de importação, as filas de revisão e a nova página pública. **Nenhum evento importado é publicado sem revisão:** a publicação automática existe, mas está desligada.

## Fontes reais verificadas (16/12/2026)

| Fonte | Formato | Situação |
|---|---|---|
| MTG RS: Calendário de Rodeios 2026 (planilha Google ligada a https://www.mtg.org.br/calendarios-de-rodeio/) | CSV | Cadastrada, inativa, `force_category` = Rodeios crioulos |
| MTG RS: Calendário Geral 2026 | CSV | Cadastrada, inativa, com palavras excluídas (reunião, prazo, inscrições, cursos…) |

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
- Evento parecido de outra fonte (mesmo município, datas que se cruzam, nome 80% igual) vai para **Possíveis duplicidades**. Nada é fundido nem apagado.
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
| Duplicidades | `App\Services\Agenda\DuplicateFinder` | A mesma regra da importação, contra eventos manuais, importados e da comunidade |
| Imagem | `App\Support\Agenda\EventImage` | Confere cabeçalho e pixels antes de decodificar, regrava em WebP sem metadados, pública só enquanto o evento estiver publicado |

- **Token:** vem depois de `#` no link, então não chega a logs do servidor nem ao Referer. Vale 24 horas e uma vez. Um reenvio invalida o anterior na hora.
- **Correções:** o pedido guarda os valores da época. A decisão confere se o evento mudou desde que a página foi aberta; se mudou, nada é aplicado. Em evento importado, os campos aplicados ficam protegidos (`locked_fields`), e as proteções antigas continuam.
- **Confirmar o e-mail não prova autoridade sobre o evento.**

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

### Validar

```bash
php artisan test --filter="AgendaReliability|EventSubmission|AgendaImport"
php artisan agenda:limpar-envios
php artisan schedule:list | grep agenda
```
