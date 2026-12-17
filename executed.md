# DESG-25 e DESG-25A — Homologação, fechamento editorial e consolidação

Data: 16/12/2026. A DESG-25 está concluída e gravada em commits locais. Da DESG-25A, tudo foi feito **menos o push**: este servidor não tem credencial do GitHub. Sem deploy, VPS, imagem de produção ou e-mail externo. Nenhum texto, evento ou política foi publicado.

**Correio executado:** SHA-256 `f279df9eeaf147172499f8d0c091d2612e9eea7f2ba3bded3162d22f9cad7f43`.

| Commit | Assunto |
|---|---|
| `4f6b448` | Jogos e ferramentas se recuperam de arquivo que não chegou |
| `b87a74f` | Revisão dos 80 rascunhos e fila reclassificada |
| `8c653b5` | Ensaio da fila editorial no navegador |
| `f41e8db` | Inventário de imagens e minuta ao MTG |
| `60ca65a` | Guzzle 8.8.1, por segurança |

## Precisa de você

1. **Push:** entrar no GitHub neste servidor, ou enviar de outra máquina (seção 8).
2. **E-mail nos commits: resolvido.** A seu pedido, os 67 commits locais passaram a usar o Gmail dos commits antigos. Conteúdo, datas e mensagens são iguais; os códigos mudaram e foram atualizados neste arquivo.
3. **Rodeios:** os cinco começam em 18/12, daqui a dois dias. Publicar ou deixar passar?
4. **Fila editorial:** ler e aprovar os lotes. Agora são 45 textos prontos.
5. **"Arroz campeiro com linguiça":** troquei o título **no rascunho**, porque corresponde à receita. O nome antigo fica explicado no texto, e o endereço ainda é `arroz-de-china-pobre`. Trocar também?
6. **Romualdo XV e XVII:** continuam privados, como recomendação. Confirma?
7. **Privacidade:** aprovar os prazos de 7, 30, 90 e 30 dias.

## 1. Truco: causa raiz

**Na DESG-24 eu disse que a causa provável era a carga do servidor. Estava errado.** São duas causas, uma do teste e outra do portal:

| | O que acontecia | Prova |
|---|---|---|
| **Gatilho, no teste** | O container do Lighthouse tinha 64 MB de memória compartilhada, e o Chromium perdia arquivos com `ERR_INSUFFICIENT_RESOURCES` | Com 64 MB, 4 de 14 medições perderam arquivos. Com 2 GB, nenhuma de 12 |
| **Defeito, no portal** | Uma falha de rede passageira derrubava o jogo de vez. O aviso de erro era mais baixo que o espaço reservado, e a página saltava (CLS 0,888) | Reproduzido derrubando conexões de verdade |

O mesmo defeito atingiria um visitante com sinal ruim. **No Safari era pior:** o navegador guarda a falha, e nem recarregar a página resolvia.

**Agora:** o esqueleto continua na tela, o portal baixa os arquivos de novo e recarrega uma vez. Se não der, aparece "Tentar novamente", sem salto. Vale para todos os jogos e ferramentas. As regras não mudaram.

| Verificação | Resultado |
|---|---|
| 20 cargas seguidas, celular de 360 px, sem cache | **20 de 20**, CLS 0, nenhum pedido perdido, cerca de 0,2 s cada |
| Falha passageira em 3 arquivos diferentes, em Chromium, Firefox e WebKit | Recupera com **uma** recarga |
| Falha contínua | Para no botão, sem repetir recargas |
| Site sem resposta | Avisa e não perde a página |
| Partida e preferências salvas | Iguais antes e depois |
| Lighthouse com 64 MB, depois da correção | As 4 de 14 com falha se recuperaram, com CLS 0 |

- **Descartados:** SSR e hidratação, motor do Truco e versão dos arquivos. As falhas eram de rede, e o resto carregou igual em todas as medições.
- **Nota do Lighthouse no celular:** 67 ou 68, igual à DESG-24. O servidor de desenvolvimento não comprime arquivos.
- **Para repetir:** `tests/e2e/publico/truco.mjs`.

## 2. Fila editorial no navegador

**39 verificações, nenhuma falha**, em banco descartável e com contas fictícias, já removidos.

- **Passaram:** os cinco filtros, a prévia, a aprovação individual e em lote, a confirmação de leitura, as permissões (visitante, conta comum, conta de jogos), a fila vazia, o envio em andamento e a conexão perdida.
- **Tudo ou nada:** um texto alterado na última hora, ou sem direito aprovado, barra o lote inteiro. Duas pessoas aprovando juntas publicam uma vez só.
- **Telas:** 320, 390, 768 e 1280 px, sem rolagem lateral e sem falha de acessibilidade.
- **Limitação:** a prévia abre pelo editor, e a de receita não mostra ingredientes nem passos.
- **Capturas:** `docs/imagens/desg-25/`. **Para repetir:** `tests/e2e/fila/run.sh`.

## 3. Os 80 rascunhos

| Classificação | DESG-24 | Agora |
|---|---|---|
| Pronto para publicação | 25 | **45** |
| Necessita revisão factual | 24 | **3** |
| Necessita imagem | 26 | **27** |
| Necessita comprovação de direitos | 2 | **2** |
| Duplicado ou inadequado | 3 | **3** |

"Pronto" quer dizer pronto para a **sua** leitura. A lista está em `docs/fila-editorial.md`, e todos seguem como rascunho.

**Erros de fato corrigidos:**
- **Alceu Wamosy:** o texto o punha do lado errado em 1923. Ele lutou pelo governo de Borges de Medeiros.
- **Hino Rio-Grandense:** pela Lei 5.213/1966, Corte Real revisou a música, não adaptou a letra.
- **Qorpo-Santo:** o afastamento e a interdição começaram em 1862, não em 1864.
- **Enchente de 1941:** os desabrigados eram pouco mais de um quarto da população, não "quase um quarto".
- **Primeiro trem:** a linha até Uruguaiana ficou completa em 1910, não em 1907.
- **Calegari e Lunara:** o domínio público agora se apoia na morte dos dois, em 1937, e não na idade das fotos.
- **Salamanca do Jarau:** o motivo da recusa de Blau contrariava a versão clássica.
- **Bugio:** traz as versões da origem, cada uma com fonte.

**Receitas:**
- **Feijão campeiro:** dessalga e molho na geladeira, com pelo menos três trocas de água.
- **Galeto:** a marinada que tocou a ave crua é fervida antes de pincelar.
- **Entrevero:** a variação deixava o coração de galinha malcozido.
- **Vaca atolada:** pede mandioca de mesa, porque a brava é tóxica.
- **Doce de abóbora:** prazo menor e alerta de botulismo.
- **Tempos:** acertados em dez receitas que não fechavam com os passos.
- **Ninguém cozinhou nada.** Quantidades, sal e rendimento só se confirmam na cozinha.

**Ainda em revisão factual:** Wamosy (casamento só em blog e site de notícias), cavalo crioulo (origem só na associação da raça) e Aureliano de Figueiredo Pinto (ano do livro e local da morte).

**Fontes:** cerca de 130 endereços consultados, citados em cada texto. Entre eles: UFRGS, PUCRS, USP, UFMG, Embrapa, Ministério da Saúde, FDA, MTG, Priberam, Michaelis e Jornal do Comércio. O que não se confirmou saiu do texto ou está anotado na fila. As páginas do USDA não abriram e não são citadas.

**Seu banco:** 78 rascunhos foram atualizados, com a versão anterior no histórico. Os dois do Romualdo não mudaram. As 103 publicações no ar continuam idênticas. Cópia de antes: `/home/teste/desg25-rascunhos-antes.sql.gz`.

## 4. Imagens

`docs/inventario-imagens.md` lista o que falta, a cena, a origem aceita e o formato. **Nenhuma imagem foi criada.** Para receitas, indico foto própria: cozinhar para fotografar também confere as quantidades. Para lendas, ilustração identificada.

## 5. Agenda e privacidade

- **Iguais:** cinco rodeios em revisão, fontes do MTG inativas, publicação automática desligada.
- **Pedido ao MTG:** pronto em `docs/minuta-autorizacao-mtg.md`. **Não foi enviado.**
- **Prazos de 7, 30 e 90 dias:** expurgo, anonimização e preservação dos eventos públicos passaram nos testes automáticos. Os 30 dias das cópias dependem do servidor, não do código.
- **Retenção e política:** retenção desligada, política publicada sem mudança. O formulário fica fechado em produção; neste ambiente continua aberto, para testes.

## 6. Testes

| Verificação | DESG-24 | Agora |
|---|---|---|
| PHP | 484 | **484** |
| JavaScript | 137 | **142** (5 novos) |
| Servidor de jogos | 63 | **63** |
| TypeScript, PHPStan, Pint, build, SSR, `git diff --check` | Sem erros | Sem erros |
| Jornadas públicas no navegador | 128 | **128** |
| Composer e npm | 0 falhas | 0, depois de atualizar o Guzzle |
| Banco | Íntegro | Íntegro |

**Guzzle:** saiu nesta semana um aviso de gravidade alta. Atualizei só ele e o `psr7`, do qual depende, e repeti os testes PHP e o PHPStan.

## 7. Segurança do que será enviado

- **Nenhum segredo** nos commits: procurei chaves, tokens e os valores do seu `.env`. As duas chaves encontradas são fictícias, de ambientes de teste.
- **Nenhum** dump, backup, log ou certificado.
- **Fora dos commits:** `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`. Os dois primeiros já existem no GitHub em versão antiga; as suas mudanças ficaram só aqui.
- **Fica visível:** o Gmail dos commits e, neste relatório, o IP interno `172.16.1.147`.

## 8. Git e push

| Item | Situação |
|---|---|
| Commit inicial | `297f17862b0f4bb155b230bdd9027f89dbb3d7ac` |
| `origin/main` | `53a448adece13f7c944852e41b898a54e50e3b03` (DESG-05) |
| Divergência | 61 commits locais no início; **nenhum** remoto a incorporar |
| Conflitos | Nenhum |
| Histórico | Só os commits nunca enviados foram reescritos, para trocar o e-mail. Cópia de antes: `/home/teste/desg25-trabalho/antes-troca-email.bundle` |
| Push | **Não feito.** O Git pede usuário e senha, e não há nenhum configurado |
| SHA publicado | Nenhum ainda. HEAD e `origin/main` **não** são iguais |

Não é preciso forçar nada: o envio é direto. Com acesso, basta `git push origin main`.

**O GitHub Actions vai falhar depois do push**, por motivos anteriores a esta etapa: usa PHP 8.3, e as dependências pedem 8.4; e chama `lint:check` e `format:check`, que não existem no `package.json`. Não mexi, porque alterar esse arquivo exige uma permissão a mais no token.

## 9. Pendências para produção

- [ ] Push e conferência do SHA
- [ ] Corrigir o GitHub Actions
- [ ] Suas decisões, no início
- [ ] Fotos e teste das receitas na cozinha
- [ ] Ensaiar a imagem de produção em outro ambiente
- [ ] SMTP real, controlador e contato na política

Aguardo a sua aprovação. Nenhum módulo novo foi iniciado.

## Histórico preservado

# DESG-24 — Consolidação editorial, crescimento orgânico e preparação para lançamento

Data: 16/12/2026. Feito só no ambiente de desenvolvimento, em commits locais. Nada foi publicado: nem texto, nem evento, nem política. Sem push, deploy, VPS ou e-mail externo.

**Correio executado:** SHA-256 `40466b032f31efecab01174c4500da4cac70b7d727fb228319329e5e931876fd`.

**Não foi feito:** o ensaio da imagem de produção. Comecei um, isolado e local. Parei e removi tudo quando você avisou que este servidor é de desenvolvimento e não precisa de deploy. As imagens do portal e dos jogos chegaram a ser construídas sem erro, mas **nunca foram executadas**.

| Commit | Assunto |
|---|---|
| `116bc25` | Retenção dos envios da agenda (desligada) e chave do formulário |
| `023eff9` | Fila editorial e aprovação em lote |
| `64e119a` | Jornadas públicas no navegador e acessibilidade da Forca |
| `b630c21` | SEO e links "Veja também" |
| `26eb7b1` | Minuta de privacidade, calendários de 2027 e lista de lançamento |

## Decisões que dependem de você

1. **Cinco rodeios começam em 18/12**, daqui a dois dias. Publicar ou deixar passar?
2. **Fila editorial:** ler e aprovar os lotes em `/admin/fila-editorial`.
3. **Casos do Romualdo XV e XVII:** têm crueldade contra animais e estereótipos. Publicar com nota de contexto ou deixar de fora?
4. **"Arroz de china pobre":** o nome é pejorativo. Manter com a nota ou trocar o título?
5. **Privacidade:** aprovar a minuta, os prazos de 30 e 90 dias e o de 30 dias para as cópias de segurança.
6. **MTG:** pedir a autorização para reusar os calendários.

## 1. Auditoria editorial

| Classificação | Rascunhos |
|---|---|
| Pronto para publicação | **25** |
| Necessita revisão factual | **24** |
| Necessita imagem | **26** |
| Necessita comprovação de direitos autorais | **2** |
| Conteúdo duplicado ou inadequado | **3** |
| **Total** | **80** |

- **Os 25 prontos** estão em cinco lotes: lendas (6), assombrações (5), causos e contos (6), costumes à mesa (6) e memórias (2). "Pronto" quer dizer pronto para a **sua** leitura.
- **Revisão factual:** quase todos são textos curtos apoiados em uma só fonte. Não confirmei os fatos na internet; isso ficou para a revisão.
- **Imagem:** 26 das 27 receitas. O portal não tem nenhuma foto, e ninguém testou as quantidades e os tempos na cozinha.
- **Feijão campeiro** está em revisão factual: manda dessalgar o charque por 8 horas sem dizer que é na geladeira.
- **A tela** só publica o que está pronto, sem alteração desde a auditoria, com direitos aprovados e com a confirmação de leitura. Se um do lote falhar, nenhum sai.
- A lista completa, com o motivo de cada um, está em `docs/fila-editorial.md`.

**Correção do relatório da DESG-23.1:** eu disse que os "53 rascunhos" eram todos os que não são receitas. Errado. São 21 textos culturais, 27 receitas e 5 artigos de Costumes à mesa. Os outros 27 são textos mais antigos do acervo.

## 2. Agenda

| Evento | Município | Data | Na planilha guardada do MTG |
|---|---|---|---|
| CTG Rodeio de Encruzilhada | Encruzilhada do Sul | 18 a 20/12 | Confere |
| CTG Tapera Velha | Tupanciretã | 18 a 20/12 | Confere |
| 37º Rodeio CTG Vaqueanos da Tradição | Capela de Santana | 18 a 20/12 | Confere |
| PQT Cavaleiros da Estrada | Venâncio Aires | 18 a 20/12 | Confere |
| CTG Fronteira do Rio Grande | Vicente Dutra | 18 a 20/12 | Confere |

- **Falta nos cinco:** local, horário, organização e contato. Quatro trazem só o nome da entidade, não o do evento.
- **Só há uma fonte.** Busquei na internet e não achei confirmação independente de nenhum. Antes de publicar, vale ligar para a entidade.
- **2027:** não encontrei calendário oficial. O passo a passo do cadastro está em `docs/agenda-regional.md`. Nada foi inventado nem cadastrado.
- `AGENDA_AUTO_PUBLISH` continua `false`, e as duas fontes, inativas.

## 3. Privacidade e retenção

**Proposta pronta, testada e desligada** (`AGENDA_RETENCAO=false`):

- Não confirmados: 7 dias (já valia).
- Confirmados sem decisão: aviso no dia 23 e exclusão no dia 30.
- Decididos: contato, textos e notas apagados em 90 dias. Resta um registro sem dados de pessoas.
- Eventos publicados nunca são tocados. Imagens sem dono são apagadas em um dia (já valia).

**Novo:** em produção, "Divulgue seu evento" nasce **fechado** (`AGENDA_FORMULARIO`). Só abre quando alguém ligar.

A minuta foi completada, e o ciclo das cópias está em `docs/retencao-agenda.md`. A política publicada não mudou.

## 4. SEO

Rastreio de todas as páginas públicas: 239 lidas, 222 indexáveis, 198 no sitemap. **Nenhum problema restante.**

| Encontrado | Corrigido |
|---|---|
| 25 links para `?page=1` repetiam a primeira página | Apontam para o endereço limpo |
| Páginas 2 em diante com o mesmo título | Dizem "página N" |
| Página além da última respondia 200, vazia | 404 |
| Agenda e campeonatos vazios indexáveis | Ocultos até terem conteúdo |
| Home sem descrição no compartilhamento | Preenchida |
| Imagem social sem medidas, para o WhatsApp | 1200×630 informados |
| Clássicos com a conta do portal como autora | Autor verdadeiro nos dados estruturados |

**"Veja também":** uma linha de até três links no fim de textos, receitas e eventos, por assunto. Só mostra o que está no ar.

O compartilhamento foi conferido pelos metadados, não no aplicativo do WhatsApp.

## 5. Navegação e publicidade

- **Layout preservado:** Truco é o primeiro destaque; a home tem no máximo três eventos e nenhuma paginação; Sabores da Terra está no menu. Conferido em 360 e 1366 px.
- **Publicidade desligada:** nenhum anúncio nem pedido a outro site nas 17 páginas testadas. Nos jogos e formulários não existe espaço de anúncio. Não medi os espaços com anúncios ligados.
- **Apoio voluntário:** preservado e desligado, como estava.
- **Corrigido:** a palavra do Jogo da Forca não era lida direito por leitores de tela.

## 6. Testes

| Verificação | Resultado |
|---|---|
| PHP | 484 passaram (14 novos) |
| JavaScript e servidor de jogos | 137 e 63 passaram |
| TypeScript, PHPStan, Pint, build e SSR | Sem erros |
| Jornadas públicas no navegador, com acessibilidade | 128 de 128 |
| Ensaio da agenda, em banco descartável | 92 de 92 |
| Composer e npm | Nenhuma vulnerabilidade conhecida |
| Banco | Tabelas íntegras; conteúdo igual ao de antes, com uma migração a mais |

**Lighthouse**, neste servidor: acessibilidade 100 em tudo. Desempenho de 93 a 98 no computador e de 65 a 70 no celular.

- O celular sai baixo porque o servidor de desenvolvimento não comprime os arquivos. A nota que vale é a da imagem de produção, **ainda não medida**.
- SEO fica em 61 a 69 porque o desenvolvimento bloqueia os buscadores de propósito.
- **Truco no celular** deu 44 em duas de cinco medições, com um salto na página. O elemento que saltou parece ser o aviso de "não foi possível carregar". A provável causa é este servidor sob carga, mas não comprovei. Nas outras três, salto zero.

**Não verificado:** a tela da fila editorial passou nos testes automáticos, mas não foi aberta em um navegador, porque exigiria criar uma conta no seu banco.

## 7. O que falta para o lançamento

A lista completa está em `docs/lancamento.md`: variáveis, SMTP, worker, agendador, migrações, cópia, permissões, SSR, HTTPS, cache, monitoramento, abertura aos poucos e volta atrás.

- [ ] Suas decisões, acima
- [ ] Ensaiar a imagem de produção em um ambiente de testes separado
- [ ] SMTP real, testado com um endereço seu
- [ ] Fotos próprias ou com licença comprovada
- [ ] Controlador, contato e vigência da política no painel

Aguardo a sua aprovação. A próxima etapa não foi iniciada.

## Histórico preservado

# DESG-23.1 — Fechamento da agenda comunitária

Data: 16/12/2026. Os seis itens foram implementados, testados e gravados em commits locais por assunto. Nenhum item ficou bloqueado. Sem push, deploy, VPS ou e-mail externo. A DESG-24 não foi iniciada.

**Correio executado:** SHA-256 `ec5eaa34bfa263fe1838034df43d8ac9d2d1826ae14598237b5e4a8608926657`. As entregas `43b4d76` e `6412797` estavam presentes.

| Commit | Assunto |
|---|---|
| `b8947e1` | Imagens de até 5 MB no ambiente local e 413 de verdade |
| `bbd8950` | Seminários de interesse regional |
| `4e20448` | Mesmo local também aponta possível duplicidade |
| `a9bd45e` | Aviso por e-mail da decisão |
| `0f2ea44` | Ensaio reproduzível, minuta de privacidade e operação |

**Precisa de você:**
1. **Os cinco rodeios começam em 18/12, daqui a dois dias**, e continuam em revisão.
2. **Aprovar a minuta de privacidade** (`docs/proposta-privacidade-agenda.md`) e decidir as lacunas que ela lista.
3. **Antes de abrir ao público:** configurar o SMTP e seguir o roteiro de `docs/agenda-regional.md`.

## 1. Fluxo completo no navegador

Versão final do código, em MySQL descartável:

| Rodada | Banco | Aprovadas | Falhas | Erros do portal |
|---|---|---|---|---|
| 1 | Limpo | **92** | **0** | 0 |
| 2 | Com os dados da primeira | **92** | **0** | 0 |

- **Coberto até a decisão:** envio, confirmação, aprovação, página pública, vínculo, rejeição, correção e cancelamento; link vencido, trocado e reutilizado.
- **Percursos separados:** o primeiro não tem duplicidade. O segundo usa o mesmo local com outro nome, e a publicação só sai depois de marcar a comparação.
- **Telas:** axe, contraste e rolagem lateral em 320, 390, 768 e 1440 px nas páginas públicas. O painel foi conferido em 1280 px. Teclado e foco foram testados em 390 px.
- **Erros do portal nunca são filtrados.** O roteiro provoca dois de propósito (413 e falta de rede), diz quais espera e falha se não aparecerem.
- **Causa do erro antigo:** o roteiro mexia no armazenamento de uma página em branco.
- **Antes das rodadas finais houve três execuções com uma ou duas falhas, todas do roteiro:** foto de teste pequena demais, medição errada do foco no botão do calendário, imagem lida antes de carregar e um horário fixo que aparecia nos eventos relacionados da segunda rodada.
- **Para repetir:** `tests/e2e/agenda/run.sh`.

## 2. Imagens de até 5 MB

**Quem limitava a 2 MB era o PHP web do container local** (`upload_max_filesize = 2M`, sem arquivo de configuração). Nesse ambiente não há proxy no caminho. O Laravel e a página já aceitavam 5 MB.

Medido em `http://172.16.1.147:8000`, com um campo obrigatório vazio para nada ser gravado:

| Arquivo | Antes | Agora |
|---|---|---|
| 2 MB exatos | Aceita | Aceita |
| 2 MB + 1 byte, 3 MB | Recusada | **Aceita** |
| 5.242.880 bytes (limite) | Recusada | **Aceita** |
| 5.242.881 bytes | Recusada, sem dizer por quê | "A imagem pode ter até 5 MB." |
| 8,5 MB e 13 MB | **200, com aviso do PHP** | **413** |

| Camada | Limite efetivo |
|---|---|
| Navegador | 5 MB por arquivo |
| Nginx (ensaio e documentação de produção) | 12 MB de corpo |
| PHP web | 6 MB por arquivo, 8 MB de corpo |
| Laravel | 5 MB, 6.000 px de lado, 24 megapixels |

- **Defeito a mais, também na imagem de produção:** acima de 8 MB, o PHP respondia 200 no lugar de 413. Corrigi no `Dockerfile` de produção, mas **não reconstruí essa imagem**; o efeito foi comprovado no PHP do ambiente local e do ensaio.
- **No navegador:** os campos continuam preenchidos e as mensagens estão em português, inclusive no 413.
- **Seus arquivos Docker não mudaram.** O ajuste está em `docker/php/uploads.ini` e `compose.uploads.yaml`, e acrescentei esse último ao `COMPOSE_FILE` do `.env`. Recriei os containers `app` e `ssr` do projeto.

## 3. Aviso da decisão

| Pedido | Decisão | Mensagem | Link |
|---|---|---|---|
| Evento | Aprovado | Aprovado e na agenda | Página do evento |
| Evento | Vinculado a evento público | Já estava na agenda | Página do evento existente |
| Evento | Vinculado a evento não público | A redação já tinha o registro | Nenhum, nem o nome do outro evento |
| Correção | Aprovada | Evento atualizado | Página do evento |
| Cancelamento | Aprovado | Marcado como cancelado | Página do evento |
| Qualquer um | Rejeitado | Decidiu não publicar, ou não mudar | Nenhum |
| Não confirmado, ou contato já apagado | — | Nenhuma | — |

Se o evento deixar de ser público antes do envio, a mensagem sai sem link.

**Comprovado no MySQL:**
- **E-mail fora do ar:** a decisão ficou, o aviso voltou para a fila e saiu na segunda tentativa. Uma mensagem.
- **6 decisões simultâneas:** uma decisão, um aviso, uma mensagem.
- **O mesmo envio em 6 processos:** uma mensagem.
- **Fila e registros:** sem e-mail nem motivo interno.

**Comprovado nos testes automáticos:** transação desfeita não avisa; contato apagado não recebe; aviso perdido volta para a fila.

**Limites:** "entregue" significa aceito pelo servidor de e-mail, e não recebido pela pessoa. Um envio interrompido no meio fica "sem confirmação" e só é repetido por comando, para não duplicar. São 4 tentativas, com 1, 5 e 30 minutos entre elas. Os limites antispam não mudaram.

## 4. Duplicidades

A regra do nome (80% igual) não mudou. Um local específico igual, no mesmo município e em datas que se cruzam, agora também conta.

| Caso (evento publicado em um parque) | Antes | Agora |
|---|---|---|
| Nome parecido | Aponta | Aponta |
| Outro nome, mesmo parque | — | **Aponta** |
| Mesmo parque com outros acentos, caixa, espaços ou com o município no fim | — | **Aponta** |
| "Parque Municipal", "a definir", vazio | — | — |
| Outro município, ou homônimo em outro estado | — | — |
| Edição do ano seguinte | — | — |

- **Nos dados reais, nada muda por enquanto:** a planilha de rodeios não informa o local.
- **Painel:** mostra motivos e diferenças, na análise do envio e na fila de importados.
- **Consulta:** uma só, com 1 ou 31 candidatos. Com 20 mil eventos fictícios, lê só as linhas do município, em vez da tabela inteira. Foi preciso um índice novo.
- **Limitação:** abreviações, como "Pq." e "Parque", não são reconhecidas.

## 5. Seminários

Cópias locais das planilhas, com os mesmos bytes e o relógio em 16/12/2026 17:25:

| Calendário geral | Antes | Depois |
|---|---|---|
| Itens lidos | 39 | 42 |
| Excluídos por palavra | 28 | 25 |
| Já encerrados | 37 | 40 |
| Sem data | 2 | 2 |
| Novos | 0 | 0 |

Nenhuma das 39 decisões anteriores mudou, nem as 333 do calendário de rodeios. Os três seminários passam a ser lidos e **continuam fora, por já terem ocorrido**:

| Linha | Seminário | Data | Com a regra nova |
|---|---|---|---|
| 10 | 38º Seminário Estadual de **Pendas** | 07/03 | Encerrado. Se fosse futuro, iria para análise: o erro de digitação na fonte não é adivinhado |
| 21 | 25º Seminário de Cultura Campeira | 21/03 | Encerrado. Tema reconhecido |
| 66 | 5º Seminário Estadual de Prendas Mirins e Piás | 24/10 | Encerrado. Tema reconhecido |

**Exemplo futuro fictício:** o seminário tradicionalista entrou em revisão, o ambíguo ficou "Para análise" e a inscrição continuou excluída. Simulação e importação deram decisões iguais, e a segunda importação não criou nada.

## 6. Privacidade e operação

- **Minuta:** `docs/proposta-privacidade-agenda.md`. A política publicada não mudou.
- **Prazos conferidos no código:** 7 dias para não confirmados e 90 dias para o contato depois da decisão.
- **Pedidos confirmados sem decisão não têm prazo.** Contato e imagem ficam até alguém decidir.
- **Outras lacunas:** o resto do pedido fica guardado sem prazo, e faltam canal do controlador, base legal, provedor de e-mail e prazo das cópias de segurança.
- **Textos do formulário:** agora dizem que o e-mail também serve para avisar da decisão.
- **Operação:** `docs/agenda-regional.md`, em "Antes de abrir ao público", cobre SMTP, worker, agendador, expurgo e falhas.

## 7. Testes

| Verificação | DESG-23 | Agora |
|---|---|---|
| Comando rápido | 39 aprovados | **63** |
| PHP completo | 446 | **470** (24 novos, nenhum removido) |
| JavaScript / servidor de jogos | 136 / 63 | 136 / 63 |
| TypeScript, PHPStan, Pint, build e SSR, `git diff --check` | Sem erros | Sem erros |
| Playwright da agenda comunitária | 72 e 1 aviso; a repetição parou | **92 e 92, sem falhas** |
| Migrações em MySQL, com dados | 2 idas e voltas | 3 idas e voltas, dados iguais |

Não repeti os roteiros de navegador da home, da cultura e dos jogos, nem o Lighthouse: esta rodada não mexeu nessas páginas.

## 8. Comprovado e simulado

- **Real:** limites de upload no ambiente local e os bytes das planilhas do MTG, já guardados. Nenhuma nova consulta ao MTG.
- **Simulado:** todos os envios, decisões, e-mails, falhas e o seminário futuro. Os e-mails foram para um capturador local.
- **Não testado:** SMTP real, entrega a caixas reais e a imagem de produção reconstruída.

## 9. Banco de trabalho, antes e depois

- **Iguais:** 5 rodeios em revisão, 0 eventos publicados, 0 envios, 183 publicações com a mesma soma de verificação, fontes inativas. Jogos, publicidade e o limite de 3 eventos na home não foram alterados.
- **Rascunhos:** são 80, os 53 textos citados no correio mais 27 receitas. Todos intactos.
- **Mudou:** três migrações aplicadas. Uma delas troca a regra de seminários na fonte "Calendário Geral", que continua inativa.
- **Ensaio removido:** containers, banco e arquivos.

## 10. Pendências

1. Revisar os rodeios de 18/12.
2. Aprovar a minuta e decidir os prazos em aberto.
3. Autorização do MTG para reusar os calendários; as fontes ficam inativas até lá.
4. A cobertura das fontes termina em **31/12/2026**. Faltam os calendários de 2027.
5. SMTP, worker e agendador em produção, antes de abrir o formulário.

**Evidências:** `docs/imagens/desg-23.1/`, só com dados fictícios.

**Fora dos commits:** `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`. O `.env` não é versionado.

Aguardo aprovação antes de iniciar a DESG-24.

## Histórico preservado

# DESG-22.1 e DESG-23 — Confiabilidade das importações e "Divulgue seu evento"

Data: 16/12/2026. As duas etapas foram implementadas, testadas e gravadas em commits locais separados. Sem push, deploy, VPS, e-mail real ou mudança na infraestrutura compartilhada. A DESG-24 não foi iniciada.

| Etapa | Commit | Resumo |
|---|---|---|
| DESG-22.1 | `43b4d76` | Simulação e importação usam a mesma decisão; avisos de ausência e de fim da cobertura |
| DESG-23 | `6412797` | Envio público de eventos, correções e cancelamentos, com confirmação de e-mail e decisão da redação |

**Preservado no banco local:** `AGENDA_AUTO_PUBLISH=false`, 2 fontes do MTG inativas, 5 eventos em revisão, 53 rascunhos e nenhum envio público. Truco, limite de 3 eventos na home e publicidade desligada não mudaram.

**Precisa de você antes de abrir ao público:** configurar o e-mail de envio e aprovar o texto da Política de Privacidade (seção 8).

## 1. DESG-22.1: a divergência de 4 contra 5

**Paridade atual, comprovada.** Banco SQLite descartável, estado inicial igual, relógio congelado em 16/12/2026 17:25 (America/Sao_Paulo) e os mesmos bytes:

| Arquivo | SHA-256 | Bytes | Itens comparados | Divergências | Simulação | Importação | 2ª importação |
|---|---|---|---|---|---|---|---|
| Rodeios 2026 | `26429930fbda072c42e9b37232e5688ab9fd3a5b470967eb401c74ea77390611` | 21.942 | 333 | **0** | 5 novos | 5 novos | **0 novos**, 5 iguais |
| Geral 2026 | `d902a848d50d9bb7b48ecfaf9a1b62b4cd1b71ed39c3a183986c2ac649f21112` | 6.138 | 39 | **0** | 0 | 0 | 0 |

- A comparação foi linha a linha: identificador, decisão, motivo e duplicidade. Não há linhas repetidas nesses arquivos; o caso é coberto por teste.
- A simulação não gravou eventos nem alterações, não mexeu nas fontes e não pôs nada na fila. Ela grava só o próprio registro e a cópia dos bytes.

**Causa histórica: provável, não comprovada.** As duas execuções tiveram 333 linhas e 21.942 bytes, com 11 minutos entre elas. Nos avisos guardados, as mesmas linhas passaram de "Sem data de início" para "Evento já encerrado". Isso indica que **o leitor de datas foi alterado entre a simulação e a importação**, durante o desenvolvimento da DESG-22. Os bytes não foram guardados, e só os 50 primeiros avisos ficaram. Por isso não dá para provar qual dos cinco eventos faltava.

**Para não repetir:** cada leitura agora guarda SHA-256, cópia dos bytes por 30 dias, estatísticas e a decisão de cada linha. `agenda:reprocessar` relê os mesmos bytes com o relógio congelado.

## 2. Calendário geral reconciliado

A fonte não mudou de tamanho. As "79 linhas" eram quebras de linha: o arquivo não termina com uma, então tem **80 linhas**.

| Parte | Linhas |
|---|---|
| Título, linhas vazias e nota | 4 |
| Cabeçalho (linha 5) | 1 |
| Sem nome: nota final e legenda de cores | 8 |
| Excluídas por palavra: reuniões, prazos, inscrições, cursos, seminários, posse | 28 |
| **Itens lidos** | **39** |
| **Total** | **80** |

- **Dos 39 itens:** 37 já encerrados e 2 "TRANSFERIDO" sem data (linhas 13 e 30). Antes do ajuste do leitor eram 18 encerrados e 21 sem data.
- **Cobertos por teste:** intervalos entre meses e "TRANSFERIDO" sem data. Nenhuma data é adivinhada.
- **Decisão editorial possível:** os três seminários excluídos (2 estaduais e o de Cultura Campeira) podem interessar ao público. Para incluí-los, retire "seminario" das palavras excluídas.

**Os cinco rodeios conferem com a fonte**, sem divergência de nome, município ou data (18 a 20/12): linhas 58, 104, 213, 274 e 319. Continuam em revisão. Dos outros 328, 327 já terminaram e 1 tem data com erro de digitação na fonte ("30 de janero", linha 7).

**Atenção ao prazo:** os cinco começam em **18/12, daqui a dois dias**.

## 3. Ausências e cobertura anual

- **Aviso de ausência:** aparece em "Alterações detectadas" quando um evento futuro falta em duas leituras completas seguidas da mesma fonte e temporada. É um aviso só, que se resolve se o evento voltar, com histórico. Nunca cancela, apaga ou despublica.
- **Comparação antes dos filtros editoriais.** Não contam: simulação, falha, leitura vazia ou cortada, ou com menos da metade dos itens da anterior. Uma resposta "sem mudança" (304) repete a última leitura completa.
- **Completude não verificável:** RSS e páginas JSON-LD não dizem se a lista está inteira. O painel pede a revisão da fonte.
- **Fim da cobertura:** campo novo na fonte, com aviso a partir de 30 dias antes e depois do vencimento. As duas fontes do MTG foram marcadas até 31/12/2026, e **o painel já avisa**.
- **MTG 2027:** consulta em 16/12/2026 às 19h07. **Ainda não há calendário oficial de 2027.** Foram vistos a [página de calendários](https://www.mtg.org.br/calendarios-de-rodeio/), que só liga às duas planilhas de 2026, a página inicial, o [RSS](https://www.mtg.org.br/feed/) e a busca do site. Nenhum endereço foi deduzido.

## 4. DESG-23: o que o público vê

- **"Divulgue seu evento"** fica junto ao título da lista e no estado vazio, e leva a `/divulgue-seu-evento`. A volta à agenda mantém os filtros.
- **Antes do formulário:** explica que é gratuito, sem cadastro, com confirmação de e-mail e análise da redação.
- **Prévia:** separa o que é público do contato privado.
- **Erros:** ao lado dos campos, com foco no primeiro. Os dados ficam depois de uma falha; depois de recarregar, voltam os dados públicos, mas não o e-mail nem o arquivo, e a página avisa para escolhê-lo de novo.
- **Depois de confirmar:** "Recebemos seu evento para revisão".
- **Em cada evento:** "Informar correção ou cancelamento", com explicação, e-mail e link opcional, pelo mesmo fluxo de confirmação.
- **Campo a mais:** incluí "Endereço", opcional. Sem ele, uma correção de local deixaria o endereço antigo publicado.

**No painel, fila "Enviados pelo público":** possíveis duplicidades (manuais, importadas, da comunidade e outros envios), correção dos dados, aprovação com ou sem imagem, vínculo a evento existente e rejeição com motivo interno. Nas correções, a tabela mostra o valor na época do envio, o atual e o proposto, e a redação escolhe os campos.

## 5. Segurança e privacidade

- **Link:** token aleatório, uso único, 24 horas, só o hash no banco. Vem depois de `#`, fora de logs e do Referer. Abrir o link não confirma; só o botão.
- **Contato:** cifrado no banco, visível só para a redação, apagado 90 dias depois da decisão. Envios não confirmados são apagados em 7 dias.
- **Limites:** por IP e por caixa de e-mail, com teto de 6 mensagens por dia a uma mesma caixa. Respostas neutras e campo-armadilha.
- **Imagem:** até 5 MB, 6.000 pixels de lado e 24 megapixels, conferidos antes de decodificar. É regravada em WebP sem metadados e só fica pública enquanto o evento estiver publicado.

**Revisão independente de um trabalhador:** 3 achados médios e 8 baixos, **todos corrigidos**. Os principais ganharam testes de regressão.

| Achado médio | Correção |
|---|---|
| JPEG forjado mostrava um tamanho na conferência e outro ao decodificar, e podia esgotar a memória | Leitura própria do cabeçalho; formatos ambíguos são recusados |
| O reenvio permitia 219 e-mails em 24 h à mesma pessoa | Teto diário por caixa, uma mensagem por pedido, e `nome+algo@` conta como `nome@` |
| Corrigir o local mantinha o endereço antigo | Endereço no formulário e aviso ao editor |

**Defeito que só o MySQL mostrou:** o cancelamento falhava porque o tipo da alteração não cabia na coluna. Os testes em SQLite passavam; o ensaio pegou, e foi corrigido.

## 6. Reais e simulados

**Reais (internet):** uma leitura de cada planilha do MTG, como simulação, em que o banco ficou igual antes e depois; e a consulta sobre 2027.

**Simulados (ambiente descartável, dados fictícios):** paridade e reimportação com os bytes reais, todos os envios, correções, cancelamentos, imagens e e-mails. Os e-mails foram capturados por um servidor local. **Nenhum e-mail saiu.** As ausências foram verificadas só com arquivos de teste; nenhuma ocorreu na fonte real.

## 7. Testes e evidências

| Verificação | Resultado |
|---|---|
| PHP | **446 aprovados** (21 novos) |
| JavaScript e servidor de jogos | 136 e 63 aprovados |
| TypeScript, PHPStan, Pint, build e SSR | Sem erros |
| `composer audit` e `npm audit` | 0 falhas |
| Concorrência no MySQL | 6 aprovações simultâneas: **1 evento**. 6 confirmações simultâneas: **1 aceita** |
| Migração e rollback | Duas idas e voltas em MySQL descartável, com dados |
| Playwright, percurso da DESG-23 | 72 verificações aprovadas e 1 aviso, explicado abaixo |
| Playwright, regressões | Agenda 50, home 14, cultura e sabores 98, sem falhas; jogos 21 |

- **Percurso coberto:** envio até a publicação, depois correção e cancelamento; teclado, contraste, axe e rolagem lateral em 320, 390, 768 e 1440 px.
- **O aviso do percurso:** um erro de console da página em branco do próprio roteiro, não do portal. Ajustei o roteiro e repeti no mesmo banco. A repetição **parou na aprovação**, porque o envio era quase igual ao evento da rodada anterior e o painel exigiu a comparação de duplicidades, como deve. Não houve uma terceira rodada em banco limpo.
- **Jogos:** o único erro é o 404 já conhecido do terceiro jogador barrado na mesa cheia.

**Lighthouse** (celular / computador): agenda 96 / 100, formulário 95 / 100, home 96 / 100. Acessibilidade 100 e CLS 0 nas três.

**Evidências:** `docs/imagens/desg-23/`, só com dados fictícios. `painel-analise.webp` mostra o aviso de duplicidade.

## 8. Pendências e decisões

1. **Revisar os cinco rodeios até 18/12**, se quiser publicá-los a tempo.
2. **E-mail de envio:** hoje o ambiente local usa `MAIL_MAILER=log`. Para abrir ao público, configure SMTP, o worker e o agendador. Sem isso, o link não chega.
3. **Política de Privacidade:** o formulário aponta para ela, mas não alterei textos legais publicados. Sugiro incluir a finalidade do e-mail e os prazos de 7 e 90 dias.
4. **Calendários de 2027:** cadastrar quando o MTG publicar. A cobertura atual termina em 31/12/2026.
5. **Continuam da DESG-22:** confirmação formal do MTG sobre o reuso e ativação das fontes.

**Limitações:**
- A pessoa não recebe aviso quando o envio é aprovado ou rejeitado.
- A duplicidade depende de nome parecido, mesmo município e datas que se cruzam; nomes muito diferentes não são apontados.
- O container de desenvolvimento aceita arquivos só até 2 MB; a imagem de produção aceita os 5 MB.

## 9. Arquivos e comandos

- **Migrações:** `2026_12_16_500000`, `2026_12_16_500001` e `2026_12_16_600000`. Já aplicadas no banco local.
- **DESG-22.1:** `ImportEventSource`, adaptadores, `ReplayAgendaRead`, `PruneAgendaReads`, telas de fontes, importações e filas, `AgendaReliabilityTest`.
- **DESG-23:** `SubmitEvent`, `ConfirmSubmission`, `DecideSubmission`, `DuplicateFinder`, `EventImage`, `EventFieldRules`, `SendSubmissionConfirmation`, `PruneEventSubmissions`, `EventSubmissionPolicy`, páginas em `portal/event-submission` e `admin/agenda/submission`, `EventSubmissionTest`.
- **Documentação:** `docs/agenda-regional.md` (fluxo, e-mail, fila, agendador e variáveis), `docs/producao.md` e `.env.example`.

```bash
php artisan agenda:reprocessar {fonte} --leitura=N --data=2026-12-16T17:25   # relê os mesmos bytes, sem gravar eventos
php artisan agenda:limpar-leituras     # diário, 03:40
php artisan agenda:limpar-envios       # diário, 03:50
php artisan queue:work                 # envia os links de confirmação
php artisan test --filter="AgendaReliability|EventSubmission|AgendaImport"
```

**Fora dos commits:** `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.

Aguardo aprovação antes de iniciar a DESG-24.

## Histórico preservado

# DESG-22 — Agenda Regional Inteligente

Data: 16/12/2026. Origem: novo `correio.md`, que aprova a DESG-21.1 e autoriza a DESG-22. Trabalho só local: sem push, deploy, VPS ou infraestrutura compartilhada. Canastra e DESG-23 não foram iniciadas. A publicidade continua desligada.

**Situação:** implementada, homologada e no commit local `c946b4f`. **Nenhum evento importado foi publicado**: a publicação automática está pronta, mas desligada.

**Precisa de você:** seção 10.

## 1. Consolidação editorial

- **Commits locais:** os anteriores foram preservados (`f03481e` e `dc46bc8` da DESG-21.1).
- **Sabores da Terra:** as nove categorias foram mantidas.
- **Rascunhos:** os 53 conteúdos novos continuam como rascunho.
- **Coleções:** ganharam um acesso discreto no fim da Cultura Regional, com uma linha de links "Coleções da redação". A home não mudou.
- **Truco** continua como primeiro destaque.

## 2. Fontes reais (pesquisa de um trabalhador, 17 fontes abertas)

**Nenhum órgão oficial do RS publica eventos em iCalendar, JSON-LD `schema.org/Event` ou API.** O único dado estruturado encontrado são as planilhas públicas do MTG.

| Fonte | Formato | Situação |
|---|---|---|
| **MTG RS: Calendário de Rodeios 2026** (planilha ligada a mtg.org.br/calendarios-de-rodeio) | CSV público, 200 `text/csv`, 333 linhas | **Integrada**, cadastrada **inativa** |
| **MTG RS: Calendário Geral 2026** | CSV, 79 linhas, mistura reuniões internas e eventos públicos | **Integrada**, inativa, com palavras excluídas (reunião, prazo, inscrições, cursos…) |
| MTG: RSS | Notícias, não eventos | Não usar |
| Secretaria de Turismo do RS | Só HTML, sem feed | Manual, com link |
| Porto Alegre | `/agenda` responde **403** | Não contornado |
| Caxias do Sul | `robots.txt` proíbe robôs | Não usar |
| Passo Fundo | O RSS não traz a data do evento; o site reserva os direitos | Não usar automaticamente |
| Expointer, Secretaria da Agricultura, Pelotas, Santa Maria | Só HTML ou sem agenda | Manual, com link |
| CBTG, ENART, FEGART, Sebrae | Sem agenda, redireciona, fora do ar ou fora do tema | Não usar |

**Limitações das fontes do MTG:**
- As datas vêm em texto livre.
- O próprio MTG avisa que o calendário está "sujeito a alteração".
- Não há marcação de cancelamento.
- Os endereços das planilhas mudam a cada temporada.
- Não há termos que autorizem ou proíbam o reuso: importamos só fatos e citamos o MTG com link.
- As Regiões Tradicionalistas e os festivais municipais não foram pesquisados um a um.

## 3. Arquitetura

A estrutura existente foi reaproveitada: a tabela `regional_events`, o catálogo de municípios do IBGE, o agendador, a fila, o painel e a página pública. **Não há sistema paralelo.**

| Peça | Implementação |
|---|---|
| Fontes | Tabela `event_sources`. Cadastro, ativação e frequência no painel, só para administradores |
| Execuções | Tabela `event_imports`: resultado, HTTP, bytes, contadores e avisos de cada leitura |
| Alterações | Tabela `regional_event_changes`: o que mudou, se foi aplicado e quem conferiu |
| Leitura segura | `SafeFetcher`: só http/https nas portas 80/443, todo IP resolvido precisa ser público e fica fixado na conexão, redirecionamentos conferidos um a um, IP de conexão reconferido, 2 MB, prazo total |
| Formatos | Adaptadores para iCalendar, JSON-LD Event, RSS (só com a data do evento) e **CSV com colunas configuradas** (o das planilhas do MTG) |
| Normalização | Município pelo **código do IBGE**, texto puro e curto (400 caracteres), categoria por palavras ou pela fonte |
| Importação | Action `ImportEventSource`, job na fila (3 tentativas, espera crescente), agendador a cada 5 minutos só para as fontes vencidas, trava por fonte e intervalo de 10 s por domínio |

**Eventos ganharam:**
- código do IBGE, horários e endereço;
- situação (confirmado, remarcado, adiado ou cancelado) e entrada gratuita ou paga, quando a fonte confirma;
- origem, identificador externo, última verificação e marca de possível duplicidade;
- campos corrigidos à mão.

**Categorias da agenda:** são os **15 assuntos** dentro de "Agenda Regional", administráveis na tela Assuntos: rodeios, campereadas, festivais tradicionalistas, encontros de CTGs, bailes e fandangos, festas municipais e gastronômicas, feiras, acampamentos farroupilhas, cavalgadas, competições campeiras, festivais culturais, eventos turísticos, festivais nativistas e danças tradicionais. As categorias antigas continuam válidas para os eventos que já as usam.

**Regras da conciliação:**
- **Idempotente:** reimportar o mesmo feed não cria nem muda nada.
- **Uma falha na fonte nunca apaga eventos**, e um evento que some do feed fica como estava. Uma fonte com falhas seguidas espera mais antes de tentar de novo, até oito vezes a frequência.
- **Correção manual preservada:** o campo corrigido no painel não é sobrescrito, e a diferença fica registrada.
- **Evento já publicado não é alterado pela fonte sem revisão.** A mudança fica pendente em "Alterações detectadas", com o botão "Aplicar ao evento".
- **Datas e cancelamentos:** uma data diferente marca o evento como "remarcado", e o cancelamento da fonte marca como "cancelado".
- **Duplicidades:** um evento parecido de outra fonte (mesmo município, datas que se cruzam, nome 80% igual) vai para "Possíveis duplicidades". Nada é fundido nem apagado.
- **Rejeitado ou excluído:** um evento rejeitado, ou excluído pelo painel quando é importado, não volta em novas importações.
- **Sem IA, paga ou gratuita:** classificação e datas usam regras fixas. Datas pouco claras ficam de fora, nunca são adivinhadas.

## 4. Experiência pública e painel

**`/agenda-regional`, sempre no menu, mesmo vazia:**
- próximos eventos, este fim de semana ou um mês;
- município, categoria e busca, com os filtros recolhidos e só as cidades e categorias que têm eventos;
- atalho "Perto de você", que usa a região escolhida no pin, sem pedir geolocalização;
- cartões compactos com selos de cancelado, remarcado e gratuito;
- paginação no servidor (12 por página) e feriados do período;
- endereços antigos (`?month=`, `?municipality_code=`, feriados por categoria) continuam funcionando.

**Página do evento:**
- aviso de cancelamento ou remarcação;
- data, horário, local, organização e entrada (só se a fonte confirmou);
- **WhatsApp**, **"Adicionar ao calendário"** (arquivo .ics), site oficial e link da fonte, com a data da conferência;
- JSON-LD Event com situação e horário, sem preço nem notas inventados;
- outros eventos relacionados.

**Home:** no máximo 3 eventos, com "Ver agenda completa".

**Painel, Agenda regional (equipe editorial):**
- filas com números reais: Aguardando revisão, Possíveis duplicidades, Alterações detectadas, Cancelados, Publicados e Todos;
- ações Publicar, Rejeitar e Editar. Publicar exige município do IBGE e categoria;
- decisão sobre duplicidades;
- "Aplicar" e "Ignorar" nas alterações;
- histórico de cada evento.

**Painel, Fontes da agenda (só administradores):**
- cadastro, com o endereço conferido contra rede interna antes de salvar;
- **Simular agora**, Ler agora, Ativar e Desativar;
- última leitura e próxima, falhas seguidas;
- **histórico de importações**.

**SEO:** sitemap com os eventos publicados futuros ou dos últimos 30 dias (sem rascunhos nem eventos em revisão), canonical, Open Graph e BreadcrumbList.

**Publicidade:** um espaço novo, "Fim do evento", além do espaço da lista que já existia. Todos continuam desligados.

## 5. Importações: reais e simuladas, separadas

**Reais**, feitas no banco local com a internet, a partir das planilhas do MTG:

| Execução | Lidos | Novos | Ignorados | Observação |
|---|---|---|---|---|
| Rodeios, simulação (`--dry-run`) | 333 | 4 (não gravados) | 329 | Nada foi gravado |
| Rodeios, importação | 333 | **5**, em revisão | 328 | Os ignorados são eventos de 2026 já encerrados (hoje é 16/12) ou datas pouco claras |
| Calendário geral, importação | 39 | 0 | 39 | 18 encerrados e 21 com data em texto que o leitor não conhecia ("19 a 22/mar") ou "TRANSFERIDO" |
| Rodeios, reimportação | 333 | 0 | 328 | **Idempotente**: nada novo |
| Rodeios, depois do ajuste de categoria | 333 | 0 | 328 | 3 categorias corrigidas, registradas como alterações |

- **Eventos reais em revisão no banco local:** 18 a 20/12 em Encruzilhada do Sul, Tupanciretã, Capela de Santana, Venâncio Aires e Vicente Dutra, todos com o código do IBGE.
- **Nenhum foi publicado.**
- **As duas fontes continuam inativas.**
- Depois da importação real, o leitor passou a reconhecer as datas no formato "19 a 22/mar" e "23/fev a 01/mar".

**Ajustes feitos por causa dos dados reais:**
- **Datas:** o leitor passou a reconhecer "06 A 08 FEVEREIRO", intervalos entre meses e "19 a 22/mar". Erros de digitação como "janero" continuam de fora.
- **Categoria:** a planilha de rodeios ganhou `force_category`, porque a palavra "CTG" no nome de um rodeio o classificava como encontro de CTGs.

**Simuladas**, no ensaio parecido com produção e nos testes automáticos:
- **Ensaio:** a importação real do MTG apontou como possível duplicidade um rodeio digitado à mão em Encruzilhada do Sul. Também simulei uma mudança de data, alterando o registro da última importação, para ver a fila de alterações.
- **Testes:** com feeds falsos, sem rede: reimportação, data mudada, cancelamento, fonte fora do ar (503 e 404), conteúdo errado, resposta grande demais, execuções concorrentes, simulação, duplicidade entre fontes, HTML e links maliciosos, virada de dia pelo fuso.

## 6. Segurança (auditoria independente de um trabalhador)

| Achado | Gravidade | Correção |
|---|---|---|
| Um nome terminado em ponto (`http://localhost./`) escapava da fixação do IP e permitia SSRF por DNS rebinding (confirmado pelo auditor contra um servidor local) | **Alta** | O pedido sai com o mesmo nome que foi conferido, e o IP de conexão é reconferido. Coberto por teste |
| URL do feed gravada como link da fonte sem validação | Média | Só http(s), até 2.048 caracteres; senão, a página da fonte |
| Mudanças da fonte entravam direto em eventos já publicados | Média | Ficam pendentes até alguém aplicar |
| Quebra de linha isolada (CR) no arquivo .ics | Baixa | Caracteres de controle removidos |
| Um item ruim derrubava a importação da fonte | Baixa | Cada item em um ponto de salvamento próprio; horários validados |
| Custo de CPU em datas muito longas | Baixa | Texto de data limitado a 80 caracteres |
| Prazo do job menor que o pior caso da leitura | Baixa | Prazo total da leitura menor que o do job (90 s contra 120 s) |
| Faixas reservadas de IPv4 e IPv6 aceitas | Baixa | Recusadas (só unicast global no IPv6) |
| Feed em UTF-16 contornava a checagem de entidades | Informativa | Só UTF-8 |
| Editores viam o endereço lido das fontes | Informativa | Veem só o nome |
| Evento importado excluído voltava na importação seguinte | Informativa | Vira "rejeitado" |
| "Publicar" aceitava eventos já rejeitados | Informativa | Só a partir de revisão, rascunho ou não confirmado |

**Conferido e correto:**
- **Permissões:** as fontes são só para administradores; editores revisam os eventos.
- **Formulários:** atribuição em massa e CSRF sem falhas, e a publicação automática exige três chaves ligadas.
- **Endereços recusados:** IPs em decimal, octal ou IPv6, `localhost`, nomes internos do Docker, portas e usuário/senha no endereço.
- **Leitura da fonte:** limite de tamanho, ausência de XSS, nenhum `delete` no importador, simulação desfeita.

## 7. Migração e arquivos

**Migração** `2026_12_16_400000_create_agenda_import_engine`:
- cria as tabelas `event_sources`, `event_imports` e `regional_event_changes` e as colunas novas de `regional_events`, com índices para fonte + identificador externo, status + data, município e situação;
- cria os 15 assuntos da agenda.

Aplicada e desfeita duas vezes localmente. O `down()` foi corrigido para soltar as chaves estrangeiras antes dos índices.

**Novos:**
- Ação, job e comandos: `ImportEventSource`, `ImportEventSourceJob`, `agenda:importar`, `agenda:fontes`.
- Leitura e adaptadores: `SafeFetcher`, `FetchFailed`, `FetchResult`, `ExternalEvent`, os 4 adaptadores e `EventNormalizer`.
- Modelos e serviços: `EventSource`, `EventImport`, `RegionalEventChange`, `EventCalendarFile` e `EventSourceController`.
- Páginas: `admin/agenda/sources`, `source-form` e `imports`, e o componente `event-card`.
- Dados, configuração e documentação: `config/agenda.php`, `database/data/agenda/fontes.json` e `docs/agenda-regional.md`.
- Testes e evidências: `tests/Feature/AgendaImportTest.php` e `docs/imagens/desg-22/`.

**Alterados:**
- Controladores público e do painel da agenda, sitemap, menu, Cultura Regional (coleções) e agendador.
- Páginas pública e do painel da agenda, e o menu do painel.
- Espaços de anúncio, `.env.example` e `docs/producao.md`.
- Quatro testes antigos, que precisaram de ajuste:
  - paginação de 12 em vez de 18;
  - a agenda agora fica sempre no menu;
  - o JSON-LD agora tem a situação do evento;
  - a busca de feriados por categoria foi mantida.

## 8. Comandos

```bash
php artisan migrate
php artisan agenda:fontes                                       # fontes verificadas, inativas
php artisan agenda:importar mtg-calendario-de-rodeios-2026 --dry-run
php artisan agenda:importar mtg-calendario-de-rodeios-2026      # vai para a fila de revisão
php artisan agenda:importar --devidas                           # o que o agendador roda a cada 5 min
```

`AGENDA_AUTO_PUBLISH=false` (padrão). O worker da fila precisa estar no ar para "Ler agora" e para as leituras agendadas.

## 9. Testes e métricas

| Suíte | Resultado |
|---|---|
| PHP | **425 aprovados**: 18 novos da agenda, 3 deles para os achados da auditoria |
| JavaScript | 136 aprovados |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint, build e SSR | Sem erros |
| `composer audit`, `npm audit` (2) | 0 falhas |
| Playwright, agenda (ensaio) | **50 aprovadas, 0 falhas** |
| Playwright, regressão de Sabores, cabeçalho, Sobre e Cultura | 98 aprovadas |
| Playwright, jogos | 21 aprovados; o único erro de console é o 404 esperado do terceiro jogador barrado |

**O que o Playwright da agenda conferiu:**
- **Páginas:** agenda, fim de semana, evento, evento cancelado, Cultura Regional e home em **320, 390, 768 e 1440 px**, sem rolagem lateral e sem violações do axe.
- **Uso da agenda:** filtros recolhidos, filtro por município e remoção do filtro, selos, WhatsApp, arquivo .ics, Event JSON-LD sem preço, evento cancelado sem "adicionar ao calendário", sitemap e home com até 3 eventos.
- **Painel:** o editor publica pela fila, as filas de duplicidades e alterações funcionam, o editor recebe **403** nas fontes, e o administrador vê fontes e histórico.

**Corrigido na homologação:** o contraste do cartão de evento cancelado (a transparência baixava o contraste), o título "Próximos Eventos" escrito como "Próximos eventos" e a paginação, que aparecia com uma página só.

**Lighthouse** (ensaio com gzip, mediana de 3):

| Página | Celular | Computador | Acessibilidade | CLS |
|---|---|---|---|---|
| `/agenda-regional` | 95 (LCP 2,6 s) | 100 | 100 | 0 |
| Página do evento | 99 (LCP 2,0 s) | 100 | 100 | 0 |
| Home | 96 | 100 | 100 | 0 |

**Evidências** em `docs/imagens/desg-22/`: agenda, evento e evento cancelado em 390 e 1440 px; painel com revisão, alterações, fontes e importações. Os eventos "de teste" das capturas existem só no ensaio.

## 10. Pendências e decisões

**Precisa de você:**
1. **Ativar as fontes do MTG?** Estão cadastradas e testadas, mas inativas. Recomendo **pedir ao MTG uma confirmação formal** de que o reuso dos dados factuais com link é aceito.
2. **Revisar os 5 eventos reais** que estão na fila do banco local.
3. **Publicação automática:** continua desligada (`AGENDA_AUTO_PUBLISH=false`). Ligar só para fontes oficiais, depois de algumas semanas de revisão manual.
4. **Pedir exportação ou API** à Secretaria de Turismo do RS, a fonte com melhor cobertura que só existe em HTML, e às prefeituras de Porto Alegre e Caxias do Sul.

**Limitações:**
- **Planilhas do MTG:** precisam ser recadastradas a cada temporada, porque os IDs mudam.
- **Regiões:** a agenda filtra por município e estado; ainda não há filtro por Região Tradicionalista nem por região turística.
- **Recorrência no iCalendar:** eventos repetidos (`RRULE`) entram só pela primeira data.
- **Imagens:** os eventos importados entram sem foto, porque não há comprovação de direitos.

## 11. Estado do Git

- **Commit local `c946b4f` (DESG-22)**, mais o deste relatório, sem push.
- Fora dos commits: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.
- **Banco local:** acervo e rascunhos como antes, 2 fontes do MTG inativas, 5 eventos reais em revisão e o histórico das importações.

Aguardo aprovação antes de iniciar a DESG-23.

## Histórico preservado

# DESG-21.1 — Simplificação da home e ajustes de navegação

Data: 16/12/2026. Origem: novo `correio.md`, com a **DESG-21.1** e a **DESG-22**. O correio manda executar a DESG-21.1 antes e **aguardar aprovação antes da DESG-22**. Por isso, **só a DESG-21.1 foi feita**; a agenda inteligente e o motor de importação de eventos não foram iniciados. Trabalho só local: sem push, deploy ou VPS. A publicidade continua desligada.

**Situação:** implementada, homologada e no commit local `f03481e`.

**Precisa de você:** aprovar esta etapa para eu começar a DESG-22 (seção 6).

## 1. Sabores da Terra no menu

- **Sempre visível** no menu do computador e do celular, mesmo sem receita publicada.
- `/sabores-da-terra` responde **200 vazio**, com a mensagem "As primeiras receitas estão no fogo" e links para contribuir e para a Cultura Regional.
- Nenhum rascunho foi publicado. As **nove categorias** foram mantidas, e os 53 conteúdos novos continuam em rascunho.

## 2. Nova home

| Seção | Antes | Agora |
|---|---|---|
| Truco Gaúcho | Primeiro destaque | **Igual, primeiro destaque** |
| Mosaico das áreas | Cartões com desenho | Igual no computador. No celular, os cartões pequenos ficam sem o desenho, que repetia a mesma altura |
| Jogos | 4 jogos | 4 jogos (seleção) |
| Ferramentas | 3 gerais + as da Central Campeira | **No máximo 4** |
| Cultura e "Da nossa gente" | Faixa da cultura + boxes + lista paginada de 7 histórias por página, com busca própria | **Uma seção só:** faixa, boxes das categorias culturais (seções da Cultura Regional, com ícones Lucide), **4 histórias** (escolhidas pela redação primeiro) e o botão **"Explorar todas as histórias"**, para a Cultura Regional. **Sem paginação** |
| Receitas | Até 3 | Até 3, quando publicadas |
| Eventos | Até 3 | Até 3, com "**Ver agenda completa**" |
| Galeria de fotos (8 imagens) | Na home | **Saiu**. As fotos continuam nas páginas das histórias |
| Assuntos, coleções e ditado | Na home | **Saíram**. Continuam em `/ditados`, nas coleções e na Cultura Regional |
| Links "Minha Região / Calendário / Produção" | Repetiam o mosaico | **Saíram**. Continuam em "Nossa Terra" |
| Carrossel automático | Não havia | Não há. As receitas deslizam para o lado no celular só com o dedo |

**O que foi preservado:**
- **Busca:** `/?q=` e `/?categoria=` continuam abrindo os resultados, com paginação, e a busca pela lupa não mudou.
- **Endereços antigos:** `/?page=2` não dá erro; mostra a home normal.
- **SSR, SEO e canonical** sem mudança.

**No painel:** em Configurações do portal, os botões "ditado, coleções e assuntos na página inicial" não tinham mais efeito. Foram trocados por uma nota que explica onde esses itens estão agora. Os valores salvos não foram apagados.

## 3. Engenharia

- **Limites no servidor:** 4 histórias, 3 receitas e 3 eventos já vêm limitados do banco. O React não recebe listas para cortar.
- **Menos consultas:** sem pesquisa, a home não faz mais as consultas de galeria, assuntos, coleções e ditado.
- **Número de consultas** igual com 2 ou com 42 publicações (teste automático).
- **Componentes reaproveitados:** `BentoGrid`, `GameCard`, `ToolCard`, `RecipeCard`, `SectionHeading` e o seletor de seções da Cultura Regional.

## 4. Medições (ensaio parecido com produção, mesmo banco, antes e depois)

**Altura total da home**, com o acervo completo (130 textos, 53 rascunhos publicados só no ensaio, 3 eventos e 8 fotos):

| Largura | Antes | Depois | Redução |
|---|---|---|---|
| 320 px | 9.729 | 5.329 | **−45%** |
| 390 px | 9.106 | 4.941 | **−46%** |
| 768 px | 9.273 | 4.554 | **−51%** |
| 1440 px | 6.688 | 3.489 | **−48%** |

Com o banco local real (sem receitas nem eventos publicados), a 390 px a home caiu de 7.213 para 4.066 px (−44%). Com o acervo vazio, a home tem 3.188 px e mostra o convite para contribuir.

**A meta de 40% foi atingida em todas as larguras, sem alturas artificiais.**

**Lighthouse da home** (mediana de 3):

| | Antes | Depois |
|---|---|---|
| Desempenho no celular | 95 | **96** |
| Processamento no carregamento (TBT) | 96 ms | **58 ms** |
| Maior elemento (LCP) | 2,41 s | 2,41 s |
| CLS | 0 | 0 |
| Peso | 302 KB | 292 KB |
| Computador | 100 | 100 |
| Acessibilidade, boas práticas, SEO | 100 | 100 |

**Evidências** em `docs/imagens/desg-21-1/`: `home-antes-*` e `home-depois-*` em 320, 390, 768 e 1440 px, e `home-depois-vazio-*`.

## 5. Testes

| Suíte | Resultado |
|---|---|
| PHP | **407 aprovados**: 4 testes novos, e 9 testes antigos ajustados porque testavam o que saiu de propósito (galeria, ditado, coleções e paginação na home; Sabores fora do menu quando vazio) |
| JavaScript | 136 aprovados |
| TypeScript, PHPStan, Pint, build e SSR | Sem erros |
| `composer audit`, `npm audit` | 0 falhas |
| Playwright, home (ensaio) | Ver abaixo |

**O que o Playwright conferiu na home:**
- **Acervo vazio:** 320, 390, 768 e 1440 px com resposta 200, sem rolagem lateral, sem violação do axe e sem erro no console. Os boxes culturais não aparecem, como devem.
- **Acervo completo:** as mesmas 4 larguras, com o Truco em primeiro, sem paginação, 4 histórias, 3 receitas e 3 eventos, e 7 boxes. Os **36 links** da home respondem. "Explorar todas as histórias" leva a `/cultura-regional`, e Sabores da Terra está no menu.

**Os 4 testes novos** conferem:
- no máximo 4 histórias, com a escolhida pela redação primeiro;
- `?page=` ignorado fora da busca, e a busca da home continua paginada;
- o mesmo número de consultas com acervo pequeno ou grande;
- Sabores da Terra respondendo vazio, sem publicar rascunho.

**Jogos e ferramentas** não foram alterados nesta etapa; as páginas responderam 200 e os testes PHP deles passaram.

## 6. Pendências e decisões

1. **Aprovar a DESG-21.1** para eu iniciar a **DESG-22** (agenda inteligente e motor de importação de eventos), que já está descrita neste correio.
2. **Coleções:** com a saída da home, elas só são achadas pelas páginas das histórias e pelo sitemap. Se quiser, podem ganhar um lugar na Cultura Regional.
3. Os 53 conteúdos novos (21 culturais, 27 receitas e 5 artigos) continuam aguardando revisão humana.

## 7. Estado do Git

- Commit local `f03481e` (DESG-21.1), mais o deste relatório, sem push.
- Fora dos commits: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.

## Histórico preservado

# DESG-21 (correio revisado) — Sabores da Terra

Data: 16/12/2026. Origem: o `correio.md` mudou às 15:07, **depois** da entrega da DESG-21 (relatório logo abaixo). A versão nova é mais curta, mas tem o mesmo título. Comparei item por item com o que já estava pronto e fiz só o que faltava. Trabalho só local: sem push, deploy ou VPS. Canastra e a agenda de eventos não foram iniciadas, e a publicidade continua desligada.

**Situação:** homologada e no commit local `9388592`.

## 1. O que já estava atendido

| Pedido do correio revisado | Onde está |
|---|---|
| Consolidar DESG-19 e DESG-20 | Commits `9d1d89b`, `ac0f394`, `ac13759` e `b2c6da0` |
| Importar o acervo no banco local | Feito e auditado (seção 1 do relatório anterior) |
| 21 textos como rascunho | Continuam rascunho |
| Estrutura das receitas | Ingredientes e quantidades, preparo, tempos, rendimento, dificuldade, dicas, contexto e fontes; dados estruturados Recipe |
| Mosaico, cartões com tempo e dificuldade, busca e filtro por categoria | `/sabores-da-terra` |
| Marcar ingredientes e imprimir | Página da receita |
| Cabeçalho com a nova seção | Só ícones, em uma linha de 320 a 1920 px |

## 2. O que foi feito agora

| Pedido | Implementação |
|---|---|
| **Costumes à mesa** | Nova categoria dentro de Sabores da Terra, para histórias, tradições de família e encontros. A área passou a listar **receitas e artigos**. O artigo mantém a página dele (`/publicacao/...`), com o caminho Portal › Sabores da Terra › Costumes à mesa. Os filtros de dificuldade e tempo mostram só receitas |
| **Compartilhamento por WhatsApp** | Botão na receita, que abre o WhatsApp com o título e o endereço. Nada é enviado antes do clique |
| **Modo de leitura para a cozinha** | Botão "Modo cozinha": ingredientes e passos maiores (de 16 para 20 px) e caixas de marcar maiores. Onde o celular permite, a tela fica acesa enquanto a receita está aberta. Onde não permite, a página avisa |
| **Espaços publicitários harmonizados** | Dois espaços novos, **desligados**: entre a 6ª e a 7ª receita das listas longas, e no fim da receita, depois do preparo e das dicas, nunca entre ingredientes e passos. A impressão não mostra anúncio |
| **Onde não há anúncio** | Receita com álcool e receita vinda da comunidade não recebem anúncio, como já acontece com as contribuições |
| **Receitas e artigos originais** | Além das 27 receitas, **5 artigos** de Costumes à mesa, todos como rascunho (seção 3) |

**Categorias:** o correio revisado agrupa as receitas em 5 categorias (Churrasco, Comida campeira, Pães e doces, Bebidas tradicionais e Costumes à mesa). O correio anterior pedia 8, mais detalhadas. **Mantive as 8 e acrescentei Costumes à mesa**, para não desfazer o que já estava pronto:

| Grupo do correio revisado | Categorias atuais |
|---|---|
| Churrasco | Churrasco e carnes |
| Comida campeira | Cozinha campeira; Comida de panela |
| Pães e doces | Pães, cucas e massas; Doces e sobremesas |
| Bebidas tradicionais | Bebidas tradicionais; Chimarrão e café |
| Costumes à mesa | **Costumes à mesa (nova)** |
| (sem grupo) | Conservas e acompanhamentos |

Para ficar com 5, basta juntar as categorias pela tela **Assuntos**, sem mudar o código.

## 3. Artigos novos (rascunho)

Em `database/data/editorial/costumes-a-mesa.json`, com 590 a 660 palavras cada:

1. O almoço de domingo em família (destaque)
2. O churrasco como encontro
3. A mesa do galpão e a comida de lida
4. O café colonial e a mesa farta
5. Receitas de família: o caderno da avó

- Redigidos com apoio de IA, como tradição oral. Não citam pessoas, datas, estatísticas nem fontes; não há afirmação histórica a fundamentar.
- **Sem cópia:** a maior sequência igual a outro texto do acervo tem 5 palavras.
- **Para conferir na revisão:**
  - "comida de lida" no título do galpão, em vez de "comida de tropa", para não sugerir história dos tropeiros;
  - a menção geral a povos indígenas, negros e imigrantes no trabalho do campo;
  - a menção ao café colonial em RS, SC e PR.

No banco local, entraram 5 rascunhos. Reimportar não duplicou nada: 183 publicações, 53 delas rascunhos novos (21 + 27 + 5).

## 4. Testes

| Suíte | Resultado |
|---|---|
| PHP | **404 aprovados** (+2 novos: artigos na área e espaços de anúncio sem álcool) |
| JavaScript | 136 aprovados (inclui a comparação dos espaços de anúncio entre o PHP e a tela) |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint, build e SSR | Sem erros |
| `composer audit`, `npm audit` (2) | 0 falhas |
| Playwright, Sabores (ensaio parecido com produção) | **98 aprovadas, 0 falhas** |
| Playwright, jogos | 21 aprovados; o único erro de console é o 404 esperado do terceiro jogador barrado |

**As 98 verificações de Sabores** cobriram:
- **Páginas:** 320, 390, 768 e 1440 px nas páginas de Sabores, receita, Sobre, Cultura Regional, contribuição, jogos e ferramentas, sem rolagem lateral e sem violações do axe.
- **Cabeçalho:** nas 9 larguras.
- **Receita:** WhatsApp, modo cozinha, checklist, rendimento, impressão, compartilhamento, Recipe e BreadcrumbList.
- **Costumes à mesa** e o painel.

**Lighthouse no celular** (mediana de 3):

| Página | Celular | Computador | Acessibilidade | CLS |
|---|---|---|---|---|
| `/sabores-da-terra` | 93 | 100 | 100 | 0 |
| Receita | 97 | 100 | 100 | 0 |
| Costumes à mesa | 96 | 100 | 100 | 0 |

**Novas evidências:** `docs/imagens/desg-21/modo-cozinha-375.webp` e `costumes-a-mesa-375.webp`.

## 5. Limitações e pendências

1. **Revisar e publicar** as 27 receitas, os 5 artigos e os 21 textos culturais. Todos estão como rascunho, como os correios pedem.
2. **Categorias:** confirmar se mantém as 9 ou se prefere juntar em 5.
3. **Tela acesa:** depende do navegador. No ensaio, o Chromium sem tela não permitiu, e a página avisou corretamente.
4. **Anúncios:** os espaços novos só aparecem quando a publicidade for ligada e aprovada.

## 6. Estado do Git

- Commits locais desta rodada: `9388592` e o deste relatório, sem push.
- Fora dos commits: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.

Aguardo aprovação antes de iniciar a agenda de eventos.

## Histórico preservado

# DESG-21 — Sabores da Terra, sistema de receitas e refinamento visual

Data: 16/12/2026. Origem: novo `correio.md` (DESG-21), diferente do anterior (DESG-20). Trabalho só local: sem push, deploy, VPS ou infraestrutura compartilhada. DESG-22 a DESG-24 não foram iniciadas. A publicidade continua desligada.

**Situação:** implementada, homologada e no commit local `bf96db7`, como o correio pede. Os commits anteriores foram preservados.

**Precisa de você:** seção 12.

## 1. Importação do acervo (banco local)

| Passo | Resultado |
|---|---|
| Estado inicial | 1 conta, 0 publicações, 0 assuntos, 5.598 municípios do IBGE |
| Simulação | 151 textos (130 do acervo e os 21 novos da DESG-20) e 18 guias de produção, sem nenhum ignorado |
| Importação | Feita **sem baixar imagens** do Wikimedia, que limita os downloads e veria o nome do portal |
| Auditoria de direitos | Primeiro simulada (149 mantidos, 2 retirados), depois aplicada, com cópia de segurança |
| Resultado | 103 textos publicados, 21 rascunhos da DESG-20 preservados, as 2 galerias bloqueadas respondem 410, nenhuma imagem restaurada |
| Cache | Contagens da Cultura Regional e da agenda invalidadas |
| Receitas | 27 receitas importadas como rascunho. Reimportar não duplicou nada (27 ignoradas) |

O portal local agora mostra conteúdo real. As seções "Assombrações e mistérios" e "Contos fantásticos" aparecem como "Em preparação" porque os textos delas ainda são rascunhos.

## 2. Cabeçalho

| Pedido | Como ficou |
|---|---|
| Busca | O campo aberto saiu. Fica só a **lupa**, que abre a mesma busca em diálogo, com foco no campo. Esc fecha e devolve o foco; Ctrl K também abre. A busca continua sendo baixada só quando vai ser usada |
| Região | O texto "Escolher região" saiu. Fica só o **pin**, com a região escolhida na dica e no nome acessível, e um ponto quando há região salva. O seletor não mudou |
| Perfil | A **porteira** foi mantida, com o mesmo destino (acesso da redação). No celular continua no menu |
| Deixe sua história | Saiu do cabeçalho. Ficou no rodapé ("Deixe sua história"), no topo da Cultura Regional e no fim da página Sobre. A rota `/contribua` não mudou |
| Ícones | Dica visual em CSS, sem JavaScript novo, nome acessível, foco visível e área de 44 × 44 px |
| Uma linha | Conferido em 320, 360, 375, 390, 768, 1024, 1280, 1440 e 1920 px: 61 a 65 px de altura, sem rolagem lateral |
| Menu | Ordem: Início, Cultura Regional, **Sabores da Terra**, Agenda Regional, Jogos, Ferramentas, Nossa Terra e Sobre. Sabores da Terra só aparece quando há receita publicada |

## 3. Arquitetura das receitas

Avaliei a estrutura existente e reaproveitei tudo o que ela já tinha. **Uma receita é uma publicação do tipo "receita".** O texto, a imagem, a autoria, as fontes, os direitos autorais, o SEO, o destaque, a publicação, o agendamento e as revisões são os da publicação. Não há um segundo sistema editorial.

Só o que é próprio da receita ficou em tabelas novas, ligadas à publicação:

| Tabela | Conteúdo |
|---|---|
| `recipes` | Tempos de preparo, cozimento e total; rendimento e unidade; dificuldade; contém álcool; dicas; variações |
| `recipe_ingredients` | Posição, grupo (ex.: "Massa"), quantidade, unidade, nome, observação e se ajusta ao rendimento |
| `recipe_steps` | Posição e texto de cada passo |

- **Categorias:** são **assuntos** colocados dentro de "Sabores da Terra", na tela Assuntos do painel. As 8 iniciais vêm do acervo; criar outra é só criar um assunto lá, sem mexer no código. A área e as seções da Cultura Regional não podem ser excluídas.
- **Código:**
  - `App\Actions\Recipes\SaveRecipe` grava tudo numa transação e mantém a ordem.
  - `App\Support\Recipes\RecipeRules` tem as regras, as mesmas para o painel e para o importador.
  - `App\Support\Recipes\Flavors` define a área e guarda em cache as contagens por categoria.
  - Os modelos são `Recipe`, `RecipeIngredient` e `RecipeStep`, com relacionamentos Eloquent.
- **Tempo total:** é o que o editor informou. Vazio, vale preparo mais cozimento. **Nunca é inventado.**
- **Revisões:** guardam também ingredientes e passos. Restaurar uma versão restaura a receita inteira.
- **Endereços:** a receita fica em `/sabores-da-terra/{receita}` e a categoria em `/sabores-da-terra/categoria/{categoria}`. O endereço `/publicacao/{receita}` redireciona com 301.
- **Consultas:** listas e home carregam categoria, imagem e dados da receita em consultas agrupadas, sem N+1. A página da receita faz 1 consulta para ingredientes e 1 para passos.
- **Validação:** o correio pede Form Requests. O controlador de publicações já validava dentro dele mesmo, então as regras da receita ficaram numa classe própria, usada pelo painel e pelo importador, em vez de um Form Request que só o painel usaria. Para a troca de e-mail usei os Form Requests que já existiam.

## 4. Experiência pública

- **`/sabores-da-terra`:**
  - cabeçalho com "receitas, tradições e lembranças que passam de geração em geração";
  - mosaico das categorias, receitas em destaque e busca;
  - filtros por categoria, dificuldade e tempo (até 30 min, até 1 h, mais de 1 h);
  - cartões com tempo, rendimento e dificuldade, paginação e estados vazios.
- **Página da receita:**
  - imagem (quando houver), descrição, tempos, rendimento e dificuldade;
  - checklist de ingredientes, que fica salvo no aparelho e tem "Desmarcar tudo";
  - modo de preparo numerado, dicas, variações e a história do prato ("À mesa, no Sul");
  - imprimir, compartilhar (pelo celular ou copiando o endereço) e receitas relacionadas;
  - para bebidas alcoólicas, aviso de proibição para menores de 18 anos e de consumo moderado.
- **Ajuste de rendimento:** os botões + e − recalculam as quantidades (ex.: 600 g → 800 g de charque) e escrevem frações como "1 ½ xícara". O que é "a gosto", "quanto baste" ou está marcado como fixo não muda, e uma nota avisa que tempos e formas não acompanham.
- **Impressão:** sem cabeçalho, menu, rodapé, aviso de cookies, publicidade ou botões. Exemplo em `docs/imagens/desg-21/receita-impressa.pdf`.

## 5. Receitas preparadas

**27 receitas originais**, em `database/data/editorial/sabores-da-terra.json`, todas **como rascunho**:

| Categoria | Receitas |
|---|---|
| Churrasco e carnes | Churrasco gaúcho tradicional, costela na brasa, espetinho campeiro, galeto assado, matambre recheado |
| Cozinha campeira | Arroz carreteiro, arroz de china pobre, feijão campeiro, entrevero, feijão mexido |
| Comida de panela | Vaca atolada, quirera com costelinha, polenta frita |
| Pães, cucas e massas | Cuca de farofa, pão caseiro, pão de milho |
| Conservas e acompanhamentos | Maionese de batata, bolinho de arroz, molho campeiro |
| Doces e sobremesas | Ambrosia, sagu de vinho com creme, doce de abóbora cremoso |
| Chimarrão e café | Chimarrão tradicional, café de chaleira |
| Bebidas tradicionais | Quentão e vinho quente, marcados com álcool e nenhum dos dois destacado, e suco de butiá |

- Foram redigidas por um trabalhador, com apoio de IA, e isso está registrado em cada uma. **Precisam de revisão humana, inclusive das quantidades e dos tempos, antes de publicar.**
- **Sem cópia:** nenhuma frase, passo ou dica repete 7 palavras seguidas de outro texto do acervo.
- **Sem invenção:** nenhuma fonte, nota ou estrela, nem origem histórica.
- "Arroz de china pobre" mantém o nome tradicional, com uma frase respeitosa sobre a palavra.
- **Para a revisão:**
  - **Tempos de molho:** o tempo total inclui o molho do charque (carreteiro, 13 h), do feijão (feijão campeiro, 10 h) e a marinada do galeto (5 h 20). Uma dica explica isso em cada um.
  - **Sagu de vinho** está marcado como "contém álcool", porque o cozimento não tira todo o álcool. Uma variação usa suco de uva.
  - **Nome "quentão":** o texto diz que, em muitas casas do Sul, o nome também é usado para o vinho quente. Confira se concorda.
  - **Quantidades que mais variam:** a costela (4 a 5 h de fogo) e a farinha dos pães, marcada como "aproximadamente".
  - **Suco de butiá:** o método é o menos padronizado das 27 receitas.

## 6. Imagens responsivas

- **Serviço:** `App\Support\ImageVariants` gera cópias WebP de **480, 768 e 1280 px**, sem ampliar imagens menores. Uma foto de 600 px ganha só a de 480.
- **Uso:** atende Sabores, Cultura Regional e artigos (`srcset`). Não há serviço de mídia duplicado.
- **Original:** não é alterado.
- **Cópias só de imagem pública:** quando uma imagem deixa de ser pública (direitos retirados, sem uso publicado ou excluída), as cópias são apagadas na hora. Elas voltam se a imagem voltar a ser pública. Isso fica nos eventos do modelo, então vale para o painel, o importador e a auditoria.
- **Imagens antigas:** o comando `php artisan media:variantes` gera as cópias e também limpa cópias que tenham sobrado.
- **No ensaio:** a cópia de 480 px tem 22 KB, contra 289 KB do original.
- **Carregamento:** dimensões reservadas e carregamento tardio abaixo da dobra.
- **Receitas sem foto:** as 27 ainda não têm. Mostram a marca da categoria; nenhuma imagem foi tirada da internet.

## 7. Página Sobre

- **Identidade:** em destaque, "A distância muda o endereço, mas não muda as raízes."
- **Áreas do portal:** Cultura e memória, Sabores da Terra, Agenda regional, Jogos, Ferramentas gratuitas e Feito por quem lê. **O que ainda não tem conteúdo publicado aparece como "Em breve"**, sem link.
- **Fecho:** o slogan e "Seja bem-vindo. A porteira está sempre aberta!".
- **Texto do painel preservado:** título, resumo e texto continuam vindo de Páginas institucionais. Mudou só o texto padrão, usado quando não há página salva, como hoje no banco local. Um teste garante que o texto salvo prevalece.
- **Imagem:** só a oficial do portal, a única com procedência comprovada.

## 8. Home

- **Mosaico principal:** Sabores da Terra entrou com um desenho próprio (cuia, chaleira e cuca). No celular divide a linha com a Agenda.
- **Seleção de receitas:** três receitas logo depois da Cultura Regional. No celular deslizam para o lado.
- **Preservados:** o Truco continua em primeiro, e a Cultura Regional, os jogos e as ferramentas continuam. Nenhum espaço de anúncio novo.
- **Altura:** no celular passou de cerca de 8.640 px para cerca de 9.100 px (+5%); no computador, de 6.038 para 6.688 px.
- **Histórias:** as receitas não entram em "Histórias para levar contigo", só nas buscas.

## 9. Segurança

- **Troca de e-mail** pede a **senha atual**, na equipe (`/settings/profile`) e no clube (`/clube/conta`). Trocar só o nome continua igual. O campo aparece quando o e-mail é alterado, e o perfil da equipe ganhou limite de 10 pedidos por minuto. Login, verificação de e-mail, 2FA e permissões não mudaram.
- **Registros do Inertia DevTools:** confirmei que a configuração aponta para `storage/inertia-devtools` e que o DevTools está desligado; a última gravação foi antes da correção da DESG-19. Apaguei os **4.697 registros (61 MB)**. Não havia nada além deles, e nada ali estava no Git.

## 10. Arquivos e migrações

**Migração:** `2026_12_16_300000_create_recipes` (tabelas `recipes`, `recipe_ingredients` e `recipe_steps`, e coluna `media.variants`), aplicada no banco local em 564 ms.

**Novos:**
- Backend: `FlavorsController`, `Recipe`, `RecipeIngredient`, `RecipeStep`, `SaveRecipe`, `Flavors`, `RecipeRules`, `ImageVariants` e o comando `media:variantes`.
- Páginas e componentes: `flavors.tsx`, `recipe.tsx`, `about.tsx`, `recipe-card.tsx`, `recipe-fields.tsx` (painel) e `header-icon.tsx`.
- Bibliotecas: `flavors.ts`, `recipe-quantity.ts` e `responsive-image.ts`.
- Dados, testes e evidências: `sabores-da-terra.json`, `tests/Feature/FlavorsTest.php` e `docs/imagens/desg-21/`.

**Alterados:**
- Controladores do portal, sitemap, busca, páginas institucionais e painel (publicações, revisões e assuntos), mais o importador.
- Modelos `Publication` e `Media`.
- Busca, região, layout, home, artigo e cartões da Cultura Regional.
- Formulários de perfil e conta.
- `taxonomy.json`, `app.css` (impressão), rotas, `docs/producao.md` e `docs/politica-editorial.md`.
- Quatro testes antigos, que precisaram de ajuste:
  - três trocavam o e-mail sem a senha e agora enviam a senha atual;
  - um esperava a página Sobre antiga.

## 11. Testes e desempenho

| Suíte | Resultado |
|---|---|
| PHP | **402 aprovados** (eram 393), com 9 novos |
| JavaScript | 136 aprovados |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint | Sem erros |
| Build e SSR | Sem erros |
| `composer audit`, `npm audit` (2) | 0 falhas |
| Playwright, DESG-21 (ensaio) | **73 verificações** |
| Playwright, Cultura Regional | 60 aprovadas |
| Playwright, jogos | 21 aprovados |

**As 73 verificações da DESG-21** cobriram:
- o cabeçalho nas 9 larguras;
- a lupa, o pin e a porteira;
- "Deixe sua história" e a página Sobre;
- receitas: filtros, checklist, rendimento, impressão, compartilhamento, JSON-LD Recipe sem notas nem nutrição, e o redirecionamento 301;
- o axe sem violações em 10 páginas a 390 e 1280 px;
- o painel: campos da receita, reordenar ingredientes e assunto "Sabores da Terra".

**Falhas que eram do roteiro, não do portal:**
- A impressão foi lida pelo botão, e não pelo bloco que o esconde.
- O assunto estava na página 2 da lista.
- A lista do painel mostra o tipo em minúsculas.

**Achado real, corrigido:** na home do celular, os textos para leitor de tela dentro dos cartões de receita escapavam da lista que desliza e criavam 322 px de rolagem lateral. Os cartões agora são `relative`.

**Lighthouse** (ensaio parecido com produção, com gzip, mediana de 3; "antes" é a DESG-20 no mesmo banco):

| Página | Celular | Computador | Acessibilidade | CLS | LCP no celular |
|---|---|---|---|---|---|
| Home | 97 → **95** | 100 | 100 | 0 | 2,3 → 2,4 s |
| Sabores da Terra | **93** | 100 | 100 | 0 | 2,9 s |
| Receita | **97** | 100 | 100 | 0 | 2,3 s |
| Sobre | 97 → **96** | 100 | 100 | 0 | 2,6 s |
| Cultura Regional | 94 → **95** | 100 | 100 | 0 | 2,7 s |

- **Metas cumpridas:** celular acima de 90, computador acima de 95, acessibilidade 100 e CLS 0.
- **LCP:** fica acima de 2,5 s em três páginas do celular. Nelas, o maior elemento é a foto oficial do topo, a mesma das páginas anteriores.
- **Home:** perdeu 2 pontos com a seleção de receitas (cerca de 50 ms a mais de processamento e 16 KB).

**Evidências** em `docs/imagens/desg-21/`: cabeçalho em 320, 390, 1280 e 1920 px; home; Sabores; receita no celular e no computador; receita impressa (PDF); Sobre; seletor regional; e o painel da receita.

## 12. Pendências e decisões

**Precisa de você:**
1. **Revisar e publicar as 27 receitas** pelo painel. Os pontos de revisão estão na seção 5. Sabores da Terra só entra no menu depois da primeira receita publicada.
2. **Revisar e publicar os 21 textos da DESG-20**, que continuam como rascunho.
3. **Fotos de pratos:** as receitas estão sem foto. Fotos próprias da equipe ou de colaboradores, com autorização, deixariam a área bem mais convidativa.

**Limites:**
- Receitas não entram em coleções nem séries.
- O ajuste de rendimento não muda tempos, tamanho de forma nem fermento marcado como fixo.
- O texto da Sobre que estiver salvo em produção continua igual; só o enquadramento muda.
- Não houve teste em aparelho físico nem com leitor de tela real.

## 13. Estado do Git

- Commit local `bf96db7` (DESG-21), mais o deste relatório, sem push.
- Fora dos commits: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.
- Banco local: acervo importado e auditado, 27 receitas e 21 textos culturais como rascunho.

Aguardo aprovação antes da DESG-22 (motor de importação automática de eventos).

## Histórico preservado

# DESG-20 — Recuperação cultural, causos, lendas e mistérios

Data: 16/12/2026. Origem: novo `correio.md` (DESG-20), diferente do anterior (DESG-19). Trabalho só local: sem push, deploy ou VPS. DESG-21 a DESG-24 não foram iniciadas.

**Situação:** implementada, homologada e no commit local `ac13759`, como o correio pede. Antes de começar, a DESG-19, que estava sem commit, foi gravada em commits próprios (`9d1d89b` e `ac0f394`), para as etapas não se misturarem. Se você não aprovar a DESG-19, esses dois commits podem ser desfeitos.

**Precisa de você:** seção 10.

## 1. O que aconteceu com a Cultura Regional

**Nada foi apagado.** O menu ficou escondido porque a área estava vazia.

| Pergunta | Resposta |
|---|---|
| Menu ocultado ou removido? | **Ocultado.** Desde a DESG-18 (`1d06e83`), o menu "Cultura Gaúcha" e os cadernos só aparecem quando há texto publicado. Com o banco vazio, somem |
| Por que vazio? | **O banco local nunca recebeu o acervo.** Os 130 textos pesquisados existem só nos arquivos `database/data/editorial/*.json` e entram com `desgarrados:editorial-import`, que nunca rodou aqui. Hoje há 0 publicações, 0 assuntos e 0 mídias |
| Rotas e páginas? | Todas existem: `/cadernos/*`, `/publicacao/*`, `/colecoes/*`, `/ditados`. Caderno vazio responde 404 de propósito (DESG-18) |
| Conteúdo excluído ou desativado? | Nenhum excluído. Só saiu do ar o que a revisão de direitos retirou na DESG-18: duas galerias (respondem 410) e quatro imagens de topo. **Nada disso foi restaurado** |
| Estruturas reaproveitáveis | Publicações, assuntos, coleções, séries, direitos autorais, importador idempotente, revisões, busca, breadcrumbs, SEO e o cabeçalho "Cultura, memória e pertencimento" da home |

No histórico do Git, os commits que mexeram na área foram os da DESG-17 (novo visual) e da DESG-18 (`1d06e83`, regra de área vazia e revisão de direitos). Nenhum deles remove rotas ou dados da área.

## 2. O que foi recuperado e implementado

Tudo sobre a estrutura existente. **Nenhuma tabela, painel ou serviço paralelo.**

| Item | Como ficou |
|---|---|
| Sete seções | Memórias e pertencimento, Histórias e tradições, Costumes gaúchos, Causos de galpão, Lendas e folclore, Assombrações e mistérios, Contos fantásticos. São **assuntos do painel**; os assuntos atuais foram colocados dentro delas (ex.: "Lendas e assombrações" em Lendas e folclore, "Humor campeiro" em Causos de galpão) |
| Subcategorias | Assunto pode ficar dentro de outro (dois níveis), escolhido em **Painel → Assuntos**. As sete seções não podem ser excluídas |
| Classificação editorial | Campo novo no formulário: Registro histórico, Tradição oral, Lenda e folclore, Relato popular ou Ficção. O artigo mostra ao leitor o que o texto é. Sobrenatural nunca aparece como fato |
| Página `/cultura-regional` | Cabeçalho com "Cultura, memória e pertencimento", mosaico das sete seções, destaques da redação, cartões com imagem (ou a marca da seção), seção, título, resumo, tempo de leitura e tipo de texto, busca, filtros por seção e tipo, paginação, breadcrumbs e estados vazios |
| Página de cada seção | `/cultura-regional/{seção}`, com troca rápida entre seções. Seção sem texto responde 404 |
| Artigo | Breadcrumb Portal › Cultura Regional › Seção, tempo de leitura, quadro "que tipo de texto é este" e leituras relacionadas **da mesma seção** primeiro |
| Tempo de leitura | Calculado ao salvar (200 palavras por minuto) e guardado; as listas não carregam o texto inteiro |
| Ilustração por IA | Marcação na biblioteca de mídia; o portal mostra "Ilustração gerada por inteligência artificial, meramente ilustrativa" |
| Menu | **"Cultura Regional" sempre visível**, no computador e no celular, logo depois de Início, com a visão geral, as seções com texto e os cadernos. Área vazia mostra um convite, não some |
| Navegação futura | Ordem pronta: Início, Cultura Regional, Sabores da Terra, Agenda Regional, Jogos, Ferramentas. **Sabores da Terra não aparece** (chega na DESG-21). A Agenda vira item principal só quando há evento anunciado, a partir de telas largas; continua em "Nossa Terra" |
| Home | O bloco "Cultura regional" ganhou o botão "Explorar a Cultura Regional" e mostra as seções com texto. O Truco continua em primeiro. Os espaços de anúncio não mudaram (continuam desligados) |
| Painel | Formulário da publicação já tinha título, slug, resumo, conteúdo, imagem, autoria, fontes, direitos, rascunho, agendamento, destaque e SEO. Ganhou a classificação editorial |
| Busca do portal | Inclui a Cultura Regional e as seções |

## 3. Conteúdo novo

**21 textos originais**, em `database/data/editorial/cultura-regional.json`, todos como **rascunho**:

| Seção | Textos | Tipo |
|---|---|---|
| Lendas e folclore | Negrinho do Pastoreio, Boitatá, Salamanca do Jarau, mula sem cabeça, lobisomem, Caá-Yari (erva-mate) | Lenda e folclore |
| Assombrações e mistérios | A luz da estrada velha, O casarão da coxilha, A porteira que batia sozinha | Ficção |
| | O que se conta das luzes do banhado | Relato popular |
| Causos de galpão | O tordilho que sabia a volta, A carreira de domingo, O gaiteiro que tocou até o sol raiar, O mate que esfriou na roda | Ficção |
| Contos fantásticos | O relógio parado da estância, A guria que conversava com o minuano | Ficção |
| Costumes gaúchos | Palavras do galpão (glossário), O mate da madrugada | Tradição oral |
| Memórias e pertencimento | A mala de quem parte, O sotaque que a gente leva | Ficção (crônica) |
| Histórias e tradições | Como nasce um causo | Tradição oral |

- Foram redigidos **com apoio de IA**, por um trabalhador, e isso está registrado em cada texto. Por isso entram como rascunho: **precisam da sua leitura antes de publicar**.
- **Sem cópia:** comparei cada texto com os 151 do acervo. A maior sequência igual tem 6 palavras, e é expressão comum ("do Rio Grande do Sul e"). As três recontagens não reaproveitam o texto de Simões Lopes Neto e apontam para a versão clássica do acervo.
- **Sem fontes inventadas:** nenhum texto cita bibliografia. Fatos incertos ficaram de fora.
- Cada texto termina com "Sobre este texto", dizendo o que ele é. O de Caá-Yari diz que é uma versão popular e não substitui as narrativas dos próprios Guarani.
- 4 marcados como destaque: Salamanca, O casarão da coxilha, O gaiteiro, A mala de quem parte.
- **Para conferir na revisão:** os detalhes da Salamanca contra a versão clássica (Blau Nunes, as sete provas), a palavra "cacetinho" (uso de Porto Alegre) em "O sotaque que a gente leva" e o verbete "china" do glossário.

O povoamento é **idempotente**: rodar duas vezes não duplica, e não sobrescreve o que alguém editou no painel. A hierarquia dos assuntos só é dada a quem ainda não tem uma; a escolha do painel prevalece.

## 4. Arquivos

**Novos:** `app/Support/CulturalRegion.php`, `app/Support/PublicNavigation.php`, `app/Http/Controllers/CulturalRegionController.php`, `resources/js/pages/portal/cultural-region.tsx`, `resources/js/components/portal/culture-card.tsx`, `resources/js/hooks/use-navigation.ts`, a migração, `database/data/editorial/cultura-regional.json`, `tests/Feature/CulturalRegionTest.php` e as capturas em `docs/imagens/desg-20/`.

**Alterados:** modelos `Publication`, `Category` e `Media`; controladores do portal, do sitemap e do painel (publicações, assuntos e mídia); importador; middleware do Inertia; rotas; cabeçalho, rodapé, busca, home e artigo; telas do painel; `taxonomy.json`; `docs/politica-editorial.md` (nova seção sobre lendas, classificação e IA); e um teste de jogos (ver seção 6).

## 5. Migração

`2026_12_16_200000_add_cultural_region_fields`, aplicada no banco local em 596 ms:

- `categories.parent_id` (assunto-mãe);
- `publications.narrative` (classificação, com índice) e `publications.reading_minutes` (preenchido para o que já existe);
- `media.ai_generated`.

Só acrescenta colunas. A versão anterior do código funciona com o banco novo (ensaiado).

## 6. Testes

| Suíte | Resultado |
|---|---|
| PHP | **393 aprovados** (eram 383), com 10 novos em `CulturalRegionTest` |
| JavaScript | 136 aprovados |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint | Sem erros |
| Build e SSR | Sem erros |
| `composer audit`, `npm audit` (2) | 0 falhas |
| Playwright, Cultura Regional (ensaio) | **62 verificações, 0 falhas** |
| Playwright, jogos (ensaio) | Contra o computador, mesa privada, pública, reconexão, abandono, duplas, classificação e isolamento das cartas: aprovados. Único erro de console: o 404 esperado do terceiro jogador barrado |

**O ensaio:** o mesmo ambiente parecido com produção da DESG-19 (MySQL 8.4, PHP-FPM, Nginx com gzip, HTTPS, SSR, worker, scheduler e servidor de jogos), construído com o `Dockerfile` de produção. Recebeu o acervo inteiro (151 textos) e a auditoria de direitos aplicada. **Só nele** os 21 rascunhos foram publicados, para simular a aprovação editorial. Já foi desmontado.

**O que o Playwright conferiu:**

- **Larguras:** as cinco páginas (área, seção, filtro, artigo e home) em 320, 375, 768 e 1440 px, sem rolagem lateral e sem violações do axe.
- **Menu:** a ordem certa e a ausência de Sabores da Terra. O submenu abre e fecha com Esc. No celular, o menu leva à seção. O cabeçalho cabe em uma linha em 1280, 1536 e 1920 px.
- **Busca e filtros:** busca pelo texto, seção e tipo de texto pelo formulário, e o aviso quando não há resultado. A busca fica fora dos buscadores.
- **SEO e acessibilidade:** canonical, Open Graph, BreadcrumbList e Article com `timeRequired`. Sem animação quando o sistema pede movimento reduzido.
- **CLS:** 0,0000 na área e na home do celular.
- **Rotas antigas:** `/cadernos/*`, publicações, coleções, jogos, ferramentas e agenda respondem 200. A galeria retirada continua 410. O sitemap traz a área e as sete seções.
- **Painel:** assuntos com as seções marcadas e a escolha do assunto-mãe, formulário com a classificação explicada e mídia com a marcação de IA.
- **Console:** nenhum erro e nenhum pedido ao Google.

**Corrigido durante a homologação:**

- Contraste de textos no mosaico.
- Cabeçalho quebrando em duas linhas quando a Agenda aparece: em telas largas, "Sobre o Desgarrados" virou "Sobre"; o nome completo continua para leitores de tela e no celular.
- Página longa demais no celular: de 9.134 px para 6.492 px. No celular, texto sem foto mostra só a marca da seção.
- Cartão de destaque esticado no computador.

**Teste de jogos ajustado:** `GamesRankingTest` comparava o número de consultas da primeira visita (cache frio) com o da segunda. O menu novo guarda um minuto de cache, então o teste agora aquece o cache antes de medir. A intenção dele continua a mesma: o número de consultas não cresce com o número de jogadores. O cálculo das seções com cache frio usa 3 consultas, com uma única `UNION`.

## 7. Evidências visuais

Em `docs/imagens/desg-20/`: `cultura-regional-375` e `-1440`, `secao-lendas-375` e `-1440`, `artigo-375` e `-1440`, `home-375` e `-1440`, `menu-1280`, `menu-375`, `painel-assuntos` e `painel-classificacao`.

Nas capturas de página inteira, as fotos de teste abaixo da dobra aparecem em branco. Elas carregam só quando a pessoa rola a página (*lazy loading*), e a captura não rola; o arquivo responde 200.

## 8. Desempenho (Lighthouse, mediana de 3, ensaio com gzip)

| Página | Celular antes → depois | Computador | Acessibilidade, boas práticas, SEO | CLS |
|---|---|---|---|---|
| Home | 96 → **97** (LCP 2,4 → 2,3 s) | 100 → 100 | 100 | 0 |
| Artigo | 99 → **99** | 100 → 100 | 100 | 0 |
| Jogos | 98 → **98** | 100 → 100 | 100 | 0 |
| `/cultura-regional` (nova) | **95** (LCP 2,7 s, 373 KB) | 100 | 100 | 0 |
| Seção (nova) | **95** | 100 | 100 | 0 |

"Antes" é o commit anterior (`ac0f394`), no mesmo banco. Nada piorou. As páginas novas ficam em 95 no celular por terem 12 cartões e o cabeçalho com foto.

## 9. SEO

- URLs amigáveis em `/cultura-regional/{seção}`, com canonical, Open Graph e meta description.
- JSON-LD de Article, com seção, gênero e tempo de leitura, e de BreadcrumbList.
- O sitemap traz a área e as seções com texto; área vazia fica fora e com `noindex`. Buscas e filtros também ficam fora dos buscadores.
- Dimensões reservadas e carregamento tardio abaixo da dobra.
- **Nenhuma URL antiga mudou**, então não há redirecionamento 301 a fazer.

## 10. Pendências e riscos

**Precisa de você:**

1. **Ler e aprovar os 21 textos.** Estão como rascunho. Publique pelo painel os que aprovar (a autoria já está registrada como produção própria).
2. **Banco local vazio:** quer que eu importe o acervo (`desgarrados:editorial-import`) no banco local, para ver a Cultura Regional preenchida aqui? Os rascunhos novos continuariam como rascunho.
3. **Aprovar a DESG-19** (commits `9d1d89b` e `ac0f394`).

**Riscos e limites:**

- **Produção:** depois do deploy, rode a migração e `desgarrados:editorial-import --update --dry-run`, depois sem `--dry-run`. Assim os assuntos ganham as seções e os rascunhos entram. Se a equipe já editou assuntos lá, a hierarquia precisa ser conferida em Painel → Assuntos.
- **Imagens WebP responsivas:** o portal ainda não gera versões menores das fotos enviadas, e os 21 textos não têm imagem. Gerar variantes seria funcionalidade nova, então ficou de fora.
- **Cabeçalho:** com Sabores da Terra (DESG-21), o menu largo vai precisar de outro ajuste de espaço.
- **Mosaico:** seções sem texto aparecem como "Em preparação", sem link.
- Não houve teste em aparelho físico nem com leitor de tela real.

## 11. Estado do Git

- **Commits locais desta rodada, sem push:**
  - `9d1d89b`: DESG-19, código;
  - `ac0f394`: DESG-19, relatório;
  - `ac13759`: DESG-20;
  - mais o commit deste relatório.
- **Fora dos commits:** `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.
- **Banco local:** só a migração; nenhum conteúdo.

Aguardo a sua aprovação antes de iniciar a DESG-21 (Sabores da Terra).

## Histórico preservado

# DESG-19 — Auditoria final e preparação para produção

Data: 16/12/2026. Origem: novo `correio.md` (DESG-19), diferente do anterior (DESG-18). Trabalho só local: sem push, deploy, VPS ou mudança na infraestrutura compartilhada. Canastra não foi implementada, a publicidade continua **desativada** e nenhuma regra de jogo mudou.

**Situação:** auditoria concluída, com correções aplicadas e testadas, no commit local `9d1d89b` (feito ao receber a DESG-20, para não misturar as etapas). Sem push.

**Como foi provado:** montei um ambiente isolado parecido com produção: MySQL 8.4, PHP-FPM com `APP_ENV=production`, Nginx com gzip, um proxy HTTPS na frente, SSR, worker, scheduler, Redis e servidor de jogos por `wss`. Ele foi construído duas vezes, com a versão anterior (`775333e`) e com a nova, para ensaiar atualização e retorno. O ambiente já foi desmontado. O banco local principal não recebeu conteúdo fictício.

**Precisa de você:** seção 9.

## 1. Direitos autorais

| Item | Resultado |
|---|---|
| As "dez fontes" não lidas na DESG-18 | São 10 citações de **7 endereços**. Todos foram lidos: 5 em cópia do Wayback Machine (`portal.iphan.gov.br` não resolve no DNS, Unisc 428, CNFCP 403) e 2 direto. **Nenhuma cópia:** a maior sequência igual tem 8 palavras e é nome de instituição ou de obra |
| Erro de fato | A Festa da Uva de 2026 é a **35ª edição** (95 anos), não a "95ª". Corrigido no resumo, no corpo e na descrição para buscadores. Saiu também "produtos da indústria nascente" em 1931, que a fonte não sustenta |
| Atribuições corrigidas | Sopapo e charqueadas: a "publicação do Iphan" é a tese de **Mario de Souza Maia** (UFRGS, 2008). Ponte de Jaguarão: é o dossiê de candidatura a **Patrimônio Cultural do Mercosul** (Iphan, 2015), não um dossiê de tombamento. Partenon (3 textos): o PDF do IHGRGS é de **Múcio Teixeira**, *Memórias dignas de memória* (1911). Fonte da UCS: artigo de Samantha M. Toni e Susana Gastal |
| Paráfrase mais próxima | A frase do sopapo sobre o samba gaúcho foi reescrita por prudência, com a data da tese (saída das baterias nos anos 1970, retomada com o CABOBU em 2000) |
| Conteúdo sem comprovação | Continua fora do ar. No ensaio, as duas galerias retiradas respondem **410** e as imagens de topo retiradas respondem **404** |
| Imagens retiradas por URL | **Achado:** se a produção mantiver o volume antigo de `public/`, as quatro imagens retiradas continuam abrindo (200). Com o volume recriado, dão 404. Isso entrou no guia e na lista de conferência |
| Auditoria do banco de produção | Ensaiada nos dois modos. Simulação: 130 publicações auditadas, 128 mantidas, 2 retiradas, banco sem nenhuma mudança (somas idênticas). `--aplicar`: guarda uma cópia antes e retira. Procedimento em `docs/producao.md`, seção 9 |
| Política editorial e painel | Nenhum caminho do painel publica conteúdo sem situação autoral: ações em lote não publicam e a cópia nasce como rascunho. `docs/auditoria-autoral.md` foi atualizado |

## 2. Experiência do usuário

| Item | Resultado |
|---|---|
| Home com acervo completo (banco isolado) | No celular, caiu de **9.970 px para 8.699 px**. Histórias, imagens e coleções ficaram mais compactas **só no celular**, sem remover nenhum caminho. No computador nada mudou (6.055 px) |
| Truco | Continua sendo a primeira seção ("Bah, vamos de truco?"). Mosaicos, identidade e animações foram mantidos |
| Menu lateral do painel | O aviso de acessibilidade foi corrigido: o menu do celular agora tem título e descrição ("Menu da administração", "Seções do painel."), e o botão de fechar diz "Fechar" |
| Links | 423 endereços internos (links e imagens) sem erro; 198 externos distintos listados |
| Páginas e estados vazios | 30 endereços conferidos, entre eles busca sem resultado e página inexistente (404). Com o catálogo vazio, `/ditados` responde 404 de propósito, desde a DESG-18 |
| Formulários | Enviados vazios, todos avisam (contato 6, contribua 4, login 3, nova senha 2, cadastro 7). Preenchidos, contato e contribuição gravam |
| Painel | 32 telas em 1280 e em 390 px, sem violações do axe. Os filtros de calendário rural, agenda e guias ganharam rótulo acessível |
| **Textos em inglês corrigidos** | O botão público "Email password reset link", "Reset password" e "Confirm password". "Settings" e "Log out" no menu da conta, e "Loading". **Os e-mails de confirmação de conta e de nova senha saíam em inglês:** agora saem em português |
| Contraste | Dois textos cinza e vermelho escurecidos para atingir o mínimo |

## 3. Jogos (ensaio por `https` e `wss`)

| Cenário | Resultado |
|---|---|
| Contra o computador | Partida até o fim, sem usar a rede de jogos |
| Mesa privada | Convite com visitante sem conta; a mesa não aparece no salão; o convite usado não abre para um terceiro (404); partida até o fim |
| Mesa pública | Entrada pelo salão; o adversário vê a ausência; reconexão com as mesmas cartas, sem perder jogada; volta depois de ficar sem internet; partida até o fim |
| Abandono | O abandono declarado dá a vitória a quem ficou; quem cai e não volta perde no prazo |
| Duplas | Quatro pessoas, partida até o fim, igual para os quatro |
| Classificação | Contou só as 3 mesas públicas entre contas, como manda a regra (+16/−16 a partir de 1000). A página e o histórico do jogador abrem |
| Campeonato | Inscrição, sorteio, confirmação de presença, um **W.O. de propósito** aplicado pela rotina, final jogada, campeão e vice registrados |
| Isolamento das cartas | Os quadros de WebSocket de cada navegador foram capturados: **0 vazamentos** em todas as partidas (210 a 1.986 verificações por cenário), e a semente nunca sai |
| Publicidade | Nenhum pedido ao Google em nenhuma página de jogo |

**Achado no ensaio:** `/jogos/salao` respondia **502** atrás do Nginx, porque os cabeçalhos de pré-carregamento passavam de 4 KB. Agora vão só os 6 primeiros (cerca de 2 KB), e um teste garante isso. Nenhuma regra consolidada foi alterada.

## 4. Segurança

A auditoria foi feita por um trabalhador só de leitura e conferida por mim no código. Não houve falha crítica.

| Achado | Gravidade | Correção |
|---|---|---|
| CPF, endereço e nome do controlador iam para todas as páginas públicas assim que fossem salvos, mesmo marcados como privados | Alta | As páginas recebem só uma lista fechada de configurações públicas |
| Inertia DevTools aberto sem login na rede local (`APP_ENV=local`), com e-mails e links de convite | Alta | Desligado por padrão; só liga com `INERTIA_DEVTOOLS_ENABLED=true`. A pasta não entra na imagem |
| Link `javascript:1/...` passava pelo limpador de HTML | Média | Só aceita `http(s)`, `mailto`, caminho do próprio site e âncora |
| Limites de pedidos sem nome dividiam o mesmo contador (3 buscas bloqueavam a contribuição) | Média | Os 22 limites ganharam nome próprio, inclusive os de confirmação de e-mail |
| Guias de produção e calendário rural não eram editados nem excluídos, mas o painel dizia que sim | Média | Parâmetros das rotas corrigidos |
| Trocar ou redefinir a senha não encerrava as outras sessões | Média | Encerra |
| Link de nova senha usava o `Host` do pedido | Média | Em produção, links e e-mails usam sempre `APP_URL`. Provado no ensaio com `Host` forjado |
| Portal atrás de proxy HTTPS gerava CSS e JS com `http://` | Baixa, que vira bloqueante | `TRUSTED_PROXIES` e `SESSION_SECURE_COOKIE`. No ensaio, a versão anterior gerava `http://` e a nova não |
| Sem cabeçalhos de proteção; `X-Powered-By` exposto | Baixa | `nosniff`, `SAMEORIGIN`, `Referrer-Policy` e CSP `frame-ancestors/object-src/base-uri` em todas as respostas; `expose_php = Off` |
| Foto de contribuição levava o GPS ao acervo público | Baixa (LGPD) | A foto é regravada sem metadados e na posição certa. O original fica só no disco privado |
| Nova senha dizia se o e-mail tinha conta, sem limite | Baixa | Mesma mensagem para todos e limite de 10 a cada 15 min |
| Login limitado só por e-mail | Baixa | Também 30 por minuto por IP |
| `/?q[]=1` respondia 500 | Informativa | Listas no endereço são ignoradas |
| Imagem Docker | Baixa | `.dockerignore` deixa de fora storage privado, docs, testes, correio e DevTools. GD com JPEG e WebP. Limites de envio (6 MB por arquivo, 384 MB de memória) medidos com foto de 5900×5900 |

**Conferido e correto:** permissões do painel (editor recebe 403 nas áreas de admin), acesso por objeto, envio de arquivos (tipo pelo conteúdo, SVG e HTML recusados), CSRF sem exceções, WebSocket (origem, tíquete e retomada falsos recusados), arquivos privados e `.env` fora do alcance público. Nenhuma credencial nos 45 commits; `.env` nunca foi versionado. `composer audit` e `npm audit` (portal e servidor de jogos) sem nenhuma falha.

**Não corrigido, recomendado:** a troca de e-mail não pede a senha (perfil da equipe e conta do clube). Mudar isso seria funcionalidade nova, fora do escopo.

## 5. Preparação operacional

Tudo em **`docs/producao.md`**, com os comandos executados como estão escritos no ensaio:

| Procedimento | Prova no ensaio |
|---|---|
| Cópia do banco e dos arquivos | `mysqldump` + `tar`; restaurada em um banco novo com somas idênticas nas 57 tabelas |
| Migração | 1 pendente (direitos autorais), 662 ms |
| Build do frontend e SSR | Dentro do `Dockerfile`, sem nada no servidor |
| Worker, scheduler, servidor de jogos | Precisam da migração antes; sem as tabelas, param. Use `restart: unless-stopped` |
| WebSocket e proxy reverso | Exemplo de Nginx completo, testado com HTTPS e `wss` |
| Cache e compressão | gzip; assets imutáveis por um ano; páginas `no-cache, private` |
| robots.txt e sitemap | `Sitemap: https://…`; 194 endereços |
| Health checks | `/up` 200; 404 em `/.env`, `/composer.json`, `/internal/`, `/ads.txt`, DevTools |
| Auditoria autoral | Simulação e aplicação (seção 1) |
| Retorno | Código da versão anterior **com o banco novo** funcionou (sem `migrate:rollback`). Troca de versão em 24 s |
| Cabeçalho de país | Requisitos na seção 10 do guia (Cloudflare `CF-IPCountry` ou Nginx `geoip2`). Anúncios **não** foram ativados |

`.env.example` ganhou `TRUSTED_PROXIES`, `SESSION_SECURE_COOKIE`, `GAMES_TRUSTED_PROXIES` e `INERTIA_DEVTOOLS_ENABLED`; `compose.games.yaml` passa `TRUSTED_PROXIES` ao servidor de jogos.

## 6. Suítes de testes (estado final)

| Suíte | Resultado |
|---|---|
| PHP (Pest/PHPUnit) | **383 aprovados** (8.833 verificações), com 25 novos em `tests/Feature/ProductionReadinessTest.php` |
| JavaScript | **136 aprovados** |
| Servidor de jogos | **63 aprovados** |
| TypeScript, PHPStan, Pint | Sem erros |
| Build e SSR | Sem erros |
| `composer audit`, `npm audit` (2) | 0 falhas |
| Jornadas no navegador (ensaio) | Jogos, links, formulários, painel e home aprovados. Os únicos erros de console são os 404 esperados (terceiro barrado na mesa e `/ditados` vazio) |

O portal local foi reconstruído e responde 200 nas páginas principais. Banco local: 1 conta, 1 perfil, 5 configurações (mesas, salão e classificação ligados; Pix desligado), como antes.

## 7. Lista de conferência para publicar

1. Cópia do banco e de `storage/app`, guardada fora do servidor e restaurada em um banco de prova.
2. Variáveis: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` com https, a **mesma** `APP_KEY`, `TRUSTED_PROXIES`, `SESSION_SECURE_COOKIE=true`, e-mail real, `ALLOWED_ORIGINS` do servidor de jogos só com o domínio.
3. Imagem atual marcada como `:anterior`.
4. Migração aplicada **antes** de subir worker, scheduler e servidor de jogos.
5. Volume de `public/` **recriado**, `storage:link`, Nginx recarregado.
6. Conferência pós-publicação (seção 8 do guia) sem falhas: páginas 200, arquivos sensíveis e imagens retiradas 404, nenhum `http://`.
7. Auditoria autoral simulada, lida e aprovada; só então `--aplicar`.
8. Dados do controlador, contato e vigência da política preenchidos no painel.
9. Verificação em duas etapas em todas as contas da equipe.
10. AdSense e Pix desligados.

## 8. Comandos de deploy e de retorno

Publicação (detalhes em `docs/producao.md`, seção 3):

```bash
docker image tag desgarrados:atual desgarrados:anterior
docker build -t desgarrados:atual .
docker build -t desgarrados-jogos:atual -f services/game-server/Dockerfile .
docker compose run --rm app php artisan migrate --force
docker compose rm -sf app worker scheduler ssr nginx
docker volume rm desgarrados_public
docker compose up -d
docker compose exec -T app php artisan storage:link
docker compose exec -T nginx nginx -s reload
docker compose exec -T -u www-data app php artisan desgarrados:editorial-import --update --dry-run
docker compose exec -T -u www-data app php artisan desgarrados:editorial-import --update
```

Retorno (seção 11):

```bash
docker image tag desgarrados:anterior desgarrados:atual
docker compose rm -sf app worker scheduler ssr nginx && docker volume rm desgarrados_public
docker compose up -d && docker compose exec -T app php artisan storage:link && docker compose exec -T nginx nginx -s reload
```

Não use `migrate:rollback`. A versão anterior traz de volta as imagens retiradas e os defeitos de segurança: use só em emergência.

Os nomes de serviços e volumes são os do ensaio. **Confira-os com os da VPS**, que não foi acessada.

## 9. Pendências e limitações

**Precisa de você:**

1. **Aprovar esta etapa.** O commit local `9d1d89b` foi feito ao chegar a DESG-20; se não aprovar, ele pode ser desfeito.
2. **Dados do controlador em produção:** se CPF ou endereço já foram salvos no painel de produção, eles estiveram visíveis no código das páginas. Considere-os expostos.
3. **Imagens de topo:** a prova de origem das quatro continua pendente (DESG-18).
4. **Rede local:** apague `storage/inertia-devtools` (61 MB, com e-mails e links de convite gravados antes da correção).
5. **Links do Iphan:** `portal.iphan.gov.br` não abriu daqui. Vale testar de outra rede; se estiver fora do ar, os leitores também não abrem as três fontes.

**Limitações:** a VPS, o Nginx real e o banco de produção não foram acessados. Os testes de celular foram em navegador simulado, sem aparelho físico nem leitor de tela. A comparação de fontes cobriu as 7 da lista; as outras 123 não foram refeitas.

## 10. Estado final do Git

- Commit local `9d1d89b`, branch `main`, sem push. Antes dele, `HEAD` estava em `21a19b3`.
- Modificados por esta etapa: código (`app/`, `bootstrap/`, `config/`, `routes/`, `resources/js/`, `lang/`), acervo (`database/data/editorial/`), `Dockerfile`, `.dockerignore`, `.env.example`, `compose.games.yaml`, `docs/auditoria-autoral.md` e este `executed.md`.
- Novos: `app/Http/Middleware/AddSecurityHeaders.php`, `app/Http/Responses/PasswordResetFailedResponse.php`, `app/Support/PhotoMetadata.php`, `config/trustedproxy.php`, `docs/producao.md`, `tests/Feature/ProductionReadinessTest.php`.
- Fora de qualquer commit: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev`, `setup-docker.sh`.

## 11. Parecer técnico

**O código está pronto para produção**, com as correções desta etapa: as suítes passam, as jornadas principais e os jogos funcionaram atrás de HTTPS em ambiente de produção, e a atualização, a cópia e o retorno foram ensaiados de ponta a ponta.

**A publicação depende de configuração**, não de código. Os pontos que podem quebrar o site são `TRUSTED_PROXIES` (sem ele, o portal fica sem estilo atrás do proxy), a migração antes dos serviços e a recriação do volume de `public/`. Os três estão no guia. Recomendo publicar só depois da sua aprovação desta etapa, da cópia de segurança e da conferência dos nomes da VPS. Aguardo a sua autorização.

## Histórico preservado

# DESG-18 — Direitos autorais, desempenho, refinamento visual e segurança

Data: 16/12/2026. Origem: novo `correio.md` (DESG-18, com o adendo de direitos autorais), diferente do anterior (DESG-17). Trabalho só local: sem push, deploy, VPS ou mudança nos arquivos particulares de infraestrutura.

**Situação:** implementada e homologada no ambiente local, no commit `1d06e83`. A publicidade continua **desativada**. Canastra, regras do Truco, classificação, campeonatos e jogos não foram alterados.

**Precisa de você:** as decisões em aberto da seção 9.

## 1. Segurança

| Item | Resultado |
|---|---|
| Alertas do Composer | 34 → **0**, todos do Symfony (12 altos, 17 médios, 5 baixos) |
| Versões | 15 pacotes Symfony, de 8.2.1 para 8.2.2. Nenhuma versão principal mudou |
| npm, portal e servidor de jogos | 0 vulnerabilidades |

**Alcançavam o portal:** envio de arquivos forjado (CVE-2026-149603), no formulário público de contribuição; montagem de e-mails (149604, 149605, 149606, 149607) e envio por SMTP (149610), em contato e contas; leitura de dados no login por chave de acesso, que usa o Serializer (149614, 151725, 149636).

**Não encontrei uso no código:** HttpCache, UriSigner, sessões PdoSessionHandler, S/MIME, DKIM, rotas localizadas do Symfony e cabeçalhos de proxy confiável. Foram atualizados do mesmo jeito.

## 2. JavaScript

Os "520 KB" eram o arquivo comum **minificado, sem compressão**. Não havia motor de jogo nem painel nele: o peso é React, Inertia e itens de todas as páginas.

| Arquivo comum | Antes | Depois |
|---|---|---|
| Minificado | 532 KB | **398 KB** (−25%) |
| Transferido com gzip | 165 KB | **123 KB** (−25%) |

Busca, escolha de município, ampliação de foto e avisos agora são baixados só quando alguém vai usar. Nada foi removido, e há alternativa se o download falhar. O que resta é a base do React e do Inertia.

## 3. Desempenho em ambiente equivalente à produção

Ambiente temporário e isolado, com o `Dockerfile` de produção, PHP-FPM, OPcache, Nginx com gzip, cache longo dos arquivos versionados, SSR e banco próprio. "Antes" é o commit `775333e`, com o mesmo acervo. Mediana de três medições. Tudo foi desmontado.

| Página | Nota no celular | LCP simulado | LCP com rede limitada no navegador | Nota no computador |
|---|---|---|---|---|
| Início | 90 → 92 | 2,96 → 2,77 s | 3,42 → **2,03 s** | 100 → 100 |
| Jogos | 93 → 93 | 2,77 → 2,77 s | 3,58 → **1,95 s** | 100 → 100 |
| Ferramentas | 92 → 92 | 2,77 → 2,92 s | 3,59 → **1,89 s** | 100 → 100 |

Acessibilidade, boas práticas e SEO: 100. CLS: 0.

**Metas:** celular acima de 90, computador acima de 95 e CLS abaixo de 0,1 foram cumpridas. O **LCP de 2,5 s não foi cumprido na medição padrão** do Lighthouse, que estima o tempo por cálculo. Ele foi cumprido na segunda, em que o navegador carrega a página com a rede realmente limitada.

- O maior elemento era o aviso de cookies, que só surgia depois do JavaScript. Agora chega pronto do servidor e não pisca para quem já respondeu.
- Jogos e ferramentas empurravam o texto ao carregar (CLS de até 0,125 em Juros e 0,112 no Caça-palavras, no celular). Agora o espaço é reservado: no máximo 0,007.
- As notas de 64 a 66 da DESG-17 vinham do servidor local, sem compressão.

## 4. Refinamento visual

A home foi testada só no banco isolado, com 103 publicações, fotos, coleções, eventos, agenda vazia, apoio ligado e anúncios simulados. Isso mostrou problemas que a home vazia escondia:

| Problema | Solução |
|---|---|
| 13.632 px de altura no celular | 10.114 px: fotos em duas colunas e cartões mais baixos |
| Um cartão sozinho no fim das histórias | Destaque mais seis cartões, em linhas completas |
| 27 assuntos espalhados | Oito à vista e "Ver todos os assuntos" |
| Rodapés das fotos desalinhados | Alinhados |
| Agenda no fim da página | Antes das histórias |
| Links e botões com menos de 44 px | Ampliados nas páginas públicas medidas. Links no meio de frases seguem o texto |

O Truco, os mosaicos e as ilustrações foram mantidos. Capturas em `docs/imagens/desg-18/`.

## 5. Direitos autorais

Inventário completo: `docs/auditoria-autoral.md`.

| Material | Auditados | Mantidos | Retirados |
|---|---|---|---|
| Publicações do acervo | 130 | 128 | 2 galerias de fotos |
| Guias de produção | 18 | 18 | 0 |
| Fotografias e gravuras | 55 | 25 | **30** |
| Imagens de topo das páginas | 5 | 1 | **4** |
| Áudio, vídeo, PDF | nenhum no projeto | — | — |

- **Mantidos:** 68 textos próprios e 62 obras em domínio público (53 de Simões Lopes Neto, 7 de tradição oral, Lobo da Costa e Cruz e Sousa). Não havia letra de música, poema protegido ou gravação.
- **Reescritos:** dois textos estavam próximos demais do Iphan (Santo Amaro e Santa Tereza).
- **Fotos retiradas:** o Wikimedia Commons as marca como domínio público, mas falta provar quem fotografou ou quando foram divulgadas. Duas galerias (Caxias do Sul e Colônia Africana) ficaram sem fotos suficientes.
- **Imagens de topo retiradas:** `hero-nossa-terra`, `hero-cultura`, `hero-sobre` e `hero-home`, sem registro de origem. As páginas usam a imagem oficial, com outro enquadramento.
- **Backup:** tudo está em `storage/app/private/auditoria-autoral/`, fora das pastas públicas e do Git. As imagens retiradas continuam no histórico do Git.
- **Categorias:** nenhum caderno do acervo ficou vazio. Agora, caderno, coleção ou ditados sem conteúdo somem de menu, home, busca, rodapé e sitemap, e respondem 404. **No seu ambiente local o banco está vazio, então o menu "Cultura Gaúcha" não aparece.** Ele volta com a primeira publicação.

**Painel:** publicações e arquivos têm tipo de autoria, autor, fonte, endereço, licença, comprovação, data e situação. Texto próprio não pede mais nada. Obra de terceiro sem prova não é publicada, e o arquivo vai para o acervo privado. A trava vale também para importador, agendamento e versões antigas.

**Retirada testada de ponta a ponta:** a página responde 410, a foto responde 404, e a obra some da home, busca, sugestões, caderno e sitemap.

**Páginas novas:** `docs/politica-editorial.md` e `/direitos-autorais`, com o passo a passo para pedir remoção.

## 6. Publicidade e privacidade

Texto em `docs/proposta-privacidade-publicidade.md`, com fontes do Google, da ANPD e da lei. Foi aprovado depois deste relatório (seção 9). Anúncio não personalizado ainda usa cookies, portanto também depende de permissão. O aviso do portal não é uma plataforma de consentimento certificada pelo Google, exigida para anúncios personalizados na Europa, no Reino Unido e na Suíça.

## 7. Homologação

| Verificação | Resultado |
|---|---|
| PHP | 354 aprovados (eram 345) |
| JavaScript do portal e do motor | 136 aprovados |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| 13 páginas em 8 larguras, com a prévia de anúncios, e axe em 3 larguras | 0 problemas; maior CLS 0,003 |
| Simulação com script falso do Google (preenchido, vazio, bloqueado) | Permissão, recusa e retirada respeitadas |
| 46 links principais | Todos respondem 200 |
| Partida completa contra o computador e partida online, nos dois lados | Concluídas, sem erro |
| Busca, município, avisos e foto sob demanda | Funcionam, no celular e no computador |

O banco principal não recebeu conteúdo fictício. Duas contas de teste foram criadas para a partida online e removidas.

## 8. Limitações

- O banco de produção não foi auditado: não tenho acesso.
- O Wikimedia limitou os downloads. O teste visual usou três fotos reais; as outras eram recortes da imagem oficial.
- Dez fontes, quase todas PDF, não puderam ser comparadas com os textos.
- Não houve teste em celular físico nem com leitor de tela.
- No painel, no celular, o axe aponta um aviso leve no título oculto do menu lateral.
- A análise de direitos segue a Lei 9.610/1998, mas não substitui um advogado.

## 9. Decisões de 16/12/2026 e o que falta

Depois do relatório, você **aprovou o texto de privacidade** e decidiu **não ter anúncios nos jogos nem nas contribuições**.

| Decisão | O que mudou |
|---|---|
| Texto de privacidade | Está na Política de Privacidade, como foi aprovado, com a frase "As páginas de jogos não têm anúncios." Saiu também uma frase antiga que o contradizia ("não encontrou pixels publicitários") |
| Jogos | Os dois espaços de anúncio dos jogos foram removidos, do código e do painel. Restam sete, contando a home |
| Contribuições | O servidor retira todos os espaços da página, tanto no texto enviado quanto em página que usa foto enviada |
| Home | O espaço lateral, ao lado das histórias, foi removido: ali podem aparecer trechos de contribuições. Fica só a faixa entre as ferramentas e a cultura regional. A captura com anúncios simulados é de antes dessa mudança |
| Europa, Reino Unido e Suíça | Nenhum anúncio, nem a pergunta sobre eles. País desconhecido também fica sem anúncios |

A publicidade continua **desativada**. Verificação: 358 testes PHP e 136 JavaScript aprovados; TypeScript, PHPStan, Pint e builds sem erros; política, jogos e ferramentas conferidos no navegador, sem nenhum pedido ao Google.

**Ainda em aberto:**

1. **País do visitante:** antes de ligar os anúncios, o servidor de produção precisa informar o país em `ADS_COUNTRY_HEADER` (Cloudflare ou Nginx, em `docs/publicidade.md`). Sem isso, ninguém vê anúncios.
2. **Imagens de topo:** se você tem a prova de origem das quatro, elas podem voltar.
3. **Conta do AdSense, quando existir:** manter desligados os anúncios automáticos e as redes de terceiros.
4. **Produção, depois do deploy:** rodar a migração e `php artisan desgarrados:auditoria-autoral`. Confira a lista antes de repetir com `--aplicar`, que tira do ar o que não tem comprovação, inclusive texto próprio ainda sem registro.

## Histórico preservado

# DESG-17 — Novo visual do portal e publicidade preparada

Data: 16/12/2026. Origem: novo `correio.md` (DESG-17, com o adendo de publicidade), diferente do anterior (DESG-16). Trabalho só local: sem push, deploy, VPS ou mudança na infraestrutura compartilhada.

**Situação:** implementada e homologada no ambiente local, no commit `e2fd738`. A publicidade está **desativada** e nenhum script do Google é carregado. A Canastra não foi iniciada, e as regras, o multiplayer, a classificação e os campeonatos não mudaram.

**Precisa de você:** seu aval sobre o visual e as decisões da seção 8.

## 1. O que a auditoria encontrou

| Problema | Solução |
|---|---|
| Foto e frase institucional ocupavam a primeira tela inteira; o Truco nem aparecia na home | O Truco é o destaque, com o botão de jogar visível sem rolar, até em 320×568 |
| `/jogos` e `/ferramentas` eram listas de texto | Catálogos com cartões, ilustração em cada jogo e ícone em cada ferramenta |
| Em telas de até 1535 px, o menu ficava escondido num botão | Menu visível a partir de 1280 px |
| Busca, assunto e página 2 das histórias mostravam o resultado no meio da home | O resultado vem logo no começo |
| Cadernos vazios diziam "0 leituras" | O número só aparece quando existe |
| Rodapé com links amontoados | Três colunas curtas |

## 2. O que mudou

- **Home:** Truco, mosaico (jogos, ferramentas, Nossa Terra, agenda), jogos, ferramentas, cultura e histórias, próximos eventos, apoio e rodapé. Eventos e apoio só aparecem quando existem ou estão ligados. Todo o conteúdo editorial continua lá.
- **Destaque do Truco:** "Bah, vamos de truco?", com cartas desenhadas para o portal. Salão e classificação seguem as chaves do painel. Campeonatos aparece com as mesas online ligadas, mesmo sem campeonato publicado.
- **Jogos:** o Truco fica sempre no topo e os outros sete vão na grade. Busca e filtros mantidos.
- **Ferramentas:** agrupadas por finalidade, com o mesmo cartão e o mesmo filtro. Sem números de popularidade.
- **Cores:** a paleta pedida virou parte do tema e substituiu os tons fixos do código, então o portal inteiro mudou junto. A terracota #A45D43 dá 4,49 de contraste sobre o creme (o mínimo é 4,5), por isso os textos usam um tom mais escuro.
- **Movimento:** só CSS, de 200 a 300 ms, e desligado para quem pede menos movimento. Nada depende de JavaScript para aparecer.

**Componentes novos:** `BentoGrid`, `FeatureCard`, `FeaturedGameCard`, `GameCard`, `ToolCard`, `GameIllustration`, `SectionHeading` e `CategoryFilter`. **Reaproveitados:** foto da home, aviso de apoio, quadro do Clube, paginação, busca e os naipes da mesa. Nenhuma biblioteca nova.

## 3. Publicidade

| Pedido | Como ficou |
|---|---|
| Componente único | O `AdSlot` que já existia, com os dez espaços pedidos |
| Painel | `/admin/publicidade`: chave geral, ID do publicador, cada espaço, onde aparece e prévia. Só administradores, com auditoria, e não aceita código |
| Desativada | Não ocupa espaço, não deixa borda e não carrega nada |
| Para entrar no ar | Precisa de tudo: chave ligada, ID real, espaço ativo, texto de privacidade aprovado, produção e permissão do visitante |
| Consentimento | O aviso de cookies passa a oferecer "Permitir anúncios" e "Só os necessários". Dá para mudar depois, no rodapé |
| `ads.txt` | Pronto; responde só em produção, com o ID informado |

Detalhes e links das políticas do Google: `docs/publicidade.md`.

**Simulação com um script falso no lugar do Google**, em 6 páginas, celular e computador, com anúncio preenchido, vazio e bloqueado: um único script por documento, um pedido por espaço e CLS de no máximo 0,03. A simulação achou um defeito, já corrigido: um anúncio vazio recolhia e empurrava a home (CLS 0,26).

**Distâncias:** pelo menos 552 px até a área de jogo (o Google recomenda 150) e 32 px até o link mais próximo.

## 4. Métricas, nas mesmas condições

Lighthouse, mediana de três medições. Servidor local sem compressão, o que deixa o celular mais lento do que seria em produção.

| Página | Desempenho celular | Desempenho computador | Acessibilidade | LCP celular | CLS |
|---|---|---|---|---|---|
| Início | 66 → 64 | 96 → 96 | 99 → 100 | 5,96 → 5,87 s | 0 → 0 |
| Jogos | 68 → 66 | 97 → 97 | 99 → 100 | 5,34 → 5,60 s | 0 → 0 |
| Ferramentas | 68 → 65 | 97 → 97 | 99 → 100 | 5,30 → 5,79 s | 0 → 0 |

**O celular ficou um pouco mais lento:** a primeira pintura demora de 0,3 a 0,6 s a mais, por causa das ilustrações e dos cartões, que aumentam o HTML. Com compressão, cada página tem de 11 a 14 KB. O maior peso é antigo: 520 KB de JavaScript comum a todas as páginas.

As outras notas são baixas por causa do ambiente local: boas práticas 79 (sem HTTPS) e SEO 69 (busca bloqueada de propósito).

## 5. Homologação

| Verificação | Resultado |
|---|---|
| PHP | 345 aprovados (eram 336) |
| JavaScript do portal e do motor | 136 aprovados (eram 132) |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| 13 páginas em 8 larguras, de 320 a 1920 px, sem publicidade e com a prévia | Sem rolagem lateral; maior CLS 0,06, no jogo da velha |
| Axe nas mesmas páginas, em 320, 390 e 1440 px | Nenhum problema |
| Links da home e dos catálogos | 66 endereços, todos respondem |
| Teclado | Ordem correta e foco sempre visível |
| Partida contra o computador | Jogada até o fim, a partir da home |
| Partida multiplayer no salão | Jogada até o fim, nos dois lados |

Os dados de teste foram apagados. Salão, classificação e mesas continuam ligados no ambiente local.

## 6. Também corrigido

Defeitos antigos achados no caminho: região principal duplicada em seis páginas, marcação do tabuleiro do jogo da velha e do aviso de cookies para leitor de tela, e botões pequenos na agenda, na calculadora e no cabeçalho.

## 7. Limitações

- **Nada foi testado com o Google de verdade**, porque isso exige uma conta aprovada.
- **Sem celular físico nem leitor de tela real.** Vale abrir a home no seu celular.
- **O banco local não tem histórias nem eventos.** Conferi essas seções com textos de teste; as fotografias das histórias, as coleções e o bloco de apoio não foram vistos com conteúdo.
- **Alguns links de texto** têm menos de 44 px, como "Envie a sua", na home, e os nomes dos eventos na agenda (estes têm ao lado o botão "Detalhes", no tamanho certo).

## 8. Decisões e pendências

1. **Texto de privacidade sobre publicidade:** a política publicada ainda não prevê anúncios. Não mudei o texto; a nova redação precisa da sua aprovação antes de qualquer anúncio.
2. **Adolescentes:** deixei todos os anúncios como não personalizados. Marcar o portal por idade no Google é uma decisão jurídica.
3. **Alertas do Symfony:** o Composer Audit passou a acusar 34 falhas em pacotes do Symfony, todas publicadas hoje (12 de gravidade alta). Não vêm desta etapa e não atualizei nada. Recomendo atualizar os pacotes antes de publicar o portal. O npm não acusa nenhuma.

Imagens de antes, depois e da prévia de publicidade: `docs/imagens/desg-17/`.

## Histórico preservado

# DESG-16 — Homologação final da plataforma de Truco Gaúcho

Data: 15/12/2026. Origem: novo `correio.md` (DESG-16), diferente do anterior (DESG-15). Trabalho só local: sem push, deploy, VPS ou mudança na infraestrutura compartilhada.

**Situação:** homologada no ambiente local, no commit `ead2b47`. A homologação encontrou **uma falha de segurança real**, já corrigida (seção 3). Salão, classificação e mesas online continuam ligados localmente. Nenhum campeonato foi publicado, e os dados de teste foram apagados.

**Antes de publicar:** esta etapa tem uma migração nova (`2026_12_15_800000`). Ela apaga os tíquetes de conexão em aberto, que duram 60 s. Laravel e migração precisam subir juntos.

## 1. Acessibilidade

| Pedido | Resultado |
|---|---|
| Nomes dos botões de carta | Corrigidos: "Jogar 7 de espadas", "Jogar 12, rei de ouros" |
| Nome do menu da conta | Corrigido |
| Contraste da mesa de duplas | Corrigido. Estava entre 3,09 e 4,48; o mínimo do WCAG AA é 4,5 |
| Teclado e foco | Partida inteira jogada só pelo teclado. Dois defeitos corrigidos: o foco sumia depois de enviar uma frase e ao começar a partida |
| Identidade visual | Preservada: cores, cartas e mesa são as mesmas |

Também corrigi, no painel, um contraste de 4,25 e as regiões da página para leitor de tela. A verificação automática (axe) não aponta nenhum problema nas 25 telas revisadas e nas mesas individual e de duplas.

## 2. Campeonatos

| Prova no navegador | Resultado |
|---|---|
| Melhor de três, individual, 4 pessoas | Semifinal 2×1 e final 2×1, com terceira partida nas duas |
| Duplas, 4 duplas | Final jogada até o fim, 0×12, 12×6 e 5×12. Campeã decidida na mesa, sem W.O. |
| Reconexão | Queda de rede no meio da final; voltou e terminou |
| Abandono | Contou a partida e fechou o confronto em 2×0 |
| Presença, remarcação e avanço | Funcionaram, com mesa e rodada seguintes automáticas |
| Elo | Idêntico antes e depois do campeonato de duplas |

## 3. Segurança

**Falha corrigida.** O tíquete de conexão guardava o lugar, não a pessoa. Se alguém trocasse de lugar no instante exato em que o tíquete era emitido, ele podia abrir o lugar de outra pessoa **e mostrar as cartas dela**. Reproduzi com um teste; agora o tíquete é da pessoa. Só podia acontecer entre pessoas da mesma mesa, e numa janela muito curta.

Fora isso, **44 verificações contra o servidor em execução passaram**, sem nenhum furo:

- **Acesso:** outra origem, sem origem, tíquete inventado, repetido ou de outra mesa, e passe falso do salão.
- **Jogadas:** carta do adversário, fora da vez, atrasada, a mesma seis vezes (valeu uma) e várias no mesmo instante (valeu uma).
- **Resultado:** enviado pelo navegador (derruba a conexão) ou à rota interna sem assinatura (404).
- **Isolamento:** comandos com a partida de outra mesa não mudam nada; mesa privada não abre pelo salão; mesa de campeonato só abre para quem está no confronto.
- **Limites:** frases, mensagens, tíquetes, convites e conexões.

Comparei mais de 3.700 mensagens recebidas pelos navegadores com as cartas dos outros jogadores: nenhuma carta oculta nem campo interno.

## 4. Carga

Máquina local de 4 núcleos, dividida com outros serviços. 120 s por medição, com robôs jogando bem mais rápido que gente. CPU em porcentagem de um núcleo.

| Mesas | Conexões | CPU Node / PHP / MySQL | Memória Node / PHP / MySQL | Consultas/s | 95% das jogadas em até |
|---|---|---|---|---|---|
| 10 individuais | 30 | 5 / 12 / 6% | 94 / 59 / 228 MB | 87 | 25 ms |
| 25 individuais | 75 | 8 / 24 / 8% | 98 / 62 / 235 MB | 212 | 22 ms |
| 50 individuais | 150 | 13 / 45 / 12% | 108 / 63 / 248 MB | 426 | 23 ms |
| 100 individuais | 300 | 20 / 84 / 19% | 116 / 66 / 286 MB | 808 | 31 ms |
| 10 em duplas | 50 | 5 / 11 / 6% | 98 / 63 / 230 MB | 77 | 25 ms |
| 25 em duplas | 125 | 8 / 23 / 8% | 102 / 61 / 238 MB | 186 | 25 ms |
| 50 em duplas | 250 | 12 / 40 / 11% | 102 / 62 / 246 MB | 371 | 22 ms |
| 100 em duplas | 500 | 19 / 73 / 17% | 118 / 63 / 264 MB | 720 | 27 ms |

| Situação, com 100 mesas jogando | Resultado |
|---|---|
| Todos caem no mesmo instante | Todos de volta em 0,67 s (200 e 400 jogadores) |
| Servidor de jogos reiniciado | De volta com as partidas em até 2,7 s |
| Redis reiniciado e PHP parado por 8 s | Ninguém ficou de fora; a volta mais demorada levou 7,8 s |
| Agendador abre 33 mesas de campeonato | 1,3 s |
| Agendador aplica 33 W.O. | 0,8 s |
| Resultado gravado, com avanço da chave | 95% em até 76 ms |
| Jogadas perdidas ou em dobro | Nenhuma, em todas as medições |

**Isto não garante a capacidade da VPS.** O que se pode levar daqui é a proporção: quem chega primeiro ao limite é o PHP, não o servidor de jogos.

## 5. Jornada e visual

Percorrida no celular e no computador, sem rolagem lateral de 320 a 1366 px. O que mudou:

| Onde | Antes | Agora |
|---|---|---|
| Criar conta | Dizia que os campeonatos "estão por vir" | Diz que existem |
| Página de jogos | Truco só "contra o computador" | Cita as mesas online |
| Salão vazio | Dois botões iguais de criar mesa pública | Um |
| Fim de partida que vale pontos | Sem caminho até a classificação | Botão "Ver os meus pontos" |
| Campeonato, ao entrar na conta | Não voltava para o campeonato | Volta |
| Campeonato encerrado | Quadro "Participar" sem utilidade | Some para quem não participou |
| Datas das páginas do clube | Apareciam 3 h adiantadas por um instante | Sempre no horário de Brasília |
| Sem rede no meio da jogada | "Enviando…" por até 30 s | Avisa na hora e se reconecta |

## 6. Canastra

Avaliação em `docs/plataforma-jogos.md`, seção 19. Nada foi implementado nem refatorado.

- **Servem como estão:** contas, mesas, convites, presença, reconexão, gravação e chaves dos campeonatos.
- **Precisam de ajuste:** filtros do salão, páginas da classificação e formulário dos campeonatos, que só conhecem o Truco.
- **Dois pontos do servidor impedem a Canastra hoje:** a jogada não aceita uma lista de cartas, e o relógio conta por jogada, não por vez.
- Recomendo motor e regras próprios, sem um "jogo de cartas genérico".

## 7. Testes

| Verificação | Resultado |
|---|---|
| PHP | 336 aprovados (eram 334) |
| PHP no MySQL 8.4, em banco isolado | 336 aprovados |
| JavaScript do portal e do motor | 132 aprovados (eram 130) |
| Servidor de jogos | 63 aprovados |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |

## 8. Limitações e pendências

- **Sem celular físico nem leitor de tela de verdade:** usei o Chromium em tamanho de celular e verificação automática. Vale uma partida sua num celular.
- **Campeonato grande com pessoas:** no navegador, o maior teve 8. Os de até 128 vagas foram só simulados, na carga.
- **Melhor de três individual:** as duas terceiras partidas terminaram cedo, por falta envido. Na final de duplas, a terceira foi longa.
- **Carga curta:** 2 minutos por medição. Não mede um dia inteiro de uso.
- **Avisos de campeonato** continuam só dentro do portal, sem e-mail.
- **Regulamento da Canastra:** depende de você, antes de qualquer código.

Imagens: `docs/imagens/desg-16/`.

## Histórico preservado

# DESG-15 — Campeonatos de Truco Gaúcho

Data: 15/12/2026. Origem: novo `correio.md` (DESG-15), diferente do anterior (DESG-14). Trabalho só local: sem push, deploy ou VPS.

**Situação:** implementada e homologada no ambiente local, no commit `f7cb384`. Não há campeonato criado: a página pública está vazia até você publicar um em `/admin/campeonatos`. Salão e classificação continuam ligados localmente. O texto de privacidade sobre campeonatos foi **aprovado por você em 15/12/2026** e já aparece na política, no ambiente local.

## 1. Preparação

| Pedido | Resultado |
|---|---|
| Teste que falhava no MySQL pela ordem do JSON | Corrigido: compara o conteúdo, não a ordem |
| Cinco partidas válidas para entrar na classificação | Confirmado: é o valor em vigor no ambiente local |
| Bloqueio longo no reprocessamento | Existia. Com 10 mil partidas e 20 mil jogadores, uma partida chegava a esperar 3,9 s. Agora espera no máximo 0,12 s |
| Arquivos privados do Docker | Não alterados e fora do commit |

## 2. O que foi feito

| Parte | Como ficou |
|---|---|
| Campeonatos | Individual ou em duplas, 12 ou 24 tentos, com ou sem flor, partida única ou melhor de 3, de 2 a 128 vagas |
| Páginas públicas | `/jogos/campeonatos`: lista por situação, inscrição, participantes, chaves por rodada ou inteiras, regulamento, resultado e conferência do sorteio |
| Jogador | `/clube/campeonatos`: convites, próximo confronto, presença, acesso à mesa, conquistas e avisos internos |
| Administração | `/admin/campeonatos`: todas as ações pedidas, com justificativa e auditoria |
| Partidas | Mesas exclusivas, fora do salão e da classificação. Resultado, avanço e W.O. automáticos |
| Conquistas | Campeão e vice, com nome e edição, no perfil público |

Arquitetura, regras e receita do sorteio: `docs/campeonatos.md`.

## 3. Decisões que tomei

Todas podem ser mudadas.

| Assunto | Decisão |
|---|---|
| Presença | Abre 30 minutos antes. A mesa abre quando todos confirmam, mesmo antes do horário |
| Os dois lados faltam | Ninguém avança, e o próximo adversário passa direto. Na final, não há campeão |
| Dupla sem confirmação | Não ocupa vaga e fica de fora do sorteio |
| Desistência ou suspensão de conta em duplas | A dupla inteira sai, e o adversário vence por W.O. |
| Servidor de partidas fora do ar | O prazo recomeça; não vira W.O. |
| Correção com a rodada seguinte já começada | Só marcando o rejogo. Os confrontos afetados voltam com pelo menos 30 minutos de aviso |
| Perfil oculto | O apelido aparece no campeonato, com aviso na inscrição |
| Resultados | Ficam sem prazo. As jogadas continuam saindo em 30 dias |

## 4. Testes

| Verificação | Resultado |
|---|---|
| PHP | 334 aprovados (eram 318) |
| PHP no MySQL 8.4, em banco isolado | 334 aprovados, depois da correção da agenda regional (seção 6) |
| JavaScript do portal e do motor | 130 aprovados |
| Servidor de jogos | 63 aprovados (eram 59) |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |

**Processos simultâneos no MySQL isolado:**

| Disputa | Resultado |
|---|---|
| 12 pessoas pela última vaga, 5 vezes | Sempre 1 entrou |
| Mesma pessoa, 8 cliques | 1 inscrição |
| 6 convites aceitos ao mesmo tempo pela mesma pessoa | 1 dupla |
| 8 cliques para gerar chaves | 1 sorteio |
| Melhor de 3 com 11 inscritos, cada resultado enviado 3 vezes, um deles contraditório | 10 confrontos, 26 partidas, nenhum errado |
| Resultado, desistência, W.O. da administração e suspensão juntos, 15 vezes | Nenhuma chave incoerente |

**No Chromium, com um administrador, até 8 jogadores e partidas reais:**

| Cenário | Resultado |
|---|---|
| Individual com 5 inscritos | 3 folgas, 4 partidas e campeão, sem intervenção |
| Queda de conexão durante a partida | Voltou e terminou |
| Duplas, melhor de 3, com convites | A série seguiu na mesma mesa, com placar |
| Abandono | Partida decidida em 120 s |
| Ninguém voltou para a terceira partida, e os dois lados faltaram na outra semifinal | Dois W.O. duplos e encerramento sem campeão, como diz o regulamento |
| Correção das semifinais depois do fim | Recusada sem o rejogo; com ele, a final foi remarcada |
| Remarcar, suspender, retomar, cancelar | Funcionaram, com justificativa |
| Mesa por quem não participa; painel por jogador | Recusados |
| Sorteio refeito por um programa separado | Igual nos dois campeonatos |

Sem rolagem lateral de 320 a 1280 px. As páginas novas não têm alertas próprios de acessibilidade. Capturas em `docs/imagens/desg-15/`.

A homologação mostrou um defeito, já corrigido: depois de uma correção, a final refeita podia ficar marcada para dali a segundos.

Os dados artificiais foram removidos. Restou a conta que já existia.

## 5. O que não foi testado

- No navegador, nenhuma melhor de 3 foi até a última partida na mesa, e a final de duplas foi decidida por W.O. A série completa foi verificada nos testes de PHP e nos processos simultâneos.
- Teste de carga com muitas mesas de campeonato abertas no mesmo instante.
- Celular físico e leitor de tela.

## 6. Limitações e achados

- **Avisos só dentro do portal**, como pedido. Quem não entra no site não fica sabendo do horário e pode perder por W.O.
- **O W.O. automático depende do agendador**, que roda a cada minuto. Na publicação, ele precisa estar ativo.
- **Agenda regional (anterior a esta etapa):** com mais de 18 eventos e datas iguais, um evento podia se repetir ou faltar entre as páginas no MySQL. **Corrigido em 15/12/2026, com a sua autorização:** os empates de data agora seguem a ordem de cadastro.
- **Acessibilidade em telas anteriores:** o menu da conta no painel e os botões das cartas têm nome acessível diferente do texto visível, e a mesa de duplas mostrou contraste de 3,9 onde o mínimo é 4,5. Não alterei.

## 7. Decidido depois do relatório

1. Texto de privacidade sobre campeonatos: aprovado em 15/12/2026.
2. Paginação da agenda regional: corrigida em 15/12/2026.

A Canastra não foi iniciada.

## Histórico preservado

# DESG-14 — Ranking e classificação

Data: 15/12/2026. Origem: novo `correio.md` (DESG-14), diferente do anterior (DESG-13). Trabalho só local: sem push, deploy ou VPS.

**Situação:** implementada e homologada, no commit local `383e517`. O salão e a classificação foram **ligados no ambiente local** em 15/12/2026, com a sua autorização; nada foi publicado. O texto de privacidade foi **aprovado por você em 15/12/2026** e já aparece na política.

## 1. O que foi feito

| Parte | Como ficou |
|---|---|
| Classificação | Individual e em duplas separadas. Os pontos são de cada pessoa, com qualquer parceiro |
| Pontuação | Elo: começa em 1.000, K 32. Em duplas, usa a média de cada dupla. O que um lado ganha, o outro perde |
| Página pública | `/jogos/classificacao`: posição, apelido, pontos, partidas, vitórias, derrotas, aproveitamento, a sua posição, filtro e busca |
| Histórico | `/clube/partidas`: últimos 30 dias, com parceiro, adversários, resultado, pontos de antes e variação |
| Administração | `/admin/classificacao`: ligar e desligar, parâmetros, jogadores, partidas, ocorrências, anular, reprocessar e últimas intervenções |
| Privacidade | Texto aprovado e publicado na política (no ambiente local), e `docs/privacidade-mesas-online.md` atualizado |

Os pontos são gravados na mesma transação do resultado. Depois de 30 dias os detalhes são apagados, e a pontuação e os totais ficam.

## 2. Decisões que tomei

Todas podem ser mudadas. As três primeiras são as que mais afetam os jogadores.

| Assunto | Decisão |
|---|---|
| Abandono | Conta como derrota. Se não contasse, bastaria sair para não perder pontos |
| Parceiro de quem abandona | Também perde pontos, como já perde a partida. **Aprovado por você em 15/12/2026** |
| Perfil oculto | Joga e pontua, mas não aparece na lista nem ocupa posição |
| Conta suspensa ou excluída no meio da partida | Ninguém ganha nem perde pontos |
| Classificação desligada | As partidas não valem pontos, nem depois que ela for ligada |
| Empate em pontos | Mesma posição |
| Mudar o K ou a pontuação inicial | Vale dali em diante; o passado não muda |
| Página nos buscadores | Não é indexada, como os perfis dos jogadores |

## 3. Proteção contra manipulação

Nada pune sozinho: cada sinal vira uma ocorrência para a administração descartar ou confirmar.

| Sinal | Quando aparece |
|---|---|
| Partidas repetidas entre os mesmos adversários | 5 em 24 h |
| Vitórias sempre do mesmo lado | 5 em 7 dias, sem derrota |
| Abandonos frequentes | 3 em 24 h |
| Abandono no começo | Menos de 6 jogadas |
| Jogadas forjadas pelo navegador | 3 recusadas na mesma partida |
| Segundo resultado diferente para a mesma partida | Sempre; vale o primeiro |

O limite contra o mesmo adversário está **ligado em 5 partidas a cada 24 h**, por modalidade, decidido por você em 15/12/2026. A partir da sexta, a partida aparece no histórico sem valer pontos. Em duplas, basta um par de adversários ter chegado ao limite para a partida não valer para ninguém da mesa. Anular exige justificativa e recalcula as partidas seguintes.

## 4. Testes

| Verificação | Resultado |
|---|---|
| PHP | 318 aprovados (eram 296) |
| JavaScript do portal e do motor | 130 aprovados |
| Servidor de jogos | 59 aprovados (eram 58) |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |

**Quatro jogadores e um administrador no Chromium, com partidas reais:**

- Individual até o fim, depois de recarregar a página e perder a rede: +16 e −16.
- Duplas até o fim, troca de parceiros e abandono.
- Quatro jogadas forjadas, todas recusadas e anotadas.
- Mesa privada até o fim: sem pontos. Página do jogo contra o computador: nenhum envio ao servidor.
- Anulação, aviso ao jogador, reprocessamento e análise de ocorrência.

**Só nos testes automatizados:** limite por adversário, limpeza de 30 dias, exclusão de conta e resultado contraditório.

**Telas:** classificação e histórico em 320, 360, 390, 768 e 1366 px, administração em 390 e 1366. Sem rolagem lateral e sem alertas do axe. Carregamento, busca vazia, falta de rede e erro 500 conferidos. A lista pública também abriu no Firefox e no WebKit.

**Resultados simultâneos, em MySQL separado:** seis processos enviaram ao mesmo tempo os mesmos 200 resultados, com recálculos no meio, duas vezes. Nenhum se perdeu nem contou em dobro.

**Testes de jogos em MySQL:** 53 de 54 passaram. O que falhou é antigo e compara a ordem das chaves de um JSON, que o MySQL muda; não é defeito do portal.

**Desempenho, com 20 mil jogadores e 10 mil partidas:**

| Operação | Tempo |
|---|---|
| Abrir a lista (consulta) | 240 ms |
| Posição própria | 50 ms |
| Reprocessar ou anular | 4 a 6 s |

Enquanto reprocessa, os resultados daquela modalidade esperam.

## 5. Problemas encontrados e corrigidos

| Problema | Correção |
|---|---|
| Travamentos entre lotes com partidas das duas modalidades (o banco refazia, sem perda) | As travas passaram a ter ordem fixa: de 86 repetições para 3 no mesmo teste, com a saída de um dos 12 processos não registrada |
| Recálculo de 10 mil partidas levava 19 s | Gravação em lote: 6 s |
| Administração passava 64 px da tela no celular | Corrigido |
| "Vitória por 0 a 0" em desistência | O placar só aparece em partida concluída |

## 6. Arquivos

- **Migration** `2026_12_15_500000_create_player_rankings`, já aplicada no banco local: cinco tabelas novas.
- **Laravel:** `app/Actions/Games/Ranking/`, `Elo`, `RankingSettings`, `Standings`, cinco modelos, três controladores; alterações em `CommitMatchProgress`, `RecordMatchStats` e `PruneGameData`.
- **Interface:** `portal/games/ranking.tsx`, `portal/club/matches.tsx`, `admin/games/ranking.tsx`; avisos e links no salão, no Truco e no perfil.
- **Servidor de jogos:** `room.ts` e `portal.ts` passam a contar jogadas forjadas. O motor e as regras não mudaram.
- **Testes:** `GamesRankingTest.php` e um caso em `room.test.ts`.
- **Documentação:** `docs/mesas-online.md`, `docs/plataforma-jogos.md` (seção 17, com Canastra e campeonatos) e `docs/privacidade-mesas-online.md`.

## 7. Capturas

Em `docs/imagens/desg-14/`: classificação em [320](docs/imagens/desg-14/ranking-320.png), [390](docs/imagens/desg-14/ranking-390.png) e [1366](docs/imagens/desg-14/ranking-1366.png), [duplas](docs/imagens/desg-14/duplas-390.png), [histórico](docs/imagens/desg-14/historico-390.png), [erro](docs/imagens/desg-14/erro.png), [salão](docs/imagens/desg-14/salao-390.png), administração em [390](docs/imagens/desg-14/admin-390.png) e [1366](docs/imagens/desg-14/admin-1366.png).

## 8. Limitações

- Anular não tem volta e só vale dentro dos 30 dias.
- Uma pessoa com duas contas não é identificada; só o padrão das partidas aparece.
- Ocorrência não analisada some em 30 dias, junto com o histórico.
- Não testei leitor de tela, aparelhos físicos nem a carga do servidor com a classificação ligada. Continua pendente, da DESG-13, a carga de 50, 100 e 200 mesas em duplas.

## 9. Para você decidir

1. **Abertura ao público:** está tudo ligado só no ambiente local. No site publicado, depende de deploy e de ligar os dois na administração.
2. **Aviso geral da política:** continua aparecendo "Revisão pendente antes da publicação em produção". Ele depende da identificação do responsável e do contato, não das mesas.
3. **Ainda sem definição**, em `docs/privacidade-mesas-online.md`: se a declaração de 18 anos basta, prazos da lista de apelidos recusados e dos registros de acesso, e aviso a quem já tem conta.

## 10. Estado do ambiente

Serviços no ar com a versão nova e mesas online ligadas, como antes. Contas, partidas, registros e o MySQL de teste foram apagados. Fora do commit: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.

# DESG-13 — Truco Gaúcho em duplas (2×2)

Data: 15/12/2026. Origem: novo `correio.md` (DESG-13), diferente do anterior (DESG-12). Trabalho só local: sem push, deploy, VPS ou infraestrutura compartilhada.

**Situação:** implementada e testada com quatro navegadores simulados, no commit local `39ed011`. **Falta a carga de 50, 100 e 200 mesas em duplas:** só o nível de 10 mesas foi medido, porque a série foi encerrada a seu pedido. O salão está desligado.

## 1. Implementações

| Parte | Como ficou |
|---|---|
| Motor | O mesmo `packages/games-core` joga 1×1 e 2×2. Assento e equipe são separados. 400 partidas do motor antigo (38.904 jogadas) deram o mesmo resultado no novo |
| Salão | Individual ou Em duplas, com os filtros de tentos e flor. Entrada rápida, mesa pública e privada |
| Formar duplas | Quem chega senta sozinho ou com o parceiro; a mesa completa as duplas. Antes do início, dá para trocar para um lugar livre |
| Convidar parceiro | Na mesa pública, o anfitrião guarda o lugar e manda um convite só para ele. Na privada, um convite serve aos três |
| Início | Só com os quatro lugares ocupados e os quatro prontos |
| Mesa | Você embaixo, parceiro em cima, adversários dos lados. As duplas têm cor, forma (círculo e losango) e nome (Nós e Eles) |
| Administração | Modalidade, tipo, situação, lugares, conectados, quem abandonou, denúncias e suspensões |
| Resultados | Por pessoa e por dupla: vitórias, derrotas, concluídas e abandonos, separados por modalidade |

## 2. Regras adotadas

**Não existe regulamento oficial gaúcho de duplas;** o MTG/RS trata de trios. Usei textos do MTG/SC, do MTG/PC e da CBTG, e marquei como decisão do projeto o que eles não resolvem. Tudo em `docs/truco-gaucho.md`, seção 4.

| Situação | Regra |
|---|---|
| Resposta a truco, envido ou contraflor | A primeira resposta de qualquer um dos dois vale pela dupla; a segunda é recusada |
| Aumentar | Só a dupla que aceitou a última aposta |
| Parceiros empatam na vaza | A vaza é da dupla; abre quem jogou primeiro |
| Envido | Vale o melhor da dupla; no empate, quem está mais perto do mão |
| Flor | 3 por flor da dupla. Se alguém pede envido e há flor, a mesa a canta sozinha |
| Ir ao baralho | Sai só quem foi; a mão termina quando os dois saem |
| Abandono, queda de 120 s ou inatividade de um | A dupla perde, sem substituto nem computador. Só quem causou soma abandono |
| Ninguém da outra dupla conectado quando o prazo de volta vence | Sem vencedor |

A flor cantada pela mesa e o "ir ao baralho" individual, as duas decisões que mais mudam o jogo, foram **aprovadas por você em 15/12/2026**.

## 3. Problemas encontrados e corrigidos

| Problema | Correção |
|---|---|
| Entre 640 e 800 px, os apelidos quebravam letra por letra na formação das duplas | Corrigido |
| Três botões de denúncia ocupavam meia tela no celular | Reunidos em "Denunciar apelido" |
| Textos quebrados e filtros em linhas demais em telas de 320 e 360 px | Corrigido |
| Em paisagem, os apelidos dos lados mostravam uma letra só | Coluna da mesa alargada; **não refiz a captura depois do ajuste** |
| O jogador simulado da carga era desconectado por repetir "pronto" | Erro do teste, corrigido antes da medição |

## 4. Testes

| Verificação | Resultado |
|---|---|
| PHP | 296 aprovados (eram 285) |
| JavaScript do portal e do motor | 130 aprovados (eram 111) |
| Servidor de jogos | 58 aprovados (eram 46) |
| TypeScript, PHPStan, Pint, builds do cliente e SSR | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |

**Quatro navegadores (Chromium), contas separadas:**

- Quatro pessoas disputando três lugares: entraram três, e a outra ficou no salão.
- Partida completa, resultado para cada dupla e revanche com os quatro.
- Nenhuma carta alheia encontrada nos dados recebidos, conferidos a cada lance.
- Parceiros respondendo "quero" e "não quero" no mesmo instante: sempre uma só resposta valeu.
- Os quatro recarregaram a página ao mesmo tempo e voltaram com as próprias cartas.
- Queda de um, abandono e derrota da dupla.
- Mesa privada com três convidados, do início ao fim; lugar guardado do parceiro; cancelamento pelo anfitrião.
- Partida individual completa.

**Ataques com a conexão de um jogador real, todos barrados:** tíquete inventado, estranho pedindo conexão ou lugar, tomar o lugar de outro, dois no mesmo lugar, jogar na vez ou com a carta do parceiro, outra partida, jogada repetida, assento forjado, texto inválido, mensagem grande e rajada de 60 mensagens.

**Não feito:** Firefox e WebKit nas duplas, axe (acessibilidade automática), leitor de tela, aparelhos físicos e rede móvel.

## 5. Desempenho

**Duplas, 10 mesas e 40 jogadores** (mais 10 pessoas no salão), 120 s, jogadores muito mais rápidos que pessoas:

| Métrica | Resultado |
|---|---|
| Jogadas aceitas | 979 |
| Latência p50 / p95 / p99 | 17 / 23 / 27 ms |
| Até os outros verem, p50 / p95 / p99 | 18 / 24 / 28 ms |
| CPU (% de um núcleo): Node / PHP-FPM / MySQL / Redis | 4 / 9 / 5 / 0 |
| Memória (MB): Node / PHP-FPM / MySQL / Redis | 90 / 58 / 223 / 10 |
| Erros e recusas indevidas | 0 |
| Desconexões | 4 provocadas, 4 voltas; nenhuma pelo servidor |
| Parceiro respondeu antes (recusa correta) | 6 |

Depois reiniciei o Node e o Redis e parei o PHP por 8 s: os 40 voltaram (p95 de 4 s). Em toda a execução foram 1.539 jogadas, 0 perdidas e 0 duplicadas, e as 10 mesas foram refeitas pelo registro.

**Não medido:** 50, 100 e 200 mesas em duplas (200, 400 e 800 jogadores). **O limite de capacidade das duplas é desconhecido.** Na DESG-12, 200 mesas individuais (400 jogadores) já usavam 121% de um núcleo no PHP, o primeiro gargalo. Para medir:

```bash
KILL=1 FORMAT=duplas services/game-server/loadtest/run.sh 120 50 100 200
```

**Métricas que faltavam na DESG-12**, recuperadas dos arquivos daquela carga:

| | 10 mesas | 50 | 100 | 200 |
|---|---|---|---|---|
| Desconexões provocadas na medição / voltas | 1 / 1 | 12 / 12 | 22 / 22 | 34 / 34 |
| Desconexões pelo servidor na medição | 0 | 0 | 0 | 0 |
| Jogadores derrubados pelas falhas provocadas / não voltaram | 20 / 0 | 100 / 0 | 200 / 0 | 400 / 0 |

Memória do PHP-FPM e CPU e memória do Redis da DESG-12 não foram guardadas e não dá para recuperar.

## 6. Arquivos alterados

- **Migration** `2026_12_15_400000_add_teams_to_games`, já aplicada no banco local: `game_matches.winner_seat` vira `winner_team`, novos `left_seat`, `game_match_players.team` e `player_game_stats.completed`.
- **Motor:** `engine.ts`, `types.ts`, `module.ts`, `state.ts`, `bot.ts`, `local-table.ts`, `table.ts`, `contracts.ts`, `protocol.ts`.
- **Servidor de jogos:** `room.ts`, `lobby.ts`, `portal.ts`, `hub.ts`, `sockets.ts`, `main.ts` e `loadtest/`.
- **Laravel:** `ChangeSeat` e `InvitePartner` (novos); ações de mesa, controladores, `GameCatalog`, `GameRoomPayload`, `LobbyTables`, modelos e rotas.
- **Interface:** `pairs-table.tsx` e `pairs-seats.tsx` (novos); mesa, salão, criação, convite, perfil e administração.
- **Testes novos:** `GamesPairsTest.php`, `duplas.test.ts`, dois `truco-duplas.test.mjs`.
- **Documentação:** `docs/truco-gaucho.md`, `docs/mesas-online.md`, `docs/plataforma-jogos.md`, `docs/privacidade-mesas-online.md`.
- **Texto jurídico não publicado:** o rascunho de privacidade passou a citar modalidade, lugares ocupados e partidas concluídas. Continua oculto, à espera de aprovação.

## 7. Decisões arquiteturais

1. O assento autoriza, recebe cartas e joga; a equipe pontua. Nada sobre equipe vem do navegador.
2. O vencedor é gravado por equipe. **Laravel e servidor de jogos precisam ser atualizados juntos.**
3. O servidor recusa o início se alguém trocou de lugar entre o "pronto" e o começo.
4. As frases prontas são vistas pelos quatro. Não há canal só da dupla.

## 8. Limitações reais

- Nada impede parceiros de combinarem por telefone, nem uma pessoa de usar duas contas.
- Em 320×568, ao responder um pedido, é preciso rolar um pouco para ver os botões inteiros.
- Na mesa privada, quem sentou e sumiu antes do início segura o lugar até o anfitrião cancelar ou o prazo vencer.
- Quem jogou com quem só fica registrado por 30 dias.
- Continuam pendentes, da DESG-12: a aprovação jurídica da política de privacidade e o parecer sobre a declaração de idade.

## 9. Capturas

Em `docs/imagens/desg-13/`:

- mesa em [320](docs/imagens/desg-13/mesa-320.png), [360](docs/imagens/desg-13/mesa-360.png), [390](docs/imagens/desg-13/mesa-390.png), [768](docs/imagens/desg-13/mesa-768.png) e [1366](docs/imagens/desg-13/mesa-1366.png)
- [pedido de truco](docs/imagens/desg-13/truco-320.png), [o parceiro respondeu](docs/imagens/desg-13/parceiro-respondeu.png), [queda](docs/imagens/desg-13/queda.png), [abandono](docs/imagens/desg-13/abandono.png), [fim](docs/imagens/desg-13/fim-390.png)
- salão em [360](docs/imagens/desg-13/salao-360.png) e [768](docs/imagens/desg-13/salao-768.png), [formando as duplas](docs/imagens/desg-13/formando-duplas.png), [convite](docs/imagens/desg-13/convite.png), [convite do parceiro](docs/imagens/desg-13/convite-parceiro.png), [administração](docs/imagens/desg-13/admin.png)

## 10. Preparação para a DESG-14 (Ranking e classificação)

Decidido por você em 15/12/2026:

1. Classificar cada pessoa, por modalidade, sem dupla fixa.
2. Contar só partidas públicas entre contas.
3. Manter em 30 dias o histórico de parceiros e adversários.

Os totais atuais não separam partidas públicas de privadas, então o ranking terá tabela própria. A política de privacidade precisará citar a pontuação. Falta definir se haverá limite contra o mesmo adversário.

Detalhes em `docs/plataforma-jogos.md`, seção 16.

## 11. Estado do ambiente

Serviços no ar com a versão nova; mesas online ligadas, como antes; salão desligado. Contas, partidas e ambiente de carga de teste foram apagados. Fora do commit: `correio.md`, `README.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev` e `setup-docker.sh`.

## Histórico preservado

# DESG-12 — Salão de Truco Gaúcho

Data: 15/12/2026. Origem: novo `correio.md` (DESG-12), diferente do anterior (DESG-11). Trabalho só local: sem push, deploy, VPS ou infraestrutura compartilhada.

**Situação:** implementada, homologada em navegadores simulados e consolidada no commit local `2bfbba6`. **O salão está desligado** e só abre por decisão sua, em **Administração > Mesas de jogos**.

O `correio.md` mudou durante a etapa. A primeira versão da DESG-12 já estava quase toda implementada quando o texto atual chegou. O trabalho foi conferido contra o texto atual e completado.

## 1. Implementações

**Salão** (`/jogos/salao`)

| Pedido | Como ficou |
|---|---|
| Quatro opções | Encontrar uma mesa, Criar mesa pública, Criar mesa privada, Contra o computador |
| Entrada rápida | Senta na mesa compatível que espera há mais tempo; filtros de tentos e flor |
| Informações reais | Pessoas no salão, mesas livres e partidas em andamento vêm do servidor de jogos |
| Tempo real | Uma conexão WebSocket; a página não consulta de tempos em tempos |
| Última vaga | Trava no banco: um senta, o outro é avisado e continua no salão |
| Jogadores fantasmas | Quem fecha a página deixa de ser contado; se o servidor cair, a presença vence em 45 s |
| Anfitrião some | A mesa sai da lista em cerca de 10 a 15 s e termina em 2 min |
| Alguém não fica pronto | 90 s; depois, o lugar volta para a lista |
| Revanche, reconexão, abandono, inatividade | As mesmas regras da DESG-11, também nas mesas públicas |

**Segurança e privacidade**

- Mesa pública exige conta de jogador com e-mail confirmado. Convidados continuam nas privadas.
- Declaração de 18 anos: uma vez por conta; a cada mesa para convidados. O servidor recusa quem não declarou. Contra o computador nada é perguntado.
- Denúncia de apelido por motivo em lista, uma por pessoa e apelido.
- A lista mostra só o apelido do anfitrião, as regras e a situação. Nunca mesas privadas, convites, placar ou cartas.
- A seção nova da Política de Privacidade está pronta no código e **não aparece** até `LEGAL_ONLINE_TABLES_APPROVED=true`.
- Sem apostas, moedas ou prêmios. O apoio via Mercado Pago não foi tocado.

**Administração:** chave do salão, jogadores conectados, mesas públicas e privadas aguardando e em andamento, partidas finalizadas, denúncias (descartar, trocar apelido, suspender conta), encerramento de mesas e saúde do servidor.

## 2. Problemas encontrados e corrigidos

| Problema | Correção |
|---|---|
| Com 100 mesas ou mais, o salão podia mostrar "Reconectando" por até 1 s sem falha, quando uma mesa mudava durante a atualização da lista | Só uma falha real marca a lista. Há teste novo, e a repetição com 200 mesas teve 0 avisos falsos (antes, 172) |
| Em 320×568, os botões de pedido ficavam abaixo da primeira tela (limitação da DESG-11) | Cabem na tela |
| Entre 768 e 849 px, o cabeçalho do portal cobria o topo do placar | Corrigido |
| Quem perdia o lugar poderia voltar com a sessão antiga | A sessão pertence à pessoa, não ao assento |

## 3. Arquivos alterados

- **Migration** `2026_12_15_300000_create_public_tables_and_player_reports`, já aplicada no banco local: `game_rooms.visibility`, `invite_hash` opcional, `adult_declared_at` em jogadores e assentos, tabelas `player_reports` e `blocked_nicknames`.
- **Laravel:** `JoinPublicTable`, `PlayerSeats`, `ReleaseSeat`, `ReplaceNickname`, `RequiresAdult`, `LobbyController`, os dois `PlayerReportController`, `LobbyPass`, `LobbyTables` (novos); ajustes nas ações de mesa, `GameRoomController`, `Multiplayer`, `PruneGameData`, rotas e configuração.
- **Servidor de jogos:** `lobby.ts` (novo); `hub.ts`, `room.ts`, `sockets.ts`, `store.ts`, `portal.ts`, `signature.ts`, `config.ts`; `protocol.ts` em `packages/games-core`. As regras do truco não mudaram.
- **Interface:** `lobby.tsx`, `hall-tables.tsx`, `adult-check.tsx`, `report-dialog.tsx`, `use-lobby.ts`, `lobby-feed.ts`, `portal-post.ts`, `online-tables-policy.tsx` (novos); páginas de criação, convite, mesa e administração.
- **Testes e carga:** `GamesLobbyTest`, `lobby.test.ts`, `lobby-feed.test.mjs` (novos); `loadtest/` agora inclui o salão.
- **Variáveis novas, todas opcionais:** `GAMES_READY_SECONDS`, `GAMES_LOBBY_PASS_SECONDS`, `LEGAL_ONLINE_TABLES_APPROVED`.
- **Documentação:** `docs/mesas-online.md`, `docs/plataforma-jogos.md` (seção 15), `docs/privacidade-mesas-online.md`.

## 4. Resultados dos testes

| Verificação | Resultado |
|---|---|
| PHP | 285 aprovados, 0 pulados (eram 266) |
| JavaScript do portal e do motor | 111 aprovados (eram 105) |
| Servidor de jogos | 46 aprovados (eram 32) |
| TypeScript, PHPStan, Pint | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |
| Build do cliente e SSR | OK |
| Jornada do salão em Chromium, Firefox e WebKit | 19 de 19 em cada |
| Partida pública até o fim, revanche e convidado em mesa privada, nos três | 6 de 6 em cada |
| Falhas de Redis, Node e Laravel, denúncia, fechamento do salão (Chromium) | Tudo aprovado |
| Layout em 320×568, 360×640, 390×844, 768×1024 e 1366×768 (Chromium) | Sem sobra lateral; botões com 44 px |
| 12 contas disputando a mesma vaga, 10 rodadas | Sempre uma só entrou |

- **Acessibilidade automática (axe):** sem alertas, com uma exceção conhecida. O nome falado das cartas ("Jogar 5 de copas") não repete literalmente o número impresso, e esse aviso foi ignorado na partida.
- **Manipulação de resultado:** coberta pelos testes automáticos do servidor. Os ataques manuais da DESG-11 não foram repetidos.
- **Não feito:** aparelhos físicos (iPhone, Android), leitor de tela, rede móvel.

## 5. Métricas comparativas

Mesma máquina e mesmo método da DESG-11: 120 s por nível, jogadores muito mais rápidos que pessoas. **Nesta etapa há mais carga:** metade das mesas é pública, e há uma pessoa olhando o salão para cada mesa. Cada célula traz DESG-11 → DESG-12.

| | 10 mesas | 50 | 100 | 200 |
|---|---|---|---|---|
| Jogadores + pessoas no salão | 20 + 10 | 100 + 50 | 200 + 100 | 400 + 200 |
| Jogadas processadas | 1.098 → 1.107 | 5.562 → 5.645 | 11.178 → 11.194 | 22.366 → 22.578 |
| Latência p50 (ms) | 18 → 19 | 19 → 17 | 19 → 17 | 18 → 18 |
| Latência p95 (ms) | 25 → 24 | 41 → 25 | 36 → 29 | 35 → 37 |
| Latência p99 (ms) | 32 → 31 | 61 → 37 | 53 → 38 | 49 → 56 |
| CPU do PHP-FPM (% de um núcleo) | 11 → 11 | 42 → 43 | 83 → 77 | 119 → 121 |
| CPU do Node | 4 → 4 | 13 → 13 | 20 → 19 | 24 → 25 |
| CPU do MySQL | 5 → 6 | 11 → 12 | 19 → 18 | 26 → 26 |
| Memória do Node (MB) | 93 → 96 | 106 → 105 | 107 → 115 | 141 → 169 |
| Memória do MySQL (MB) | 231 → 248 | 240 → 284 | 253 → 300 | 241 → 320 |
| Consultas por segundo | 76 → 77 | 368 → 378 | 703 → 717 | 1.232 → 1.227 |
| Recusas indevidas e erros | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |

- **O salão praticamente não aumentou a CPU do Laravel:** uma consulta atende todos que estão olhando. Diferenças pequenas entre as etapas são variação normal.
- **Integridade:** em cada nível reiniciei o Node e o Redis e parei o PHP por 8 s. Todos voltaram; 0 jogadas perdidas, 0 duplicadas, 0 partidas com lacuna, e todas as mesas foram refeitas pelo registro.
- Com 200 mesas houve um pico isolado de 1,1 s em uma jogada. Na repetição, depois da correção da seção 2 e sem as quedas, o máximo foi 0,11 s (p95 de 36 ms, p99 de 48 ms).
- O PHP continua sendo o primeiro gargalo. **Os números não estimam a capacidade de produção.**

## 6. Decisões arquiteturais

1. O Laravel é dono das mesas; o Node sabe quem está presente. O Laravel avisa quando algo muda, e o Node junta os avisos de um segundo em uma pergunta.
2. A presença fica no Redis com vencimento. Sem Redis, vale a memória do Node.
3. Cada jogador ocupa uma mesa pública por vez.
4. O salão tem chave própria. Fechá-lo encerra as mesas públicas que esperam; partidas em andamento e mesas privadas continuam.
5. **Duplas:** nada foi implementado. A seção 15 de `docs/plataforma-jogos.md` lista o que já serve e o que muda.

## 7. Capturas

Em `docs/imagens/desg-12/`:

- salão em [320](docs/imagens/desg-12/salao-320.png), [360](docs/imagens/desg-12/salao-360.png), [390](docs/imagens/desg-12/salao-390.png), [768](docs/imagens/desg-12/salao-768.png), [1366](docs/imagens/desg-12/salao-1366.png) e [vazio](docs/imagens/desg-12/salao-vazio-390.png)
- partida em [320](docs/imagens/desg-12/mesa-320.png), [360](docs/imagens/desg-12/mesa-360.png), [390](docs/imagens/desg-12/mesa-390.png), [768](docs/imagens/desg-12/mesa-768.png), [1366](docs/imagens/desg-12/mesa-1366.png)
- [criar mesa](docs/imagens/desg-12/abrir-390.png), [os dois prontos](docs/imagens/desg-12/pronto-390.png), [declaração de idade](docs/imagens/desg-12/idade.png), [convidado](docs/imagens/desg-12/convidado-idade.png), [denúncia](docs/imagens/desg-12/denuncia.png)
- [vaga ocupada](docs/imagens/desg-12/ocupado.png), [reconectando](docs/imagens/desg-12/reconectando.png), [fora do ar](docs/imagens/desg-12/fora-do-ar.png), [fechado](docs/imagens/desg-12/fechado.png)
- administração no [computador](docs/imagens/desg-12/admin.png) e no [celular](docs/imagens/desg-12/admin-390.png)

## 8. Pendências reais

**Dependem de você, antes de abrir ao público:**

1. Aprovação jurídica do texto da Política de Privacidade.
2. Parecer sobre a declaração de idade ser suficiente (Lei nº 15.211/2025).
3. Prazo da lista de apelidos recusados e dos registros de acesso do servidor web.
4. Avisar ou não quem já tem conta sobre a mudança da política.

**Técnicas:**

- Teste em celulares reais.
- Em 320×568, as opções do salão exigem rolar um pouco.
- Há um único servidor de jogos. A produção exigirá `wss://`, `TRUSTED_PROXIES` e o agendador do Laravel.

## 9. Próxima etapa: DESG-13, duplas

Começar pelo motor, separando assento de equipe, antes de qualquer tela. Conferir no regulamento do MTG a ordem dos cantos e quem responde por cada dupla. Decidir o que acontece quando só um da dupla cai.

## 10. Estado do ambiente

Serviços no ar com a versão nova; mesas online ligadas, como antes; salão desligado. Contas, partidas e denúncias de teste foram apagadas, e o ambiente de carga foi desmontado. Fora do commit: `correio.md`, `compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev`, `setup-docker.sh` e `README.md`.

## Histórico preservado

# DESG-11 — Homologação e aprimoramento da experiência multiplayer

Data: 15/12/2026. Origem: novo `correio.md` (DESG-11), diferente do anterior (DESG-10). Trabalho só local: sem push, deploy, VPS ou infraestrutura compartilhada.

**Situação:** implementada, homologada e consolidada em commit local, como pede o item 10 do `correio.md`. **A abertura ao público depende das decisões da seção 9.**

## 1. Resumo

- A mesa foi redesenhada e cabe na primeira tela do celular a partir de 390 px.
- Partidas com mais de 30 dias são apagadas sozinhas. Os totais de quem tem conta ficam.
- A auditoria de segurança não encontrou vazamento de cartas nem forma de alterar o resultado.
- 200 mesas simultâneas (400 conexões) nesta máquina: nenhuma jogada perdida ou duplicada.
- Os dois testes PHP pulados foram resolvidos: agora nenhum é pulado.

## 2. Alterações realizadas

**Mesa**

| Pedido | Como ficou |
|---|---|
| Cartas e animações | Distribuição e descarte animados por CSS; desligam com "reduzir movimento" |
| Vez e tempo | Contorno no placar e nas cartas de quem joga; barra que esvazia junto com o relógio |
| Placar | Número e marcas de tentos |
| Truco, retruco, vale-quatro | Balão com a fala e escala "Vale 1 2 3 4" |
| Expressões | 12 frases prontas, com expressões regionais; uma a cada 4 s |
| Som | Desligado por padrão, com volume. Sintetizado no navegador, sem arquivos nem dependências |
| Modo silencioso | Sem som e sem as frases do adversário |
| Reconexão | Aviso sobre a mesa, com número da tentativa, tempo em que o lugar fica guardado e "Tentar agora" |
| Fim e revanche | O resultado vem para a tela e recebe o foco |
| Novos jogadores | Dicas durante a partida, que podem ser desligadas, e orientação na sala de espera |
| Toque acidental | "Ir ao baralho" pede dois toques |

A partida contra o computador usa a mesma mesa e ganhou as mesmas melhorias.

**Dados**

- `games:prune` apaga **todas** as partidas encerradas há mais de 30 dias. Antes, só as que tinham convidado.
- Os totais (partidas, vitórias, abandonos, tentos) aparecem em `/clube/perfil`. Partidas contra convidados são contadas à parte.
- O `compose.games.yaml` ganhou o serviço `scheduler`, que faltava no ambiente local. Ele roda também as outras tarefas agendadas do portal.

## 3. Arquivos modificados

- **Migration** `2026_12_15_200000_create_player_game_stats`, já aplicada no banco local: tabela `player_game_stats` e coluna `game_matches.stats_recorded_at`.
- **Laravel:** `RecordMatchStats` e `PlayerGameStat` (novos); `CommitMatchProgress`, `EndGameMatch`, `PruneGameData`, `PlayerProfileController`, `GameMatch`, `PlayerProfile`, `config/games.php`, `bootstrap/app.php`.
- **Variável renomeada:** `GAMES_GUEST_RETENTION_DAYS` passou a `GAMES_RETENTION_DAYS`.
- **Servidor e protocolo:** `services/game-server/src/room.ts`, `packages/games-core/transports/protocol.ts`. Em `engine.ts` mudou só um tipo; as regras são as mesmas.
- **Interface:** `truco-board.tsx`, `truco-card.tsx`, `truco-game.tsx`, `game-ui.tsx`, `components/games/`, `lib/games/`, `lib/truco/`, `hooks/use-table-prefs.ts`, páginas da mesa, de criação e do perfil, `app.css`.
- **Carga:** `services/game-server/loadtest/` (novo).
- **Testes:** `OnlineGamesTest`, `RegistrationTest`, `online-room.test.mjs`, `truco-table.test.mjs` (novo), `room.test.ts`, `edges.test.ts`.
- **Documentação:** `docs/mesas-online.md`, `docs/plataforma-jogos.md` (seção 14) e `docs/privacidade-mesas-online.md` (novo).

## 4. Problemas encontrados e corrigidos

| Problema | Correção |
|---|---|
| Com o servidor de jogos reiniciando, o navegador descartava a chave de reconexão e pedia um tíquete novo ao Laravel a cada tentativa, atrasando a volta de todos | A chave só é gasta quando é enviada. Com 200 mesas, o servidor voltou em 3 s (antes, 15 s) e os jogadores em 3,6 s de mediana (antes, 18,6 s) |
| A limpeza percorria uma lista que ela mesma alterava e podia pular registros com mais de mil partidas | Percorre por identificador, em blocos de 100 |
| Partidas só entre contas ficavam guardadas sem prazo | 30 dias para todas |
| A mesa não cabia na tela do celular | Nova distribuição |
| Aviso preso na tela, sobra lateral em 320 px, contraste, histórico sem acesso pelo teclado | Corrigidos |

**Os dois testes pulados** verificavam o cadastro `/register` do Fortify, desligado de propósito desde a DESG-08 (o cadastro é `/clube/cadastro`). Foram trocados por dois que confirmam que `/register` continua desligado.

## 5. Segurança

Ataques contra o serviço em execução, com contas e conexões reais, mais testes automáticos do servidor:

| Item | Resultado |
|---|---|
| Mensagens WebSocket alteradas, binárias ou acima de 2 KB | Conexão encerrada |
| Tíquete e chave de reconexão reutilizados ou inventados | Recusados |
| Jogar fora da vez, carta que não tem, partida errada | Recusados; a mesa não se move |
| Resultado ou placar enviado pelo navegador, ou direto ao Laravel sem assinatura | Recusado |
| Cartas do adversário, semente, e-mail ou identificadores no tráfego | Nenhuma ocorrência nos três navegadores |
| Duas abas ou dispositivos | A mais nova assume; a anterior é avisada e pode retomar |
| Convite usado, terceiro na mesa, adivinhação de convites | Recusados; bloqueio por excesso de tentativas |
| Excesso de mensagens, frases ou conexões | Limitado ou encerrado |
| Os dois lados enviando todas as ações possíveis ao mesmo tempo | Uma ação válida por posição, do assento certo |
| Porta interna (8091) e rotas internas | Inacessíveis de fora |

**Prazos aprovados** conferidos por teste: 60 s, 120 s, 2 seguidas ou 3 acumuladas.

**Limpeza automática:** o agendador, sem intervenção, apagou uma partida de 31 dias, manteve uma de 29 e preservou os totais. Repetir o comando não mudou nada.

## 6. Resultados dos testes

| Verificação | Resultado |
|---|---|
| PHP | 266 aprovados, 0 pulados (eram 261 e 2) |
| JavaScript do portal e do motor | 105 aprovados (eram 99) |
| Servidor de jogos | 32 aprovados (eram 29) |
| TypeScript, PHPStan, Pint | Sem erros |
| Composer Audit e npm audit (portal e servidor) | Sem alertas |
| Build do cliente e SSR | OK |
| Chromium: mesa online | 48 de 48 |
| Firefox: mesa online | 48 de 48 |
| WebKit: mesa online | 48 de 49 |
| Truco contra o computador, perfil e 6 páginas do portal em 5 larguras, nos três navegadores | OK |

A falha do WebKit é do próprio teste: ele registra como erro de página o bloqueio de porta que usei para simular a queda. O total varia porque algumas verificações dependem do andamento da partida.

Cada rodada cobre partida completa, queda e volta, segunda aba, revanche, abandono, sons, modo silencioso, jogo pelo teclado, áreas de toque de 44 px e acessibilidade automática (axe, WCAG 2.2 AA), em 320, 390, 768, 1024 e 1440 px.

**Dependem de aparelho físico e não foram feitos:** Safari em iPhone, Chrome em Android, som com a tela bloqueada ou no modo silencioso do aparelho, troca entre Wi-Fi e rede móvel, leitor de tela (VoiceOver, TalkBack), consumo de bateria.

## 7. Métricas de desempenho

Ambiente separado, com PHP-FPM 8.4 (8 processos, opcache), nginx, MySQL e Redis próprios. Máquina de 4 núcleos e 8 GB, com os jogadores simulados e outros serviços nela. Cada jogador pensava de 0,5 a 2 s, muito mais rápido que uma pessoa. Medição de 120 s.

| | 10 mesas | 50 | 100 | 200 |
|---|---|---|---|---|
| Conexões | 20 | 100 | 200 | 400 |
| Jogadas processadas | 1.098 | 5.562 | 11.178 | 22.366 |
| Latência p50 (ms) | 18 | 19 | 19 | 18 |
| Latência p95 (ms) | 25 | 41 | 36 | 35 |
| Latência p99 (ms) | 32 | 61 | 53 | 49 |
| CPU do Node (% de um núcleo) | 4 | 13 | 20 | 24 |
| CPU do PHP-FPM | 11 | 42 | 83 | 119 |
| CPU do MySQL | 5 | 11 | 19 | 26 |
| CPU do nginx / Redis | 0 / 0 | 1 / 0 | 2 / 0 | 3 / 1 |
| Memória do Node (MB) | 93 | 106 | 107 | 141 |
| Memória do PHP-FPM / MySQL (MB) | 60 / 231 | 72 / 240 | 63 / 253 | 63 / 241 |
| Consultas ao banco por segundo | 76 | 368 | 703 | 1.232 |
| Quedas provocadas / reconexões | 2 / 2 | 13 / 13 | 14 / 14 | 45 / 45 |
| Recusas indevidas e erros | 0 | 0 | 0 | 0 |

As colunas de 10 a 100 são de antes da correção da reconexão, que não afeta a medição normal. A de 200 é de depois.

**Integridade:** após cada medição, reiniciei o Node e o Redis e parei o PHP por 8 s, com as partidas em andamento. Em todos os níveis:

- todos os jogadores voltaram;
- nenhuma jogada confirmada faltou no banco, nenhuma foi gravada em dobro, nenhuma partida ficou com lacuna;
- todas as mesas abertas foram refeitas pelo registro, sem divergência.

O PHP continua sendo o primeiro gargalo. **Os números valem para esta máquina e não estimam a capacidade de produção.**

Para repetir: `KILL=1 services/game-server/loadtest/run.sh 120 10 50 100 200`.

## 8. Capturas de tela

Em `docs/imagens/desg-11/`:

- partida em [320](docs/imagens/desg-11/match-320x568.png), [390](docs/imagens/desg-11/match-390x664.png), [768](docs/imagens/desg-11/match-768x1024.png), [1024](docs/imagens/desg-11/match-1024x768.png), [1440](docs/imagens/desg-11/match-1440x900.png) e [celular deitado](docs/imagens/desg-11/match-844x390.png)
- [truco](docs/imagens/desg-11/truco-390.png), [retruco](docs/imagens/desg-11/retruco-390.png), [vale-quatro](docs/imagens/desg-11/valeQuatro-390.png)
- [frases](docs/imagens/desg-11/phrases-390.png), [frase recebida](docs/imagens/desg-11/phrase-1440.png), [ajustes](docs/imagens/desg-11/settings-1440.png)
- [reconectando](docs/imagens/desg-11/reconnecting-390.png), [conexão restabelecida](docs/imagens/desg-11/restored-390.png), [adversário caiu](docs/imagens/desg-11/opponent-away-1440.png), [outra aba](docs/imagens/desg-11/replaced-390.png)
- [convite](docs/imagens/desg-11/invite-390.png), [sala de espera](docs/imagens/desg-11/lobby-390.png), [início](docs/imagens/desg-11/start-390.png), [fim](docs/imagens/desg-11/end-390.png), [revanche](docs/imagens/desg-11/rematch-390.png)
- [contra o computador](docs/imagens/desg-11/computer-390.png), [totais no perfil](docs/imagens/desg-11/profile-390.png)

## 9. Decisões pendentes

1. **Política de Privacidade.** O texto publicado não fala das mesas online e **não foi alterado**. Há uma proposta pronta em `docs/privacidade-mesas-online.md`.
2. **Menores de idade.** Hoje ninguém informa a idade. Sugiro contas a partir de 18 anos, por declaração, e aviso na entrada do convidado. Precisa de revisão jurídica.
3. **Totais do jogador** guardados até a exclusão da conta: confirmar.

Os itens 1 e 2 devem ser resolvidos antes de abrir as mesas ao público.

## 10. Limitações

- Em 320×568 (celulares muito pequenos), os botões de pedido ficam logo abaixo da primeira tela; é preciso rolar um pouco.
- Um único servidor de jogos. Se ele cair, as mesas esperam a volta.
- O teste de carga simulou jogadores, não páginas abertas: não mede o navegador nem o SSR.
- Produção exigirá `wss://`, `TRUSTED_PROXIES` e **um** agendador do Laravel ativo, sem o qual a limpeza de 30 dias não acontece.

## 11. Recomendações para a DESG-12

A avaliação completa está na seção 14 de `docs/plataforma-jogos.md`.

1. Resolver as decisões da seção 9 e testar em celulares reais.
2. Salão de Truco com mesas públicas 1×1. A base já serve; faltam visibilidade da mesa, lista e denúncia de apelido.
3. Duplas em etapa própria: exigem mudar o motor e o conceito de vencedor, de assento para equipe.
4. Ranking depois do salão, com tabela própria. Os totais atuais não servem de ranking.

## 12. Estado do ambiente

As mesas estão ligadas e os serviços no ar. Contas e partidas de teste foram apagadas, e o ambiente de carga foi desmontado. Fora do commit: `correio.md` e os arquivos Docker locais (`compose.yaml`, `compose.lan.yaml`, `Dockerfile.dev`, `setup-docker.sh`, `README.md`).

# DESG-10 — Truco Gaúcho multiplayer: mesas privadas 1×1

Data: 15/12/2026. Origem: novo `correio.md` (DESG-10), diferente do anterior (DESG-09). Trabalho só local: sem push, deploy ou VPS.

**Situação:** implementada e testada. **DESG-10 aprovada e consolidada em commit local em 15/12/2026.**

Para experimentar: as mesas online estão ligadas e os serviços estão no ar. Crie uma conta em `/clube/cadastro` (o link de confirmação sai em `storage/logs/laravel.log`), abra `/jogos/truco-gaucho`, escolha **Jogar com um amigo** e abra o convite em outro navegador ou celular da rede.

## 1. Preparação

- DESG-09 identificada em `03d8d89`.
- Travas de segurança em commits separados: `441f535` (PHP, já existia) e `d9f413b` (JavaScript). O segundo levou junto uma linha pendente do `executed.md`. Nenhum commit foi reescrito.
- Antes das mudanças: PHP com 242 aprovados e 2 pulados; auditorias sem alertas.

## 2. Arquitetura

| Peça | Papel |
|---|---|
| Laravel | Mesas, convites, identidade, tíquetes, gravação definitiva, administração |
| `services/game-server/` (Node.js, `ws`, `redis`, `zod`) | Autoridade da partida: cartas, turnos, relógios, presença |
| `packages/games-core/` | As mesmas regras do jogo contra o computador, sem cópia |
| Redis | Dono da mesa, relógios e sessões de reconexão; pode ser perdido |
| MySQL | Cada jogada, antes de ser mostrada |

**Ordem da jogada:** validar, gravar no MySQL, aplicar na memória, avisar os dois. Nenhum jogador vê uma jogada que não esteja gravada.

**ChaCha20:** não foi criada criptografia. O servidor usa a implementação do OpenSSL, que dá os mesmos números que a do `games-core`. A semente tem 256 bits e vem do gerador do sistema. O viés do embaralhamento é menor que 1 em 10¹⁴, e há um teste estatístico.

## 3. Arquivos e migration

- **Migration** `2026_12_15_100000_create_game_rooms_and_matches`: `game_rooms`, `game_matches`, `game_match_players`, `game_match_events`, `game_connection_tickets`. Já aplicada no banco local.
- **Novos no Laravel:** `app/Actions/Games`, `app/Support/Games`, `app/Services/GameServer.php`, controllers em `Games`, `Internal` e `Admin`, models, política, requests, `games:prune`, `config/games.php`, `routes/internal.php`.
- **Alterados no Laravel:** suspensão e exclusão de jogador (encerram as partidas; a exclusão anonimiza o histórico), SEO, SSR, rotas e `.env.example`.
- **Interface:** `truco-board.tsx` (mesa extraída do jogo contra o computador e usada nos dois modos), `components/games`, `lib/games`, `pages/portal/games`, `pages/admin/games`.
- **Docker:** `compose.games.yaml` e `services/game-server/Dockerfile`. O `compose.yaml` não foi tocado.
- **`.env` local:** acrescentei `GAMES_INTERNAL_SECRET`, `GAMES_SERVER_INTERNAL_URL` e `GAMES_WS_URL`.
- **Documentação:** `docs/mesas-online.md` (operação, falhas, prazos) e `docs/plataforma-jogos.md`.

## 4. Protocolo

Versão 1, em `packages/games-core/transports/protocol.ts`.

| Sentido | Mensagens |
|---|---|
| Navegador | `auth`, `ready`, `action`, `forfeit`, `rematch`, `expression`, `resync` |
| Servidor | `welcome`, `state`, `result`, `expression`, `notice`, `heartbeat` |

O assento vem do tíquete (uso único, 60 s), nunca da mensagem. Cada `state` traz a visão completa daquele assento.

Prazos: 60 s por jogada e 120 s para voltar. O 1º prazo esgotado gera uma jogada conservadora; o 2º seguido, ou o 3º na partida, é derrota por inatividade. Cair não para o relógio da jogada. Falha do Laravel para os relógios e devolve o tempo.

## 5. Testes

| Verificação | Resultado |
|---|---|
| PHP | 261 aprovados, 2 pulados |
| JavaScript do portal e do motor | 99 aprovados |
| Servidor de jogos | 29 aprovados |
| TypeScript (portal, motor, servidor), PHPStan, Pint | Sem erros |
| Composer Audit, npm audit (portal e servidor) | Sem alertas |
| Build do cliente e SSR | OK |

**Navegador, com contextos independentes:**

| Cenário | Resultado |
|---|---|
| Jogador × jogador, 12 e 24 tentos, com e sem flor | Partidas completas, mesmo fim dos dois lados |
| Jogador × convidado | OK |
| Convite usado ou inexistente | Recusado |
| Disputa pelo último lugar | Só um entrou |
| Estranho no endereço da mesa | 404 |
| Página recarregada | Mesmas cartas e sequência |
| Queda no meio da jogada | Jogada confirmada uma vez, partida até o fim |
| Segunda aba | Assume o lugar; a primeira pode retomá-lo |
| Reinício do Node, reinício do Redis, Laravel fora | Partidas até o fim |
| Abandono, W.O., inatividade, revanche | OK |
| Encerramento pela administração | Os dois avisados; motivo exigido |
| Servidor parado | Jogo contra o computador e portal funcionando |
| Cartas do adversário ou semente no tráfego do navegador | Nenhuma ocorrência |
| 320, 390, 768 e 1440 px; teclado | Sem rolagem lateral; jogável pelo teclado |

O convite **expirado** foi testado só no PHP. W.O. e inatividade no navegador usaram prazos reduzidos (8 s e 15 s).

**Defeitos achados e corrigidos nesses testes:**

- Um segundo clique logo após a confirmação era recusado.
- Reconectar gastava o limite de criar mesas, porque o Laravel usava um contador único.
- A mesa passava da borda em 320 px.
- "Abandonar" sem conexão não fazia nada; agora fica desativado.

## 6. Carga e recursos

Máquina de 4 núcleos e 8 GB, com os clientes simulados nela. Cada jogador pensava de 0,5 a 2 s, bem mais rápido que uma pessoa.

| | 10 mesas | 50 mesas | 100 mesas |
|---|---|---|---|
| Conexões | 20 | 100 | 200 |
| Jogadas em 60 s | 486 | 2.340 | 4.625 |
| Recusadas | 0 | 0 | 0 |
| Latência p50 / p95 / p99 (ms) | 21 / 25 / 28 | 20 / 27 / 37 | 21 / 40 / 55 |
| CPU do Node (% de um núcleo) | 3 | 13 | 23 |
| CPU do Laravel dos jogos | 9 | 46 | 90 |
| CPU do MySQL | 3 | 8 | 12 |
| Memória do Node (MB) | 67 | 67 | 79 |
| Lacunas na sequência | 0 | 0 | 0 |

**Recuperação com 99 mesas em jogo:** reiniciei o Node, depois o Redis, e deixei o Laravel 8 s fora. As 198 conexões voltaram, com mediana de 3,7 s e máximo de 6,3 s. Nenhuma das 6.516 jogadas se perdeu, e as 99 partidas abertas foram refeitas pelo registro sem divergência.

A gravação pelo Laravel é o primeiro gargalo. Os números valem para esta máquina e para o servidor embutido do PHP; **não estimam a capacidade de produção**.

## 7. Telas

Em `docs/imagens/desg-10/`:

- [modalidades](docs/imagens/desg-10/modes-390.png), [criar](docs/imagens/desg-10/create-390.png), [convite](docs/imagens/desg-10/invite-390.png), [entrada do convidado](docs/imagens/desg-10/guest-390.png), [pronto](docs/imagens/desg-10/lobby-390.png)
- partida em [320](docs/imagens/desg-10/match-320.png), [768](docs/imagens/desg-10/match-768.png) e [1440](docs/imagens/desg-10/match-1440.png)
- [reconectando](docs/imagens/desg-10/reconnecting-390.png), [adversário caiu](docs/imagens/desg-10/opponent-away-1440.png), [instabilidade](docs/imagens/desg-10/paused-390.png), [outra aba](docs/imagens/desg-10/replaced-390.png)
- [abandono](docs/imagens/desg-10/forfeit-390.png), [fim e revanche](docs/imagens/desg-10/end-390.png)
- administração em [1440](docs/imagens/desg-10/admin-1440.png) e [390](docs/imagens/desg-10/admin-390.png)

## 8. Limitações e riscos

- **Sem agendador local.** O `compose.yaml` não roda o agendador do Laravel, então a limpeza (`games:prune`) não acontece sozinha aqui. Convites vencidos são recusados mesmo assim. Em produção ele é obrigatório para a guarda de 30 dias.
- **Um servidor de jogos.** Dois não corrompem uma partida, mas não há distribuição de mesas entre eles.
- **Atualizar as regras com partidas abertas** exige esperar que terminem ou encerrá-las.
- **Produção** exigirá `wss://`, proxy com `TRUSTED_PROXIES` e PHP-FPM no lugar do servidor embutido.
- Os testes usaram só o Chromium. Safari e celulares reais não foram testados.

## 9. Decisões para aprovação

1. **DESG-10:** aprovada em 15/12/2026, com o `compose.games.yaml` no commit.
2. **Regra de inatividade:** 2 prazos seguidos ou 3 na partida. O `correio.md` pedia uma regra documentada, sem fixar números.
3. **Cartas não jogadas** continuam ocultas depois da mão. Manter?
4. **Antes de abrir ao público:**
   - incluir na Política de Privacidade o apelido, as jogadas, o cookie do convidado e a guarda de 30 dias;
   - definir a regra para menores de idade, já que o convidado entra sem informar a idade;
   - definir por quanto tempo guardar partidas entre jogadores com conta, hoje sem prazo.

   Os textos publicados não foram alterados.

## 10. Iniciar e parar

```bash
docker compose -f compose.games.yaml up -d --build
docker compose -f compose.games.yaml ps
docker compose -f compose.games.yaml down
```

Para desligar só a função, use **Administração > Mesas de jogos**. Os dados de teste foram apagados.

## Histórico preservado

# DESG-09 — Fundação da plataforma multiplayer de jogos

Data: 15/12/2026. Origem: novo `correio.md` (DESG-09), diferente do anterior (DESG-08.1). Trabalho só local: sem push, deploy, VPS ou serviço externo, e sem alteração nos arquivos Docker.

**Situação:** DESG-08.1 consolidada em commit. **DESG-09 aprovada e consolidada em commit local em 15/12/2026.**

## 1. DESG-08.1 consolidada (`1e2afa1`)

- O portal agora **gera o QR Code a partir do código copia e cola**. O envio de imagem saiu do painel, e os dois não podem mais divergir.
- Foi usada a `bacon/bacon-qr-code`, que o Fortify já instalava. Ela passou a constar no `composer.json`; nenhum pacote foi instalado ou atualizado.
- No navegador, o QR Code foi decodificado no painel e em `/apoie`, nas quatro larguras, e sempre devolveu o código salvo.
- O convite ao fim das partidas aparece no Truco, no jogo da velha e nos desafios matemáticos, não aparece durante o jogo e some com o apoio desativado. Forca, memória, caça-palavras e quizzes usam o mesmo componente e não foram jogados até o fim.
- Não há integração financeira antiga no código, nas rotas, nas tabelas nem no `.env`.
- O apoio ficou desativado e sem código.
- Já existia um commit local com o mesmo título (`32d7961`). Criei um segundo em vez de reescrever o histórico.

## 2. Motor compartilhado: `packages/games-core/`

| Pasta | Conteúdo |
|---|---|
| `core/` | Contratos, mesa com autoridade (`GameTable`) e geradores de números |
| `games/truco-gaucho/` | Regras, cartas, bot, mesa local, validação de partida salva e adaptação ao contrato |
| `transports/` | Contrato `GameTransport` |
| `tests/` | Regras, simulações, autoridade, replay, isolamento e independência |

- O motor do Truco foi **movido, não copiado**. No portal ficaram só o `localStorage`, os textos e a interface.
- O pacote não tem dependências. Um `tsconfig` próprio, sem DOM nem Node, impede o uso de recursos do navegador.
- Os dez contratos pedidos existem. `FORMATS` já descreve duplas e trios, mas o Truco só aceita o formato individual.

## 3. Segurança e autoridade

| Pedido | Como ficou |
|---|---|
| Validação e turnos | Toda entrada é conferida e limpa. Recusas têm motivo: `malformed`, `notYourTurn`, `illegal`, `stale`, `idReused` ou `matchOver`. |
| Sequência e repetição | Ações numeradas sem lacunas. Reenviar a mesma ação não tem efeito. |
| Estado e replay | Tudo é JSON. O registro reconstrói a partida em qualquer ponto, e registros alterados são recusados. |
| Eventos internos e públicos | O registro com a semente fica no servidor. Cada assento recebe só a própria visão e os eventos liberados. |
| Semente | 256 bits, com ChaCha20. A do gerador antigo, de 32 bits, poderia ser descoberta por tentativa a partir das próprias cartas. |
| Regulamentos | `truco-gaucho-1x1`, versão `2024.1`, gravado em cada partida. |

**Diferença intencional:** nas mesas com autoridade, as cartas não jogadas continuam ocultas depois da mão. Contra o computador, continuam aparecendo, como antes.

## 4. Validação

| Verificação | Resultado |
|---|---|
| Suíte PHP | 242 passaram, 2 ignorados (eram 243; os testes do envio de imagem saíram e entrou um do QR gerado) |
| JavaScript | 91 passaram (eram 74) |
| TypeScript (portal e pacote), PHPStan, Pint | Sem erros |
| Build do cliente e SSR | OK, SSR reiniciado |
| Motor antigo × novo | 300 partidas e 34.626 ações, nos três níveis: idênticas |
| Node.js | O pacote, copiado sozinho para outra pasta, joga uma partida inteira em um processo separado |
| Navegador: apoio (320, 390, 768 e 1440 px) | 50 verificações sem falha |
| Navegador: jogos e regressão (mesmas larguras) | 199 verificações válidas sem falha |

A regressão jogou 12 partidas completas de Truco (três níveis em quatro larguras) e abriu todas as ferramentas, os jogos e as páginas do clube. Outras quatro partidas, salvas antes da migração, abriram e foram até o fim. Quatro verificações extras falharam porque o script usou um endereço que não existe no portal (`/nossa-terra/ferramentas`); as rotas reais foram testadas em seguida.

O usuário e o código Pix de teste foram removidos. Ficaram os registros de auditoria, que não podem ser apagados.

## 5. Limitações

- Não há servidor, conexão, Redis, tabelas nem mesa online.
- Duplas e trios têm contratos, mas não regras. O estado do Truco ainda é para dois assentos.
- Prazos, presença e abandono são do futuro servidor, não do motor.
- Mudar regras exige nova versão do motor, e partidas em andamento precisam terminar na versão antiga.

## 6. Preparação da DESG-10

A arquitetura da mesa privada está em `docs/plataforma-jogos.md`, seção 13: papéis de Laravel, Node.js, WebSocket e Redis, convites, convidados, mensagens, reconexão, abandono e tabelas.

Decisões do responsável:

1. Prazos por jogada e para reconectar (sugestão: 60 s e 2 min) e se o abandono é derrota.
2. Manter ocultas as cartas não jogadas nas mesas online.
3. Tempo de guarda das partidas de convidados.
4. Incluir Node e Redis no `compose.yaml`, que é um arquivo particular.

## 7. Dependências PHP com alertas: atualizadas depois da DESG-09

O `composer audit` apontava 79 alertas em 16 pacotes. A pedido do responsável, em 15/12/2026, esses pacotes e as dependências deles foram atualizados, sem troca de versão principal. Só o `composer.lock` mudou.

- Principais: Laravel 13.36 → 13.46, Symfony 8.1 → 8.2, Guzzle 8.2 → 8.7, webauthn-lib 5.3.9 → 5.3.19.
- `composer audit`: **nenhum alerta**.
- Suíte PHP: 242 passaram, 2 ignorados. PHPStan e Pint sem erros.
- Navegador: login, 26 telas do painel e 28 páginas públicas em quatro larguras, sem falha.
- JavaScript: `vite` 8.3.2 → 8.4.4 e `ws` 8.22.0 → 8.23.2, com `npm audit fix`. Só o `package-lock.json` mudou. `npm audit`: **nenhum alerta**. Build, TypeScript, 91 testes JavaScript e 179 verificações no navegador sem falha.

## Histórico preservado

# DESG-08.1 — Simplificação do apoio voluntário (Pix estático do Mercado Pago)

Data: 15/12/2026. Origem: `correio.md` revisado, com duas seções. A segunda ("Simplificação") pede Pix estático **sem API** e prevalece sobre a primeira (API do Mercado Pago) onde divergem. Da primeira foram mantidos o texto ao visitante e a validação. Trabalho só local: sem commit, push, deploy ou VPS.

## 1. Resultado

- `/apoie` mostra um QR Code permanente e o código copia e cola. A pessoa escolhe o valor no app do banco, sem cadastro. A página informa que o portal não recebe a confirmação do pagamento.
- `/admin/apoios` (menu "Apoio por Pix", só administradores) configura a imagem, o código e a ativação.
- O apoio está **desativado** e sem Pix cadastrado. O passo a passo para ativar está em `docs/apoio-financeiro.md`.

## 2. Removido

- Toda a integração com a Efí e a do Mercado Pago por API, que estava pela metade no código e deixava 26 testes falhando.
- Cobranças, webhook, conciliação agendada, simulador, limites de requisição, `config/support.php` e variáveis `SUPPORT_*`, `EFI_*` e `MERCADOPAGO_*`.
- Valores sugeridos, página de cobrança e painel de contribuições e totais: sem API, o portal não conhece os pagamentos.
- Tabelas `support_contributions` e `support_payment_events`. Estavam vazias e só existiam no banco local. A migração foi desfeita e o arquivo apagado, porque nunca foi commitado. Nenhuma outra tabela foi alterada.

## 3. Decisões

| Tema | Decisão |
|---|---|
| Armazenamento | Três chaves em `portal_settings`, sem tabela nova. Elas não são enviadas às outras páginas do portal. |
| Imagem | PNG, JPG ou WebP até 1 MB, em disco privado, servida por `/apoie/qr-code`. Com o apoio desativado, só administradores a veem. |
| Código Pix | O painel confere o formato e a soma de verificação, e recusa código com valor definido, de uso único ou sem chave Pix (cobrança dinâmica). Mostra o nome do recebedor para conferência. |
| Troca de Pix | Mudar o código exige enviar a imagem nova, para o QR antigo não continuar levando à conta anterior. |
| Ativação | Só com código e imagem presentes. |
| Auditoria | Registra o que mudou e quem mudou, sem gravar a chave Pix. |
| Privacidade | Os dois parágrafos sobre o apoio na Política de Privacidade foram reescritos para o Pix estático. |

Os links no rodapé, no menu do celular e no fim das partidas continuam, e só aparecem com o apoio ativo.

## 4. Arquivos

- **Novos:** `app/Support/SupportPix.php`, `app/Support/PixCode.php`, `app/Http/Controllers/SupportController.php`, `app/Http/Controllers/Admin/SupportSettingsController.php`, `tests/Feature/SupportPageTest.php`.
- **Reescritos:** `resources/js/pages/portal/support/index.tsx`, `resources/js/pages/admin/support/index.tsx`, `docs/apoio-financeiro.md`.
- **Ajustados:** `HandleInertiaRequests.php`, `routes/web.php`, `routes/admin.php`, `admin-layout.tsx`, `support-nudge.tsx`, `legal-document.tsx`, `docs/planejamento-geral.md`, `docs/plataforma-jogos.md`.
- **De volta ao último commit:** `.env.example`, `bootstrap/app.php`, `AppServiceProvider.php` e `AddRobotsHeaders.php`.
- **`phpunit.xml`:** limite de memória dos testes em 512 MB. A suíte já usava 121 MB dos 128 MB sem os testes desta etapa e passou do limite.

## 5. Validação

| Verificação | Resultado |
|---|---|
| Suíte PHP | 243 passaram, 2 ignorados (18 testes do apoio) |
| Testes JavaScript | 74 passaram |
| TypeScript, PHPStan e Pint | Sem erros |
| Build do cliente e SSR | OK, SSR reiniciado |
| Navegador em 320, 390, 768 e 1440 px | 49 verificações sem falha, sem rolagem horizontal e sem erros no console |

No navegador foram conferidos: página desativada, erros do painel, envio e ativação, QR Code e cópia do código nas quatro larguras, links e desativação. O convite no fim das partidas não foi refeito no navegador nesta rodada; só a ausência dele durante o jogo.

A validação da segurança de webhooks, pedida na primeira seção, não se aplica: não há mais webhook. Um teste confirma que nenhuma rota desse tipo existe.

Os dados de teste foram removidos do banco local. Ficaram só os registros de auditoria, que não podem ser apagados.

## 6. Pendências do responsável

1. Gerar o Pix estático sem valor no Mercado Pago, de preferência com chave aleatória, porque a chave fica pública.
2. Cadastrar no painel e fazer um Pix real de valor baixo pelo QR Code e outro pelo copia e cola. **Nenhum código real do Mercado Pago foi testado**: usei o exemplo do manual do Banco Central.
3. Definir o tratamento fiscal com um contador.

DESG-08.1 aprovada em 15/12/2026 para commit local.

## Histórico preservado

# DESG-08.1 — Apoie o Desgarrados (apoio financeiro voluntário por Pix)

> **Substituído em 15/12/2026.** Esta versão (Efí, cobranças e webhook) foi removida antes de qualquer commit. Vale o relatório do Pix estático, acima.

Data: 14/12/2026. Origem: novo `correio.md` (DESG-08.1), diferente do anterior (DESG-08). Trabalho só local: sem push, sem deploy, sem VPS, sem credenciais reais e sem alteração nos arquivos Docker.

## 1. Consolidação da DESG-08

- Suíte PHP revisada antes do commit: 225 testes passaram e 2 foram ignorados.
- Commit local `400cc33` ("DESG-08: cadastro de jogadores e fundação do Clube de Jogos"), com o relatório da DESG-08 no `executed.md`. Ficaram de fora o `correio.md`, o `README.md` (seção Docker), o `Dockerfile.dev`, os `compose*.yaml` e o `setup-docker.sh`.
- **A DESG-08.1 não foi commitada**: aguarda a aprovação deste relatório.

## 2. Decisões

| Tema | Decisão |
|---|---|
| `/contribua` × `/apoie` | A `/contribua` é o envio de relatos para avaliação editorial e ficou **intacta**. O apoio financeiro ganhou rota própria, `/apoie`, e no painel um menu próprio, **"Apoios financeiros"** (grupo Administração), separado de "Relatos e moderação". |
| Página | Título e texto do correio, valores de R$ 5, 10, 20 e 50, "Outro valor" (R$ 2,00 a R$ 1.000,00, configurável) e o botão "Apoiar com Pix · R$ X". Sem cadastro, sem CPF, sem e-mail. Explica para onde vai o apoio e reforça que o portal continua gratuito. A identidade visual é a do portal (herói, cartões e cores existentes). |
| Acessos discretos | Link "Apoie o Desgarrados" no rodapé e no menu do celular, e uma linha ("Gostou de jogar? O Desgarrados é gratuito. Ajude a mantê-lo no ar") **só depois** do fim da partida, nos 8 jogos. Nada aparece durante a partida nem quando o apoio está desligado. Não há pop-up nem modal. |
| Gateway | Contrato `PixGateway` com duas implementações. **`EfiPixGateway`**: OAuth2 com mTLS, `PUT/GET /v2/cob/{txid}`, ambientes de homologação e produção. **`FakePixGateway`**: simulador local sem credenciais, que gera um BR Code impossível de pagar e é **recusado em produção**. |
| Confirmação | Só `ReconcileSupportContribution` confirma, e sempre **relê a cobrança na Efí**, conferindo txid, valor da cobrança, valor pago, quantidade de pagamentos e situação. O webhook, a consulta da página (no máximo a cada 15 s), o `support:reconcile` agendado a cada 5 min e o botão do painel chegam todos a esse caminho. O corpo do webhook só indica qual txid consultar. |
| Idempotência | Na criação, uma chave UUID por tentativa, gerada no navegador e guardada como hash único: repetir o envio devolve a mesma cobrança, e a mesma chave com outro valor é recusada. Na confirmação, cada `endToEndId` vira um `event_key` único em `support_payment_events` (transação com `lockForUpdate`). Contribuições confirmadas não são nem consultadas de novo. |
| Divergência | Pago com valor ou identificador diferente: situação **"Em análise"** (`review`). Nunca é confirmada automaticamente e fica fora dos totais. |
| Expiração | Cobrança de 30 min (`calendario.expiracao`). Fica "expirada" quando a Efí informa a remoção ou 2 min depois do vencimento. Um pagamento que chega depois (o dinheiro existe) ainda é confirmado. |
| Indisponibilidade | Rede, timeout, 429 e 5xx viram `PixGatewayUnavailable`. Na criação, a contribuição fica "Não gerado" e a mensagem diz que nenhum valor foi cobrado. No webhook, a resposta é 503 para a Efí reenviar. Na página e na conferência periódica, a tentativa se repete mais tarde. |
| Liga/desliga | `portal_settings.support_enabled`, alterado em `/admin/apoios` e auditado em `admin_audit_logs` (`support.enabled`/`support.disabled`). O painel não deixa ligar enquanto faltar configuração. **Em produção** também exige `EFI_ENVIRONMENT=producao` e `SUPPORT_PRODUCTION_AUTHORIZED=true`. Começa desligado. Desligar não abandona os Pix já gerados. |
| Credenciais | Só no `.env` do servidor (`config/support.php`). Nada vai para `portal_settings` (que vai ao navegador) nem para os logs. O token OAuth fica cifrado no cache. Os logs da Efí levam só rota, status e código de erro. |
| Privacidade | Não há nome, CPF, telefone nem endereço: os dados do pagador que a Efí manda (`infoPagador`, `gnExtras`) são ignorados, e o teste confirma que não ficam no banco. A página do Pix é `noindex` e acessível só por quem tem o identificador aleatório de 26 caracteres. Nenhum apoiador ou valor individual é publicado. A Política de Privacidade ganhou dois parágrafos factuais (dados do apoio e o papel da Efí). |
| Sem vantagens | O apoio não se liga a jogos, perfis, ranking ou campeonatos. Não há recorrência, créditos, apostas nem recompensas. Nenhum texto chama o apoio de doação dedutível ou isenta. |
| Padrões "Vetor" | O correio cita os padrões de segurança dos sistemas Vetor, que não estão neste repositório nem acessíveis daqui. Apliquei as práticas descritas acima e registrei a revisão como pendência. |

## 3. Arquitetura

```
/apoie (Inertia) ── POST /apoie ── CreateSupportContribution ── PixGateway::createCharge ── Efí PUT /v2/cob/{txid}
                                         │ (linha criada antes; falha → "failed")
/apoie/pix/{id} ── QR (SVG gerado no servidor com BaconQrCode) + Copia e Cola + contagem regressiva
      └─ GET …/situacao (a cada 5 s) ─┐
Efí → POST /webhooks/efi/pix/{segredo}[/pix] ─┤
support:reconcile (a cada 5 min) ─────────────┼─► ReconcileSupportContribution ── PixGateway::findCharge ── Efí GET /v2/cob/{txid}
/admin/apoios/{id}/consultar ─────────────────┘        └─ confirmed | review | expired (+ support_payment_events)
```

O webhook fica em `routes/webhooks.php`, registrado fora do grupo `web` (sem sessão, cookies ou CSRF). Ele é autenticado assim:

1. Segredo de 32 ou mais caracteres na URL, comparado com `hash_equals`.
2. Lista opcional de IPs.
3. Cabeçalho opcional de mTLS do proxy.
4. Releitura da cobrança na Efí, sempre.

## 4. Migration

`2026_12_14_200000_create_support_contributions_tables.php` (executada no banco local):

- `support_contributions`:
  - `public_id`: único, não sequencial.
  - `idempotency_key`: único.
  - `user_id`: opcional, com `nullOnDelete`.
  - `amount_cents`, `status`, `driver` e `environment`.
  - `txid`: único, a identificação da cobrança na Efí.
  - `gateway_location_id`, `pix_copy_paste` e `gateway_status`.
  - `paid_amount_cents`, `end_to_end_id` (único) e `review_reason`.
  - `expires_at`, `confirmed_at` e `checked_at`.
  - Timestamps e índices de situação e data.
- `support_payment_events`: `event_key` único, origem e resultado. Só aceita inclusão (o model impede alteração e exclusão).

## 5. Rotas

| Rota | Acesso |
|---|---|
| `GET /apoie` | Público |
| `POST /apoie` | Público, `throttle:support-charge` (6 a cada 10 min e 30 por dia, por IP) |
| `GET /apoie/pix/{public_id}` | Quem tem o link (`noindex`), `throttle:60,1` |
| `GET /apoie/pix/{public_id}/situacao` | JSON `no-store`, `throttle:support-status` (40 por min) |
| `POST /webhooks/efi/pix/{segredo}` e `…/{segredo}/pix` | Efí, `throttle:support-webhook` (120 por min), sem sessão |
| `GET /admin/apoios`, `GET /admin/apoios/{public_id}` | Administradores (`can:manage-users`) |
| `PUT /admin/apoios/configuracao` (`throttle:20,1`), `POST /admin/apoios/{public_id}/consultar` (`throttle:10,1`) | Administradores |

Comandos:

- `support:reconcile`: agendado a cada 5 minutos.
- `support:simulate`: só com o simulador e fora de produção; simula pagamento, divergência (`--paid`), remoção e indisponibilidade (`--down`/`--up`).

## 6. Arquivos

**Novos:**

- **Backend:**
  - `config/support.php` e `routes/webhooks.php`.
  - `app/Enums/SupportContributionStatus.php`.
  - `app/Models/SupportContribution.php` e `SupportPaymentEvent.php`.
  - `app/Services/Support/`: `PixGateway`, `PixCharge`, `EfiPixGateway`, `FakePixGateway`, `SupportAvailability`, `Money`, `PixGatewayError`, `PixGatewayUnavailable`.
  - `app/Actions/Support/`: `CreateSupportContribution` e `ReconcileSupportContribution`.
  - `app/Http/Controllers/Support/`: `SupportController` e `EfiWebhookController`.
  - `app/Http/Controllers/Admin/SupportContributionController.php` e `app/Http/Requests/Support/StoreSupportContributionRequest.php`.
  - `app/Console/Commands/ReconcileSupportContributions.php` e `SimulateSupportPayment.php`.
  - A migration da seção 4.
- **Frontend:**
  - `resources/js/pages/portal/support/index.tsx` e `charge.tsx`.
  - `resources/js/pages/admin/support/index.tsx` e `show.tsx`.
  - `resources/js/components/support-nudge.tsx` e `components/support/support-status.tsx`.
  - `resources/js/lib/support/amount.ts` e `attempt.ts`.
- **Testes:** `tests/Feature/SupportContributionsTest.php` (30 testes) e `tests/js/support.test.mjs` (4 testes).
- **Documentação:** `docs/apoio-financeiro.md` e `docs/planejamento-geral.md`.

**Alterados:**

- `bootstrap/app.php`: rotas de webhook, comandos e agendamento.
- `app/Providers/AppServiceProvider.php`: bindings do gateway e rate limiters.
- `app/Http/Middleware/HandleInertiaRequests.php`: prop `support.available`.
- `app/Http/Middleware/AddRobotsHeaders.php`: `apoie/pix/*` e `webhooks/*` como privados.
- `routes/web.php` e `routes/admin.php`.
- `resources/js/layouts/public-layout.tsx`: rodapé e menu do celular. O rodapé passou a quebrar a lista de links à direita, para não espremer a coluna da marca.
- `resources/js/layouts/admin-layout.tsx`: menu "Apoios financeiros".
- Os 7 componentes de jogos (forca, matemática, memória, quiz, jogo da velha, Truco e caça-palavras).
- `resources/js/pages/portal/legal-document.tsx`: Política de Privacidade.
- `docs/plataforma-jogos.md`: seção 12.
- `.env.example`: variáveis `SUPPORT_*` e `EFI_*`, vazias.

**Fora do commit:** o `.env` local recebeu `SUPPORT_PIX_DRIVER=fake`.

## 7. Planejamento futuro (não implementado)

- `docs/plataforma-jogos.md`, seção 12: a ordem fica multiplayer individual → duplas e trios → ranking e campeonatos → Canastra online → VPS dedicada quando a demanda justificar. Também registra as regras de que o apoio não compra vantagem, não há apostas e o patrocínio fica fora da mesa.
- `docs/planejamento-geral.md` (novo):
  - Redes sociais oficiais, criadas depois.
  - Automação de divulgação pelo n8n, com revisão humana e credenciais só no n8n.
  - Patrocínios regionais, com política editorial e decisão fiscal antes de implementar.
  - VPS dedicada, com critérios de decisão.

## 8. Homologação

| Verificação | Resultado |
|---|---|
| Suíte PHP completa | **255 passaram, 2 ignorados** (4.272 asserções). Antes eram 225 |
| Testes JavaScript (`npm run test:calculators`) | **78 passaram** (inclui `support.test.mjs`: conversão de "15,50", rejeição de formatos ambíguos, limites e contagem regressiva) |
| TypeScript (`tsc --noEmit`) | Sem erros |
| PHPStan nível 7 | Sem erros |
| Pint | 231 arquivos OK |
| Build cliente e SSR | OK; SSR reiniciado |
| Playwright 320/390/768/1440 | **79 verificações sem falha na rodada final**, sem rolagem horizontal e sem erros no console |

**Cenários simulados** (PHPUnit com a API da Efí falsificada na camada HTTP, ou seja, a classe real `EfiPixGateway` roda: OAuth com Basic, `PUT` com `valor.original`, `chave` e `expiracao`, `GET` de conferência):

- **Pendente:** a cobrança é criada como visitante (sem `user_id`) e como jogador autenticado (com `user_id`). QR e Copia e Cola são exibidos, o txid não vai à página e nenhuma credencial aparece no HTML.
- **Confirmado:** o webhook confirma depois da releitura. O corpo do webhook alegava R$ 999,00 e foi ignorado; valeu o valor da Efí. Os dados do pagador não ficam no banco.
- **Expirado:** fica pendente dentro da tolerância e expira depois dela. A cobrança removida pela Efí também expira. Um pagamento tardio é confirmado.
- **Duplicado:** três webhooks iguais geram uma única confirmação, um evento e um único `GET`. A mesma tentativa enviada duas vezes cria uma única cobrança; a mesma tentativa com outro valor é recusada.
- **Divergência:** valor pago diferente, valor da cobrança diferente e txid do pagamento diferente terminam todos "Em análise", fora dos totais.
- **Webhook inválido:** segredo errado, segredo não configurado, IP fora da lista e cabeçalho mTLS ausente ou `FAILED` recebem 401, sem nenhuma chamada à Efí. Um webhook "forjado" com o segredo certo para uma cobrança não paga não confirma nada. O teste de cadastro da Efí e txids desconhecidos ou malformados recebem 200 e são ignorados.
- **Indisponibilidade da Efí:**
  - Na criação, 503, recusa 4xx e timeout de rede terminam em "Não gerado", com mensagem.
  - No webhook, a resposta é 503 e a confirmação vem na reentrega.
  - Na consulta de situação, a página continua aguardando.
  - No `support:reconcile`, o código de saída é de falha.
- **Rate limit:** a 7ª cobrança em 10 minutos é recusada com mensagem amigável. Na homologação ele bloqueou o próprio roteiro E2E, que foi rodado de novo depois de limpar o cache local.
- **Painel:**
  - Totais, quantidade, média e pendentes do período, com filtros de período e situação e validação de data.
  - Detalhe com txid e endToEndId.
  - `PUT`/`PATCH`/`DELETE` em `/admin/apoios/{id}` retornam 405, e "Consultar" não muda nada se a Efí diz que não foi pago.
  - Editor recebe 403, jogador é redirecionado e visitante vai para o login.
  - Ligar com configuração faltando é recusado; ligar e desligar ficam auditados.
- **Produção:** com homologação e sem autorização há 2 bloqueios; com produção e autorização fica disponível; o simulador em produção continua bloqueado.
- **Jogos gratuitos:** `/jogos` e os 8 jogos respondem 200 para visitante, com o apoio ligado e desligado.

**Playwright** (simulador local; os pagamentos foram simulados com `support:simulate` enquanto a página estava aberta):

- **Desligado:** `/apoie` mostra "Em preparação", sem botão e sem link no rodapé.
- **Painel:** o admin liga o apoio no painel.
- **`/apoie` nas 4 larguras:** as 5 opções e o link no rodapé aparecem. "Outro valor" com R$ 1,00 é bloqueado e R$ 15,50 aparece no botão. O link aparece no menu do celular.
- **Visitante:**
  - Gera um Pix de R$ 20 sem cadastro, com QR, Copia e Cola, aviso de ambiente de testes, `noindex` e o botão copiar.
  - **A confirmação aparece sozinha** depois do pagamento simulado, e a página volta ao topo.
- **Jogador conectado:** gera um Pix de R$ 5. A cobrança removida aparece como "Este Pix expirou".
- **Valor divergente:** a página mostra "Pagamento em conferência".
- **Efí fora do ar:** a mensagem "Nenhum valor foi cobrado" aparece e nenhum Pix é exibido.
- **Jogo da velha (390 e 1440):** sem convite durante a partida e com o convite discreto no fim.
- **Painel nas 4 larguras:** o total conta só o confirmado (R$ 20,00, 1 contribuição). O detalhe "Em análise" mostra o motivo e não tem campos editáveis. O admin desliga o apoio no fim.

Ajustes feitos a partir das capturas:

- O rodapé em 1440 espremia a coluna da marca depois do link novo.
- O "Outro valor" quebrava em 320 px.
- Havia dois anéis de foco no campo de valor.
- O texto do botão quebrava em 320 px.
- A página do Pix não rolava até a confirmação.

**Capturas** (scratchpad desta sessão, volátil), em `/tmp/claude-1000/s/879814816947/scratchpad/e2e/shots/`:

- `apoie-320.png`, `apoie-390.png`, `apoie-768.png`, `apoie-1440.png`, `apoie-outro-valor-390.png`, `apoie-desabilitado-390.png` e `apoie-efi-indisponivel-390.png`.
- `menu-celular-390.png`.
- `pix-pendente-320.png`, `pix-pendente-390.png`, `pix-pendente-768.png` e `pix-pendente-1440.png`.
- `pix-confirmado-390.png`, `pix-confirmado-1440.png`, `pix-expirado-768.png` e `pix-em-analise-390.png`.
- `jogo-fim-apoio-390.png` e `jogo-fim-apoio-1440.png`.
- `admin-apoios-320.png`, `admin-apoios-390.png`, `admin-apoios-768.png`, `admin-apoios-1440.png`, `admin-apoios-habilitado-1440.png` e `admin-apoio-detalhe-1440.png`.

O roteiro é `/tmp/claude-1000/s/879814816947/scratchpad/e2e/e2e.mjs`.

Ao final, o banco local foi limpo:

- O admin e o jogador temporários foram removidos com query direta.
- As contribuições de teste foram apagadas.
- O apoio ficou desligado (`support_enabled = 0`).
- As 6 entradas `support.enabled`/`support.disabled` da auditoria foram mantidas, porque a tabela só aceita inclusão.

## 9. Limitações

- **Nada foi testado contra a Efí real** (nem homologação), por falta de credenciais, que o correio vedou nesta etapa. A integração segue a documentação da API Pix da Efí e foi validada com respostas simuladas. A homologação real é o passo 6 de `docs/apoio-financeiro.md`.
- **Devoluções de Pix e MED não são processadas.** Um apoio confirmado e depois devolvido continua "Confirmado" no painel.
- O painel mostra valores brutos (sem a tarifa da Efí) e ainda não exporta CSV.
- **O `compose.yaml` local não tem serviço de agendador.** O `support:reconcile` só roda com `schedule:run`. Na VPS é preciso confirmar o cron (`* * * * * php artisan schedule:run`). Não mexi nos arquivos Docker.
- Um apoio feito por conta depois excluída aparece como "Sem conta", igual a um visitante.
- O contexto HTTP da rede local não permite `navigator.clipboard`; o botão copiar cai no método de seleção. Em HTTPS usa a API normal.

## 10. Pendências de decisão humana

Detalhadas em `docs/apoio-financeiro.md`, seção 7:

1. Titularidade da conta Efí (PF ou PJ).
2. Natureza fiscal do recebimento (doação com possível ITCD, rendimento ou receita), definida com um contador.
3. Recibos ou notas.
4. Prazo de guarda e exportação dos registros.
5. Tarifas.
6. Cláusula do apoio nos Termos de Uso.
7. Procedimento para devoluções e MED.
8. Quem confere os pagamentos "Em análise".
9. Revisão contra os padrões de segurança dos sistemas Vetor.
10. Autorização formal para ligar em produção (`SUPPORT_PRODUCTION_AUTHORIZED`), junto com a configuração da Efí e do webhook (mTLS no nginx ou IPs liberados).


## Histórico preservado

# DESG-08 — Cadastro de jogadores e fundação da comunidade de jogos

Data: 14/12/2026. Origem: o novo `correio.md` (DESG-08), diferente do anterior. O trabalho foi todo local: sem push, sem deploy, sem acesso à VPS e sem alteração nos arquivos Docker.

## 1. Consolidação

- A DESG-07.1 já estava commitada localmente (`2227f6a`, "DESG-07.1: regras do MTG no motor do Truco Gaúcho"), sem o `correio.md`, o `README.md` e os arquivos Docker. Não houve commit novo nesta etapa.
- **A DESG-08 ainda não foi commitada**: aguarda a aprovação deste relatório. O commit vai deixar de fora o `correio.md`, o `README.md`, o `Dockerfile.dev`, os `compose*.yaml` e o `setup-docker.sh`.
- Antes de começar, a suíte PHP passava com 197 testes e 2 ignorados.

## 2. Arquitetura implementada

**Ponto de partida.** O projeto já usava Laravel 13 com Fortify (login, recuperação de senha, verificação de e-mail, 2FA e passkeys), um `users` com `role` (`admin`, `editor`, `user`) e `is_active`, e as gates `access-admin` e `manage-users`. O cadastro público estava desligado. Tudo isso foi aproveitado: não há um segundo sistema de autenticação.

| Tema | Decisão |
|---|---|
| Jogador × equipe | Papel novo `player` em `UserRole`. `canAccessAdmin()` continua restrito a `admin` e `editor`. Um middleware (`players-out-of-admin`) roda antes do `can:access-admin`: um GET de jogador em `/admin*` volta para `/clube/perfil` (por exemplo, o redirecionamento padrão do Fortify), e os demais métodos recebem **403**. As páginas `/settings/*`, que usam o layout do painel, levam o jogador para `/clube/conta`. A tela "Usuários e permissões" não lista nem edita jogadores e não aceita o papel `player` (política, Form Request e filtro). |
| Perfil | Tabela `player_profiles`, ligada à conta (1:1) e sem nada específico do Truco. O apelido é único por **chave** (minúsculas, sem `. _ -`), então "Joao.Silva" e "joaosilva" colidem. Formato: de 3 a 20 caracteres ASCII, com separadores só entre letras ou números. Há uma lista de reservados (admin, moderador, suporte, desgarrados, computador, bot, convidado…), incluindo fragmentos como "superadmin". |
| Cadastro | `/clube/cadastro` usa um controller próprio (`RegistrationController` com `RegisterPlayerRequest` e a action `RegisterPlayer`) sobre o mesmo guard `web`. O `/register` do Fortify continua respondendo 404. |
| Enumeração de contas | **Cadastro:** a resposta é idêntica para um e-mail novo e para um já cadastrado ("Confira seu e-mail"), e ninguém fica logado. Uma conta nova recebe o link de verificação; o dono de um e-mail já cadastrado recebe um aviso de tentativa de cadastro, limitado a 3 por dia. **Recuperação de senha:** uma mensagem genérica sempre, mesmo quando o e-mail não existe ou o broker limita os envios (respostas do Fortify sobrescritas). **Login:** a mesma mensagem para e-mail inexistente, senha errada e conta suspensa. |
| Rate limiting | Cadastro: 20 por hora por IP. Esse limite conta todas as tentativas, inclusive as com erro de digitação, por isso é só por IP. "Esqueci a senha": 5 a cada 15 minutos por IP e 3 por hora por e-mail. A rota do Fortify não tinha limite, e o throttle foi adicionado ao `password.email`. Login: 5 por minuto (já existia). Verificação de e-mail: 6 por minuto (Fortify). Perfil, conta e senha também têm throttle. |
| Verificação de e-mail | A área `/clube/perfil` e `/clube/conta` exige e-mail verificado. Uma resposta própria de verificação leva o jogador ao perfil e mantém o comportamento da equipe. Se o link for aberto sem sessão, o fluxo segue depois do login. Trocar o e-mail anula a verificação e envia um link novo. |
| Login | Uma `LoginResponse` própria leva o jogador ao perfil e ignora um endereço "pretendido" do `/admin`. A equipe continua indo para `/admin`. |
| Suspensão | Usa o `is_active` existente. A ação `ChangePlayerStatus` suspende ou reativa, encerra todas as sessões e registra quem fez e por quê. O `EnsureAccountIsActive` já desconectava uma sessão ativa. |
| Auditoria | A tabela `admin_audit_logs` (ator, ação, assunto, propriedades, IP) só aceita inclusão: o model impede alteração e exclusão. Ações registradas: `player.suspended`, `player.reactivated` e `player.self_deleted` (esta sem dados pessoais). |
| Última atividade | `users.last_seen_at`, gravado no máximo a cada 5 minutos por uma query direta (sem eventos e sem mexer no `updated_at`). Só a administração vê. |
| Exclusão da conta | Pede a senha. Apaga a conta, o perfil, as sessões e os tokens de redefinição, e o apelido fica livre. Na auditoria fica só "conta #id excluída pelo titular". Quando houver histórico de partidas, a exclusão deve **anonimizar** o perfil em vez de apagar (registrado em `docs/plataforma-jogos.md`, 4.2). |
| Privacidade | Página pública `/clube/jogadores/{apelido}` (`noindex`): mostra só o apelido, o mês de ingresso e, se a pessoa permitir, UF e município. Duas preferências: "Perfil público visível" (padrão: ligado) e "Mostrar UF e município" (padrão: desligado). A página só existe para contas ativas e verificadas. |
| Política de Privacidade | Ganhou um parágrafo factual descrevendo os dados das contas do Clube, no mesmo tom do documento existente. |

## 3. Migrations

- `2026_12_14_100000_create_player_profiles_and_admin_audit_logs.php`:
  - Em `users`: coluna `last_seen_at`.
  - `player_profiles`:
    - `user_id` único, com cascade.
    - `nickname`.
    - `nickname_key` único.
    - `state_code`.
    - `municipality_code`, com FK para `territorial_units` e `nullOnDelete`.
    - `show_location`, `is_public`, `terms_accepted_at`.
    - Índice em (UF, município).
  - `admin_audit_logs`, com índices por assunto e por ação.
- Nenhuma tabela de partidas, ranking, salas ou campeonatos foi criada.
- Executada no banco local. A sincronização do IBGE do próprio projeto (`campeira:sync ibge_locations`) também foi executada localmente, porque a tabela de municípios estava vazia: 27 UFs e 5.571 municípios.

## 4. Rotas

| Rota | Acesso |
|---|---|
| `GET/POST /clube/cadastro`, `GET /clube/cadastro/confira-seu-email` | Visitante (POST com `throttle:player-registration`) |
| `GET /clube` | Leva o jogador ao perfil; os demais vão para `/jogos#clube` |
| `GET /clube/jogadores/{apelido}` | Público, com `throttle:60,1` |
| `GET/PATCH /clube/perfil`, `GET/PATCH/DELETE /clube/conta`, `PUT /clube/conta/senha` | `auth` + `verified` + `player` |
| `GET /admin/jogadores`, `GET /admin/jogadores/{id}`, `POST …/suspender`, `POST …/reativar` | Administradores (`can:manage-users` e política `PlayerProfilePolicy`). Editores recebem 403 |
| `/dashboard` | Equipe vai para `/admin`, jogador vai para `/clube/perfil` |

## 5. Arquivos

**Novos (backend):**
- Actions: `app/Actions/Players/{RegisterPlayer,ChangePlayerStatus,DeletePlayerAccount}.php`.
- Controllers: `app/Http/Controllers/Club/{Registration,PlayerProfile,PlayerAccount,PublicPlayer}Controller.php` e `Admin/PlayerController.php`.
- Form Requests: `app/Http/Requests/Club/*` (5 arquivos) e `Admin/ChangePlayerStatusRequest.php`.
- Middleware: `EnsurePlayer`, `KeepPlayersOutOfAdmin`, `RedirectPlayersToClub` e `TrackLastSeen`.
- Respostas do Fortify: `app/Http/Responses/{LoginResponse,VerifyEmailResponse,PasswordResetLinkResponse}.php`.
- Models: `PlayerProfile` e `AdminAuditLog`.
- Domínio: `PlayerProfilePolicy`, `Rules/PlayerNickname`, `Services/AdminAudit`, `Support/{Nickname,BrazilianStates}` e a notificação `RegistrationAttemptForExistingAccount`.
- Rotas e banco: `routes/club.php`, a migration e `PlayerProfileFactory`.

**Novos (frontend):**
- Páginas: `pages/auth/{register,registered}.tsx`, `pages/portal/club/{profile,account,player}.tsx` e `pages/admin/players/{index,show}.tsx`.
- Componentes: `components/club/{club-shell,club-access,player-avatar,player-status}.tsx`.
- Helper: `lib/club/nickname.ts`.

**Alterados:**
- Backend:
  - `UserRole`, `User`, `UserPolicy` e `UserController`.
  - `Store/UpdateUserRequest` (não aceitam mais o papel `player`).
  - `HandleInertiaRequests` (compartilha `auth.player.nickname`).
  - `AppServiceProvider`, `FortifyServiceProvider`, `bootstrap/app.php`.
  - Rotas: `routes/{web,admin,settings}.php`. Factory: `UserFactory::player()`.
- Frontend:
  - Layout de entrada com texto neutro ("Clube Desgarrados e redação") e login com "Criar conta".
  - Tela de verificação traduzida.
  - Área do Clube em `/jogos` (`feature-directory.tsx`).
  - Item "Jogadores" no menu do painel e o parágrafo novo da Política de Privacidade.
  - Tipos em `types/auth.ts`.
- Documentação: `docs/plataforma-jogos.md`.

**Interface pública.** Em `/jogos` há um quadro discreto, "Clube Desgarrados", com "Jogar agora" (Truco) em destaque e "Entrar" e "Criar conta" ao lado. Para o jogador logado, aparecem "Meu perfil" e o apelido. Nenhum modal abre sozinho, e as partidas contra o computador nunca pedem login. A área do jogador usa o layout público do portal, com abas Perfil, Conta e segurança, Jogar agora e Sair. Não há estatísticas nem funções "em breve".

## 6. Testes

| Verificação | Resultado |
|---|---|
| PHP (suíte completa) | **225 aprovados, 2 ignorados** (197 + 28 novos, em `GamesClubRegistrationTest` e `GamesClubPlayersTest`). Os testes novos rodaram 3 vezes, sem instabilidade |
| JavaScript (`node --test`) | **74/74** (71 + 3 novos em `tests/js/club.test.mjs`) |
| TypeScript, PHPStan nível 7 e Pint | Sem erros |
| Build cliente e SSR | Sem erros; `ssr` reiniciado |
| Playwright (320, 390, 768 e 1440 px) | **54/54** |

**O que os testes PHP cobrem:**
- Cadastro e conta:
  - Cadastro cria um jogador não verificado com perfil.
  - Resposta idêntica para e-mail existente, com aviso ao dono limitado a 3.
  - Campos obrigatórios e termos.
  - Apelido duplicado ignorando maiúsculas e separadores, apelido reservado e formatos inválidos.
  - Rate limit do cadastro.
- Verificação, login e senha:
  - Verificação, inclusive com o link aberto sem sessão.
  - Mensagens de login idênticas, também para conta suspensa.
  - Endereço `/admin` pretendido é ignorado no login do jogador.
  - Mensagem genérica e rate limit na recuperação de senha, e redefinição pelo token.
- Perfil e conta:
  - Edição do perfil com UF e município (município de outra UF é recusado).
  - Perfil público sem nome, e-mail nem id, respeitando as preferências, e 404 para conta suspensa ou não verificada.
  - Troca de e-mail com nova verificação.
  - Troca de senha exige a senha atual e encerra as outras sessões.
  - Exclusão da conta sem dados pessoais na auditoria.
- Acesso e administração:
  - Jogador bloqueado em todas as rotas administrativas, no `/dashboard` e no `/settings`; equipe fora da área do Clube.
  - Sessão de conta suspensa é derrubada.
  - `last_seen_at` com resolução de 5 minutos.
  - Admin: lista, busca (inclusive `%` literal), filtros, suspensão e reativação com auditoria imutável.
  - Editor recebe 403; conta da equipe não é alcançável por `/admin/jogadores`; a tela de usuários não lista nem promove jogadores.
- Portal: Truco e `/jogos` sem autenticação.

**O que o Playwright validou:**
- Jogos e Truco:
  - Área do Clube em `/jogos` sem modal (o único diálogo é o aviso de cookies, que já existia).
  - Truco abre sem autenticação.
- Cadastro e verificação:
  - Dica de formato ao digitar o apelido.
  - Apelido reservado e apelido duplicado (em maiúsculas, de outro navegador) recusados.
  - Tela "Confira seu e-mail".
  - Usuário não verificado vai para `/email/verify`.
  - O link de verificação foi lido do `storage/logs/laravel.log`: `MAIL_MAILER=log`, nenhum e-mail real enviado.
- Perfil e conta:
  - Perfil com RS e Santa Maria e a prévia ao vivo.
  - Perfil público sem nome nem e-mail no HTML, visto como visitante.
  - Senha atual errada recusada.
- Acessos:
  - Jogador em `/admin/jogadores` volta ao perfil, e um POST administrativo devolve 403.
  - Mensagem genérica no "esqueci a senha".
- Administração:
  - Busca, suspensão com motivo no histórico, login do suspenso recusado e reativação.
- Layout e portal:
  - Sem rolagem horizontal em `/jogos`, cadastro, login, perfil, conta e admin "Jogadores" nas 4 larguras.
  - O admin usa cartões abaixo de 1024 px e tabela acima.
  - Portal (`/`, `/ferramentas`, Truco, Privacidade e `/contribua`) respondendo 200.
  - Nenhum erro de JavaScript.

O Playwright pegou um problema real: em 768 px, com a barra lateral do painel, a tabela de jogadores e os filtros ficavam espremidos. Foi corrigido com os cartões até 1024 px e os filtros em duas colunas.

**Capturas:** em `/tmp/claude-1000/s/409354129924/scratchpad/pw/`, por exemplo `390-jogos-visitante.png`, `390-perfil.png`, `390-perfil-publico.png`, `1440-cadastro.png`, `768-admin-jogadores.png` e `1440-admin-jogador-suspenso.png`. O roteiro é `club.mjs`, na mesma pasta.

**Dados de teste.** A conta de administrador temporária e as contas de jogador do E2E foram removidas do banco local no fim. O banco voltou a ficar sem usuários, como estava, e mantém os municípios do IBGE.

## 7. Decisões técnicas

1. **Papel `player` em vez de reaproveitar `user`.** O papel `user` já existia como conta da equipe sem acesso ao painel. Um papel próprio deixa a separação explícita nas políticas e nas consultas.
2. **Cadastro fora do Fortify.** O `RegisteredUserController` do Fortify sempre loga o usuário criado, o que torna impossível responder igual para um e-mail novo e um já cadastrado. O resto do Fortify continua em uso.
3. **Apelido no perfil, não em `users.username`.** O `username` continua sendo da equipe. O perfil é a entidade à qual ranking e partidas vão se ligar.
4. **Sem migrations antecipadas.** Partidas, ranking, salas, convidados e campeonatos estão só no documento de arquitetura.
5. **Termos.** Fica gravado `terms_accepted_at`. Os Termos de Uso e a Política de Privacidade não têm versionamento no projeto (diferente dos Termos de envio), então não há versão para referenciar.

## 8. Limitações

- **Troca de e-mail:** ao tentar usar um e-mail já cadastrado em `/clube/conta`, aparece a mensagem de "já em uso". É uma enumeração só para quem está logado e sujeita a throttle. Para eliminá-la, seria preciso confirmar o e-mail novo antes de aplicar a troca.
- **Suspensão:** a conta suspensa vê só a mensagem genérica de login. Não há aviso por e-mail ao jogador.
- **Proteção da conta:** não há 2FA nem passkeys para jogadores. As telas existentes ficam no layout do painel, que os jogadores não acessam.
- **Avatar:** só as iniciais, sem upload de imagem.
- **Moderação de apelido:** só a lista de reservados. Não há filtro de palavrões nem denúncia.
- **Retenção de dados (decisão humana):** a Política de Privacidade já diz que os prazos não estão definidos. O Marco Civil (art. 15) obriga provedores de aplicação a guardar registros de acesso por 6 meses. Hoje esses registros dependem dos logs da hospedagem: a aplicação não mantém um registro próprio de IP e horário de login. Também é preciso decidir se o jogo online vai pedir idade (ECA Digital, Lei 15.211/2025), já que jogos tendem a atrair adolescentes.

## 9. Preparação para a DESG-09

- `player_profiles.id` é o ponto de ligação de partidas, ratings, conquistas, amigos e inscrições em campeonatos.
- `admin_audit_logs` já serve para a moderação futura (denúncias e troca forçada de apelido).
- Quando surgir a primeira tabela de partidas, `DeletePlayerAccount` deve passar a anonimizar o perfil, e não a apagá-lo.
- O ranking ignora o `localStorage`: só partidas no servidor contam.
- A sequência sugerida está em `docs/plataforma-jogos.md`, seção 11:
  - Fase 1: pacote `games-core` e `Seat` generalizado para 2×2 e 3×3.
  - Fase 2: mesa online privada com convidados.

DESG-08 aprovada e commitada em `400cc33` (14/12/2026).

## Histórico preservado

# DESG-07.1 — Regras do MTG aplicadas ao motor do Truco

Data: 14/12/2026. Origem: a aprovação do usuário depois da DESG-07 ("pode commitar a DESG-07 e seguir as sugestões do MTG"). Na mesma etapa, o usuário escolheu a "rodada de cantos" para o D1. O `correio.md` não mudou desde a DESG-07.

Não houve push, deploy, acesso à VPS nem alteração no Docker.

## 1. Consolidação da DESG-07

Commit local `50c44a4` ("DESG-07: homologação do Truco Gaúcho e proposta da plataforma de jogos"). Ficaram de fora o `correio.md`, o `README.md` e os arquivos Docker.

## 2. Divergências

Antes de mexer no motor, o PDF do regulamento (cópia do Wayback) foi relido na íntegra (art. 23), para conferir os trechos exatos.

| # | Decisão | Implementação |
|---|---|---|
| D1 | **Aplicada, com a rodada de cantos (escolha do usuário).** O regulamento diz que o primeiro envido vem "antes de jogar-se a primeira carta", e depois só como revide. Também diz que a falta envido se canta "ao iniciar a volta". Cada mão agora abre com uma rodada de cantos: o mão pede envido, canta flor, diz "passo" ou vai ao baralho; depois o pé faz o mesmo. Um canto encerra a rodada: resolve-se o pedido e o mão joga primeiro. Fora da rodada, o primeiro envido só vale antes da primeira carta da mão (o mão antes de jogar, ou o pé respondendo a um truco: "o envido está primeiro"). Depois da primeira carta, não há envido novo. Na rodada não se pede truco nem se joga carta. "Passo" não conta como fala para o "passar as cartas" (D4) | `types.ts`: ação `passo`, evento `passed` e campo `hand.canto`, também na visão. `engine.ts`: `legalActions` da rodada, `endCanto` e `canCallEnvido` restrito a antes da primeira carta. `bot.ts`: decide o envido na rodada e diz "passo" quando não canta. `text.ts`: "Passo" e "Você: passo." `storage.ts`: partidas salvas antes da rodada carregam com a rodada encerrada; um `canto` inválido é descartado. Mesa: botão "Passo" e status "Rodada de cantos: peça envido, cante flor ou diga passo." |
| D2 | **Aplicada.** No envido sem par, entre mãos só de figuras, o rei ganha do cavalo e o cavalo ganha da sota. O ás (1) já vencia qualquer figura | `cards.ts`: `envidoTiebreak`. `engine.ts`: `settleEnvido` desempata por ele e, persistindo o empate, ganha o mão |
| D3 | **Encerrada sem mudança.** Na testa (1×1), a "contraflor e o resto" vale 6 tentos, o mesmo que a contraflor (art. 23, XIII d/e). As penalidades de flor não se aplicam, porque o motor verifica a flor | Só documentação |
| D4 | **Aplicada.** "Passar as cartas" sem ter jogado carta e sem ter falado na mão (art. 23, VIII a) entrega 2 tentos (envido + truco), ou 4 (flor + truco) se o adversário tiver flor ainda não cantada. Com o envido já resolvido, entra só o truco. Nos demais casos, continua valendo o valor da mão | `engine.ts`: `foldValue` |
| D5 | **Aplicada.** O placar para no alvo. O evento da mão guarda o valor ganho, que aparece no histórico | `engine.ts`: `score()` usa `Math.min(target, …)` |
| D6 | **Adiada** para a plataforma multiplayer, como regulamento versionado | `docs/plataforma-jogos.md`, seção 9 |

Os textos foram atualizados conforme as regras novas:
- A seção "Regras adotadas" da página (`content.ts`).
- O resumo "Como jogar" da mesa.
- A homologação e as fases do motor em `docs/truco-gaucho.md`.

## 3. Arquivos modificados

- **Lógica:** `resources/js/lib/truco/{types,cards,engine,bot,text,storage}.ts`.
- **Interface:**
  - `resources/js/components/features/games/truco/truco-game.tsx`: botão "Passo", status da rodada e resumo.
  - `resources/js/lib/features/content.ts`.
- **Testes:** `tests/js/truco.test.mjs`, com 7 testes novos:
  - Passar as cartas.
  - Placar limitado ao alvo.
  - Desempate das figuras.
  - Rodada de cantos: ordem, ações e "passo" sem contar como fala.
  - Envido do pé na rodada.
  - Envido só antes da primeira carta.
  - Migração de partidas salvas.
  - O helper `rig` pula a rodada por padrão, para os testes antigos continuarem focados no que testam.
- **Documentação:** `docs/truco-gaucho.md`.

## 4. Testes

| Verificação | Resultado |
|---|---|
| PHP (suíte completa) | 197 aprovados, 2 ignorados |
| JS | **71/71** (64 da DESG-07 + 7 novos). As 18 simulações bot × bot e os testes de força dos níveis passam com a rodada de cantos |
| TypeScript, PHPStan nível 7 e Pint | Sem erros |
| Build cliente e SSR | Sem erros; `ssr` reiniciado |
| Playwright | **42/42**. O vencedor termina com exatamente 12 pontos. A rodada de cantos apareceu nos três níveis. Resultados: fácil 12×8, médio 9×12 (só teclado), difícil 10×12 |

O roteiro do Playwright foi ajustado para responder à rodada de cantos e aos pedidos iniciais do computador.

Captura da rodada de cantos: `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-390x844-canto.png`.

## 5. Limitações

- **Um clique a mais por mão.** A rodada de cantos acrescenta um "Passo" por mão para quem não canta. Foi a opção escolhida.
- **Truco na rodada.** Na rodada de cantos não se pede truco; ele fica disponível logo depois, antes da primeira carta.
- **Partidas salvas.** Uma partida salva no meio da primeira vaza, antes desta etapa, continua sem a rodada até a próxima mão.

## 6. Próximo passo

Aguardar aprovação para commitar a DESG-07.1.

## Histórico preservado

# DESG-07 — Homologação do Truco Gaúcho e preparação da plataforma de jogos

Data: 14/12/2026. Ambiente: desenvolvimento local, nos containers Docker do projeto (`desgarrados-app`: PHP 8.4 e Node 22). `correio.md` SHA-256: `5f3a8b27c09df2dcd8624dcd20c38e70ac72e07da35079f7108b08afbfdc78d3`. Ele é diferente do anterior (DESG-06, `8608538…`), por isso a etapa foi executada.

Não houve push, deploy, acesso à VPS nem alteração na infraestrutura externa. **Nada foi commitado nesta etapa**: a consolidação da DESG-07 aguarda aprovação, como pede o correio.

## 1. Consolidação da DESG-06

- **Já estava consolidada.** A DESG-06 já estava no commit local `49131d0` ("DESG-06: Truco Gaúcho individual contra o computador"): 20 arquivos, com o `executed.md` e sem o `correio.md`.
- **Revisão do diff.** O diff e os arquivos do commit foram revisados. Ele contém apenas o motor, o bot, o transporte, a persistência, a mesa, a integração ao catálogo, o SEO e os testes, sem nada do ambiente Docker. Não havia nada pendente da DESG-06 para commitar.
- **Arquivos não tocados.** Continuam fora de qualquer commit, sem alteração nesta etapa:
  - O `README.md` (seção Docker).
  - Os não versionados `Dockerfile.dev`, `compose.yaml`, `compose.lan.yaml` e `setup-docker.sh`.

## 2. Homologação das regras

A comparação completa, regra a regra, está em `docs/truco-gaucho.md`, seção 1.1.

**Referência oficial.** É o Regulamento de Esportes Campeiros do MTG/RS, atualizado em 06/04/2024, Seção II, "Jogo de Truco Cego", arts. 14 a 23.

**O que conforma.** Ficaram conformes:
- Baralho e hierarquia (espadão, bastião, 7 de espadas, 7 de ouros…).
- Todas as regras de parda, inclusive quem sai depois dela.
- Mão e empates.
- Truco, retruco e vale-quatro, com os valores de recusa e o "quero" obrigatório no aumento.
- Valores do envido, do real envido e da falta envido (ao ponteiro), com as recusas de revide (E+RE+FE recusado = 5).
- Envido antes do truco.
- Flor 3, contraflor 6 e "me achico" 4.
- Fim imediato ao atingir o alvo.

**Contexto importante.** O campeonato oficial do MTG é **só em trios, em 24 tentos** ("malos" e "buenos"), em melhor de três partidas. Não existe regulamento oficial gaúcho para 1×1 nem para duplas, então o jogo do portal é uma adaptação. O Truco de Amostra (art. 24) e as regras paulistas e mineiras (mão de onze, truco de 1 para 3) não foram misturados.

**Divergências.** Ficam **submetidas à aprovação humana**, e o motor **não foi alterado**:

| # | Divergência | Sugestão |
|---|---|---|
| D1 | No MTG, o primeiro envido vem antes da primeira carta da mão. O motor deixa o pé envidar depois da carta do mão (regra argentina) | Adotar o MTG |
| D2 | Envido sem par: no MTG, entre as figuras, rei > cavalo > sota, e o ás vence qualquer figura. No motor, as figuras valem 0 e o empate vai ao mão | Adotar (afeta só o desempate) |
| D3 | Faltam "contraflor e o resto", "envido minha flor", "não há flor sem truco", "peço flor" e as penalidades | Só a "contraflor e o resto", como opção. As penalidades não se aplicam com a flor verificada pelo motor |
| D4 | Ir ao baralho antes de qualquer carta e proposta vale 2 no MTG (4 com flor). O motor entrega o valor atual (1) | Adotar o MTG |
| D5 | O placar passa do alvo (vistos nesta etapa: 13 a 4 e 14 a 2 em partidas de 12). O MTG não admite tentos além dos que faltam | Limitar o placar ao alvo e manter o valor ganho no histórico |
| D6 | Faltam o formato MTG (24 tentos com "malos" e "buenos", "Lei do Jogo", melhor de três) e a decisão de 2025 que permite a "Lei do Jogo" a qualquer momento | Fazer como regulamento versionado na plataforma multiplayer |

**Fontes consultadas** (acesso em 14/12/2026):

1. MTG, *Regulamento de Esportes Campeiros* 2024. O endereço oficial dá **404**. Foi lido na íntegra (42 p.) pela cópia do Wayback Machine: `web.archive.org/web/20240901114201/https://www.mtg.org.br/wp-content/uploads/2024/06/Regulamento-de-Esportes-Campeiros-2024.pdf`.
2. MTG, Ata nº 07/2025, 101ª Convenção, proposições 80 e 81 (mudança da "Lei do Jogo"). O regulamento 2025 consolidado não foi encontrado.
3. Pagat, "Argentinean Truco" e "Brazilian Truco". O acesso direto falhou (TLS e 403); foram lidos pelo Wayback.
4. Wikipédia pt e en, verbete "Truco". Já eram fontes da DESG-06.
5. Fontes de apoio, sem valor normativo:
   - TrucoHP (Porto Alegre, 2002, pelo Wayback).
   - Warken, *CTG, Truco e Lazer* (TCC Unisinos, 2025).
6. Não acessíveis online: Toscani (1988) e Ghiorzi Sobrinho, *Manual do Truco Cego* (1988).

## 3. Experiência da mesa

As mudanças ficaram em `truco-game.tsx` e `truco-card.tsx`, só na interface.

- **Placar:**
  - Dois painéis grandes ("Você" e "Computador") com o número em destaque, o alvo ("/ 12") e uma barra de progresso.
  - O painel de quem está na vez ganha um anel dourado, e o selo "mão" fica junto do nome.
  - "Reiniciar" virou um botão compacto, só com ícone no celular, mantendo o `aria-label` e a confirmação.
- **Vez:**
  - A área "Suas cartas" fica realçada com o selo "Sua vez".
  - Do lado do computador aparece "pensando…", com pulso só se o usuário não pediu movimento reduzido.
  - A linha `role="status"` continua anunciando a vez a leitores de tela.
- **Pedidos:**
  - Uma faixa grande sobre as vazas mostra quem pediu, o pedido ("Truco!", "Real envido!", "Flor!") e o que está em jogo ("Se aceito, a mão vale 2", "Em jogo: 3 ponto(s)", "Vale N: o que falta ao líder").
  - O truco usa terracota e o envido e a flor usam areia, as mesmas cores dos botões.
  - A faixa é sobreposta à mesa, então não desloca o layout.
- **Ações dentro da mesa:**
  - Os pedidos e as respostas ficaram logo abaixo da mão do jogador, ao alcance do polegar, com a altura da linha reservada.
  - "Próxima mão" também ficou ali.
  - Os botões foram recoloridos para contraste sobre o verde.
- **Cartas:**
  - Os índices dos cantos passaram de 13 para 17 unidades, com mais contraste.
  - Na mesa, as cartas ficaram maiores no celular (de 44 para 48 px).
  - A carta do jogador sobrepõe um pouco a do adversário em cada vaza, o que economiza altura.
- **Celular:**
  - Telas baixas (até 700 px de altura) usam cartas um pouco menores.
  - Na horizontal (até 500 px de altura), a mesa passa a duas colunas: vazas à esquerda, mãos e ações à direita.
  - Ainda na horizontal, o cabeçalho do site deixa de ser fixo, porque ele ocupava um terço da tela.
  - A página de ferramentas e jogos usa menos margem lateral em telas pequenas.
- **Teclado:**
  - Quando o botão com foco some (carta jogada ou pedido respondido), o foco passa ao próximo controle útil: uma resposta ou a primeira carta jogável.
  - Uma partida inteira foi jogada só com Tab, Enter e Espaço.
- **Restrições preservadas:**
  - Os três níveis.
  - Sem anúncio dentro da mesa: o `AdSlot` continua fora, depois do conteúdo.
  - Sem cadastro.
  - A identidade visual (verde, terracota e areia; serifas nos números).

## 4. Ambiente local (GD sem JPEG)

O problema já tinha sido corrigido antes desta etapa, no `Dockerfile.dev` (trabalho do usuário, não versionado): `libjpeg62-turbo-dev`, `libwebp-dev`, `libfreetype6-dev` e `docker-php-ext-configure gd --with-jpeg --with-webp --with-freetype`. No container, `gd_info()` mostra JPEG, WebP e FreeType ativos. Os arquivos Docker não foram alterados nesta etapa.

A suíte PHP completa passou sem testes desabilitados: **197 aprovados e 2 ignorados**. Os 2 ignorados já eram ignorados antes. As 6 falhas de ambiente da DESG-06 deixaram de ocorrer.

## 5. Arquitetura futura

O documento novo `docs/plataforma-jogos.md` é uma proposta e nada dele foi implementado. Ele cobre:

- **Princípios:** servidor autoritativo, um motor TypeScript puro por jogo com contrato comum (`GameModule`), Laravel como fonte da verdade durável e Node e Redis para o estado volátil.
- **Componentes:** Inertia/React; servidor de jogo em Node 22 que importa o mesmo motor do front (pacote `games-core`); Redis para estado, locks e pub/sub; Laravel 13 com MySQL; Reverb só para notificações fora da mesa.
- **Identidade:**
  - Contas só de jogador, com o cadastro editorial fechado como hoje.
  - Sessões de convidado sem ranking.
  - Perfil com apelido público moderado, sem dados pessoais expostos.
- **Salas:** públicas e privadas, convites por link ou perfil, partidas individuais, em duplas e em trios (generalização de `Seat` e equipes), `matches` e `match_events` append-only.
- **Tempo real:**
  - WebSocket autenticado por token curto emitido pelo Laravel.
  - `seq` idempotente e lock por mesa.
  - Reconexão com `resync`, tolerância configurável e bot ou W.O. ao fim do prazo.
- **Ranking e campeonatos:**
  - Ranking Glicko-2 por jogo e modalidade.
  - Campeonatos com inscrições, equipes, chaves (sorteio auditável), resultados, classificação e melhor de N.
- **Regulamentos versionados:** são imutáveis depois de publicados, gravados em cada partida e torneio e transformados em `config` do motor. As divergências D1 a D6 viram opções de regulamento, e não bifurcações do código.
- **Moderação e antitrapaça:**
  - Informação oculta garantida por `viewFor`.
  - Baralho com commit-reveal da semente.
  - Detecção de conluio e de assistência externa, com replay.
  - Penalidade por abandono.
  - Fila de moderação com sanções auditáveis.
  - Frases prontas em vez de chat livre nas mesas.
- **Fases sugeridas:** 6, cada uma com a sua DESG.

## 6. Arquivos modificados

- **Novo:** `docs/plataforma-jogos.md`.
- **Alterados:**
  - `docs/truco-gaucho.md`: homologação (seção 1.1) e ligação para a arquitetura.
  - `resources/js/components/features/games/truco/truco-game.tsx`: placar, vez, faixa de pedidos, ações na mesa, layout horizontal e foco.
  - `resources/js/components/features/games/truco/truco-card.tsx`: índices maiores e tamanhos responsivos.
  - `resources/css/app.css`: variantes `short` e `landscape-short`.
  - `resources/js/layouts/public-layout.tsx`: cabeçalho não fixo no celular na horizontal.
  - `resources/js/pages/portal/feature.tsx`: margens menores em telas pequenas.
  - `resources/js/lib/features/widgets.ts`: altura reservada do Truco recalibrada.
- **Não alterados:**
  - O motor (`resources/js/lib/truco/*`), à espera da aprovação das divergências.
  - O `README.md`, os arquivos Docker e o `correio.md`.

## 7. Testes

| Verificação | Resultado |
|---|---|
| PHP (suíte completa) | **197 aprovados, 2 ignorados**, 0 falhas (3200 asserções) |
| JS (`npm run test:calculators`) | **64/64**: motor, pardas, envido, flor, ações inválidas, 18 simulações completas nos três níveis, persistência e cartas ocultas |
| TypeScript | Sem erros |
| PHPStan nível 7 | Sem erros |
| Pint | 174 arquivos, sem pendências |
| Build cliente e SSR | `npm run build:ssr` sem erros; container `ssr` reiniciado com o bundle novo |
| Playwright (Chromium 1.57, imagem oficial, contra `http://172.16.1.147:8000`) | **42/42**. Detalhes nas linhas abaixo |
| Layout em 320×640, 390×844, 768×1024, 1440×900 e 844×390 (horizontal) | Sem rolagem horizontal, alvos de toque de 44 px ou mais e console sem erros nem avisos de hidratação. Mesa, mão e ações cabem juntas na área visível em todos os tamanhos |
| Partidas completas | Fácil 5×12 (390 px, toque); médio 4×13 (1440 px, **só teclado**); difícil 13×3 (844×390 horizontal). Apareceram truco, retruco, envido, flor, não quero, "são boas", parda e ir ao baralho. Numa execução anterior do mesmo roteiro: fácil 12×8, médio 3×12 e difícil 2×14 |
| Estatísticas | Uma partida gravada por nível. "Jogar novamente" zera o placar |
| Persistência e recuperação | Recarregar no meio recupera a partida. Partida adulterada (carta duplicada) é descartada e as preferências ficam. JSON inválido volta aos padrões sem erro |
| Outros | O foco continua no jogo depois de jogar uma carta pelo teclado. Reiniciar pede confirmação, e cancelar mantém a partida. Não há anúncio nem iframe dentro da mesa. A faixa de pedido foi capturada em 390, 1440 e 844×390 |
| CLS do carregamento | Entre 0 e 0,023 (eram 0 na DESG-06). Continua na faixa "bom" (menos de 0,1). A variação vem do estado inicial sorteado |

**Capturas** (scratchpad desta sessão, volátil):
- `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-320x640.png`
- `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-390x844.png` e `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-390x844-pedido.png`
- `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-768x1024.png`
- `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-1440x900.png` e `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-1440x900-pedido.png`
- `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-844x390.png` e `/tmp/claude-1000/s/920584992460/scratchpad/pw/final-844x390-pedido.png`

O roteiro está em `/tmp/claude-1000/s/920584992460/scratchpad/pw/e2e.mjs`. As capturas "antes" estão no mesmo diretório (`before-*.png`).

## 8. Limitações

- **Divergências pendentes.** As divergências D1 a D6 seguem abertas até a decisão humana. Até lá, o placar pode passar do alvo (D5) e o "ir ao baralho" vale o valor atual (D4).
- **Regulamento oficial.** O PDF do MTG só foi lido pela cópia do Wayback, porque o endereço oficial dá 404. O regulamento 2025 consolidado (com a mudança da "Lei do Jogo") não foi encontrado.
- **320×640.** Com três respostas na tela, os botões ocupam duas linhas, mas ainda cabem.
- **Faixa de pedido.** Ela cobre por um instante a vaza do meio enquanto o pedido espera resposta. A carta continua parcialmente visível, e a faixa some com a resposta.
- **Mudanças fora do Truco.** Duas mudanças afetam outras páginas: o cabeçalho deixa de ser fixo no celular deitado (todo o portal) e a margem lateral menor em telas pequenas (todas as páginas de ferramentas e jogos). Ambas foram verificadas no Truco; nas demais páginas, só se confirmou que o build e as suítes passam.
- **Multiplayer.** Não foi implementado, como pede o correio.
- **Capturas.** As capturas e os roteiros estão no scratchpad e não fazem parte do repositório.

## 9. Próximo passo

Aguardar aprovação para:
1. Consolidar a DESG-07 num commit local, sem o `correio.md` e os arquivos Docker.
2. Decidir as divergências D1 a D6, para que uma etapa seguinte ajuste o motor e os testes.

## Histórico preservado

# DESG-06 — Truco Gaúcho individual

Data: 14/12/2026. Ambiente: desenvolvimento local, nos containers Docker do projeto (`desgarrados-app`: PHP 8.4.28 e Node 22.24; o host não tem PHP nem Node). `correio.md` SHA-256: `860853858ade647a34f422d06305b931bd4c0219369afa7bb45eabe45c91e219`. O arquivo é diferente do anterior (auditoria editorial), por isso a etapa foi executada.
Não houve push, deploy, acesso à VPS nem alteração na infraestrutura. Nenhum arquivo Docker foi tocado.

## 0. Preparação

- **DESG-05:** já estava consolidada no commit local `53a448a` ("DESG-05: ferramentas gratuitas e jogos no portal"), com o `executed.md` e sem o `correio.md`. Não havia nada da DESG-05 pendente para commitar.
- **Arquivos fora do escopo:** o `README.md` (seção "Desenvolvimento com Docker") e os não versionados `Dockerfile.dev`, `compose.yaml`, `compose.lan.yaml` e `setup-docker.sh` são do ambiente Docker. Eles não foram alterados nem entram no commit da DESG-06.
- **Linha de base antes de qualquer alteração:** JS 45/45; TypeScript, PHPStan e Pint limpos. No PHP, 190 testes passaram, 2 foram ignorados e **6 falharam por ambiente**: o GD do container foi compilado sem suporte a JPEG (`imagejpeg` não existe; `LogicException ... function is not defined`). Os testes afetados estão em `CommunitySubmissionsTest` (3), `EditorialPortalTest`, `InstitutionalConsolidationTest` e `PortalExpansionTest`. Não é regressão de código (ver Limitações).
- **Nada foi commitado nesta etapa**, como manda o correio.

## 1. Regras adotadas e fontes

O documento completo, com a tabela regra a regra e as fontes, está em `docs/truco-gaucho.md`. Resumo:

- Baralho espanhol de 40 cartas, sem carta virada. As manilhas são fixas: espadão, bastião, 7 de espadas e 7 de ouros. Depois vêm os 3, os 2, os ases falsos, o 12, o 11, o 10, os setes falsos, os 6, os 5 e os 4. Cartas de mesma força empatam (parda).
- Partida de 12 ou 24 pontos. O mão alterna a cada mão, abre a primeira vaza e leva os empates.
- **Desempate das vazas:** com empate na 1ª, decide a 2ª (e, se empatar de novo, a 3ª). Com empate na 2ª ou na 3ª, vence quem fez a 1ª. Com três empates, vence o mão. Depois de uma parda, quem abre é o mão.
- **Truco:** a mão vale 2 com truco, 3 com retruco e 4 com vale-quatro. Só quem aceitou a última aposta pode aumentar, e aumentar já aceita a aposta na mesa. Recusar entrega o valor anterior.
- **Envido:** só na 1ª vaza, antes da própria carta e antes de um truco aceito. Contagem: 20 mais as duas cartas do mesmo naipe, com figuras valendo 0 (máximo 33). Valores: envido 2, real envido 3, falta envido igual ao que falta ao líder. Na recusa, o primeiro pedido vale 1; nos demais, vale a soma já aceita. No empate, ganha o mão. O perdedor diz "são boas", sem revelar os pontos. Vale "o envido está primeiro": quem responde a um truco na 1ª vaza pode pedir envido, e o truco volta a esperar resposta depois.
- **Flor (configurável):** 3 pontos, anula o envido e tem de ser cantada antes da primeira carta. Se os dois tiverem flor, a contraflor dá 6 ao maior, e "com flor me achico" dá 4 a quem cantou primeiro.
- **Ir ao baralho:** entrega o valor atual da mão.
- **Fontes:** Wikipédia em português, verbete "Truco" (seções do truco gaudério/gaúcho e do paulista), e Wikipédia em inglês, verbete "Truco" (seções do truco argentino: envido, flor, parda e apostas). Ambas foram acessadas em 14/12/2026. O regulamento do MTG (2024) respondeu 404, e o Pagat falhou por TLS neste ambiente: ficam como fontes a conferir.
- **Variações deixadas de fora (documentadas):** ponto extra do "não quero" no envido encadeado, contraflor ao resto, "pido flor", "malas e boas" e jogo em duplas.

## 2. Arquitetura implementada

- **Motor (`resources/js/lib/truco/`).** É independente da interface, puro e serializável em JSON.
  - `types.ts`: contratos de estado, ações (`TrucoAction`, `PlayerAction`), eventos (`TrucoEvent`) e visão por jogador (`PlayerView`).
  - `cards.ts`: baralho, força das cartas e pontos de envido e flor.
  - `engine.ts`: máquina de estados com fases explícitas (`playing → responding → handOver → matchOver`). `legalActions` define o que cada assento pode fazer. `apply` valida toda ação contra essa lista e lança `TrucoError` sem alterar o estado. O `rng` é injetado e só é usado na distribuição, o que torna as partidas reproduzíveis com `seededRng`.
- **Adversário virtual (`bot.ts`).** Decide só a partir de `PlayerView`, a mesma visão filtrada que o jogador recebe.
  - Fácil: decisões básicas.
  - Médio: estima as chances com 40 simulações contra mãos aleatórias, sem memória das cartas jogadas, e pesa o placar.
  - Difícil: lembra todas as cartas vistas e o envido ou a flor revelados, resolve o restante da mão por busca exaustiva em 160 amostras e blefa às vezes.
  - Não usa API de IA, modelo externo nem serviço pago.
- **Transporte (`transport.ts`).** A interface `TrucoTransport` (`view`, `send`, `subscribe`, `dispose`) é implementada por `LocalTrucoTable`, que roda o motor e agenda as jogadas do computador (700 ms, com agendador injetável nos testes). A interface React só conversa com o transporte.
- **Persistência (`storage.ts`).** Usa `localStorage` na chave versionada `desgarrados:truco:v1` e guarda as preferências (nível, 12/24 pontos, flor), a partida em andamento, as vitórias e derrotas por nível e as mãos ganhas e perdidas.
  - Os dados são validados peça por peça. Uma partida adulterada (carta duplicada, carta inexistente, fase sem ninguém para agir) é descartada, mas as preferências e as estatísticas válidas ficam.
  - JSON inválido ou de outra versão volta aos padrões.
  - Funciona no SSR e com o armazenamento bloqueado.
  - Não foi criada nenhuma tabela no banco.
- **Interface.**
  - `components/features/games/truco/truco-game.tsx` é a mesa: cartas do adversário em cima (viradas, e reveladas ao fim da mão), três vazas no centro com o resultado de cada uma, as suas cartas embaixo como botões, o placar sempre acima da mesa (com alvo, nível e flor), o valor da mão e o pedido pendente, e o indicador de vez em `role="status"`.
  - Os botões são contextuais, gerados de `legalActions`. Truco e retruco usam a cor terracota; envido e flor, a cor areia; ir ao baralho, o contorno discreto.
  - Ainda na mesa: histórico da mão, painel "Dificuldade e regras", estatísticas por nível, resumo "Como jogar" com as quatro manilhas desenhadas, reinício com confirmação ("Abandonar a partida atual?") e painel de resultado com "Jogar novamente".
  - `truco-card.tsx` desenha as cartas em SVG próprio: os quatro naipes, as figuras SOTA, CAVALO e REI, o verso e o lugar vazio. Não há imagens externas.
  - Os alvos de toque têm 44 px ou mais, as cartas têm rótulos acessíveis ("Jogar Ás de espadas (espadão)") e as animações respeitam `prefers-reduced-motion` (`motion-safe:`).
- **Integração.**
  - O jogo entrou no catálogo (`catalog.ts`, categoria "Cartas") e em `App\Support\FreeFeatures::GAMES`. Assim, a rota `/jogos/truco-gaucho`, o 404 para slugs inválidos e o sitemap vêm automaticamente.
  - Também entrou na busca global (Ctrl+K, grupo "Ferramentas e jogos") e na descrição do acesso rápido "Jogos e Passatempos".
  - O widget carrega sob demanda pelo `ClientWidget` (`widgets.ts`), preservando o SSR.
- **SEO e conteúdo.**
  - `content.ts` ganhou o tipo opcional `sections` (blocos com título, parágrafos e lista), renderizado pelo SSR em `pages/portal/feature.tsx`, e o campo `schema`, mesclado ao JSON-LD `WebApplication`.
  - O texto do Truco é original: história no RS, como jogar, ordem das cartas, valores, empates, regras adotadas e variações.
  - Configuração: title "Truco Gaúcho online grátis contra o computador | Desgarrados", description de 138 caracteres, canonical `/jogos/truco-gaucho` e JSON-LD com `genre`, `gamePlatform` e `numberOfPlayers`.
  - As funcionalidades relacionadas aparecem no aside. O `AdSlot` `feature-after-content` continua reservado, sem anúncio.
- **CLS.** O `ClientWidget` passou a aceitar uma altura reservada por widget (`widgetMinHeights`). Só o Truco usa: `min-h-[72rem] sm:min-h-[68rem]`. Com isso, o CLS da página caiu de 0,148 para 0. O resumo "Como jogar" deixou de abrir sozinho na primeira visita, porque as regras completas já estão no SSR logo abaixo da mesa.

## 3. Arquivos alterados

- **Novos:**
  - Lógica: `resources/js/lib/truco/{types,cards,engine,bot,transport,storage,text}.ts`.
  - Interface: `resources/js/components/features/games/truco/{truco-game,truco-card}.tsx`.
  - Testes: `tests/js/truco.test.mjs`.
  - Documentação: `docs/truco-gaucho.md`.
- **Alterados:** `app/Support/FreeFeatures.php`, `resources/js/lib/features/{catalog,content,widgets}.ts`, `resources/js/components/features/client-widget.tsx`, `resources/js/pages/portal/feature.tsx`, `resources/js/components/portal-search.tsx`, `tests/Feature/FreeFeaturesTest.php`.
- **Não tocados:** `README.md`, os arquivos Docker e o `correio.md` (todos com alterações anteriores a esta etapa).

## 4. Resultados dos testes

| Verificação | Resultado |
|---|---|
| PHP (suíte completa) | 191 aprovados, 2 ignorados e 6 falhas de ambiente (GD sem JPEG), as mesmas da linha de base. 1 teste novo: página, 404 em `/ferramentas/truco-gaucho` e sitemap |
| JS (`npm run test:calculators`) | **64/64**: 45 anteriores e 19 novos, em `tests/js/truco.test.mjs` |
| Motor | 40 cartas, ordem completa, envido e flor (33, figuras 0, sem par), tabela de desempates (11 casos), quem abre depois de uma parda; truco, retruco e vale-quatro aceitos e recusados; ir ao baralho; envido encadeado, recusas, empate para o mão e falta envido; "o envido está primeiro"; flor simples, contraflor, "me achico", flor perdida ao jogar e regra sem flor; fim da partida no envido; alternância do mão |
| Ações inválidas | 8 casos (fora da vez, carta alheia, carta inexistente, resposta sem aposta, retruco antes do truco, próxima mão no meio do jogo, flor sem flor, ação desconhecida), além de envido depois da própria carta, resposta de quem pediu, jogar com aposta pendente e aumento de quem não tem a palavra. O estado fica intacto |
| Simulações | 18 partidas completas bot × bot (3 níveis × 6 sementes, alternando 12/24 pontos e com/sem flor), com invariantes verificados a cada ação: 6 cartas distintas, placar nunca diminui, sempre há ação para quem deve agir, todo estado é aceito por `isValidState` e a partida termina com alguém no alvo. Determinismo: a mesma semente gera a mesma transcrição. Força: médio × fácil > 60% e difícil × fácil > 65% (40 e 30 partidas no teste; em 200 partidas: 82%, 85% e difícil × médio 59%) |
| Cartas ocultas | Em mais de 20 estados reais, as cartas do adversário nunca aparecem na visão serializada. Com as cartas ocultas trocadas por outras possíveis, a visão é idêntica e a decisão dos três níveis também. O código do bot não referencia `TrucoState`, `viewFor` nem a mão do adversário |
| Persistência | Ida e volta versionada, JSON inválido, outra versão, partida adulterada descartada com preferências preservadas, storage bloqueado e SSR sem `window` |
| Transporte e textos | Partida inteira pelo `LocalTrucoTable`; todos os eventos e ações de partidas reais têm texto em português, sem `undefined`/`null` |
| TypeScript, PHPStan (nível 7), Pint | Limpos |
| Build cliente + SSR | ok; o container `ssr` foi reiniciado para carregar o bundle novo |
| Playwright (Chromium da imagem oficial `mcr.microsoft.com/playwright:v1.57.0-noble`, contra o app local) | **37/37** na execução final. Em 320, 390, 768 e 1440 px: sem rolagem horizontal, alvos de toque com 44 px ou mais, placar visível e console sem erros nem avisos de hidratação. Uma partida completa pela interface em cada nível: fácil (vitória por 12 a 10, 18 mãos), médio (derrota por 6 a 12) e difícil (derrota por 8 a 12). Nas mãos jogadas apareceram envido, truco aceito, não quero, parda e ir ao baralho; a flor apareceu na execução anterior do mesmo roteiro (35/37, com as 2 falhas no próprio roteiro, já corrigidas). Também foram verificados: recuperação da partida ao recarregar no meio (placar e mão idênticos, nos níveis fácil e médio); estatísticas gravadas (1 partida por nível); "Jogar novamente" zerando o placar; reinício com confirmação, cancelar e confirmar; troca de nível e regras (24 pontos, sem flor); dados locais adulterados descartados sem quebrar a página; `/jogos` listando o Truco; busca Ctrl+K encontrando o Truco; title, canonical, description e JSON-LD no navegador |
| Lighthouse mobile (2 execuções cada, laboratório, `artisan serve`) | Home: desempenho 64–65, acessibilidade 99, boas práticas 79, SEO 69, CLS 0. `/jogos`: 67, 99, 79, 69, CLS 0. **Truco: 63, 99, 79, 69, CLS 0, TBT 90–100 ms.** Antes das correções, o Truco tinha CLS 0,148 e acessibilidade 96 (contraste do selo "mão" e dos botões terracota), ambos corrigidos |

**Sobre os números do Lighthouse:** as perdas comuns às três páginas vêm do ambiente local. São elas: HTTP sem HTTPS (boas práticas), `noindex` fora de produção (`is-crawlable`, SEO), `artisan serve` sem gzip nem cache (FCP de 5 s com o throttling mobile) e o aviso de cookies (`<aside role="dialog">`, `aria-allowed-role`), que é anterior a esta etapa. A página do Truco ficou no mesmo patamar da home.

## 5. Capturas de tela

Estão no scratchpad desta sessão (não versionadas), em `/tmp/claude-1000/s/544283600500/scratchpad/e2e/shots/`:
- `truco-320.png`, `truco-390.png`, `truco-768.png`, `truco-1440.png`: mesa em cada resolução, na vez do jogador.
- `truco-390-page.png`: página inteira em 390 px.
- `truco-resultado.png`: fim de partida no nível difícil, com cartas reveladas, histórico e "Jogar novamente".

## 6. Impacto nos bundles

| Chunk | Antes (DESG-05) | Depois |
|---|---|---|
| `app` (carregado em todo o site) | 109,18 KB (gzip 31,74) | 109,40 KB (gzip 32,22): uma entrada no catálogo e a descrição da busca |
| `feature` (páginas de ferramentas e jogos) | 21,09 KB (gzip 8,27) | 26,17 KB (gzip 10,26): os textos de SEO do Truco e o renderizador de seções |
| `truco-game` (novo, só em `/jogos/truco-gaucho`) | — | 36,69 KB (gzip 12,15): motor, bot, persistência, textos e interface |

Nenhuma dependência nova.

## 7. Limitações encontradas

- **GD sem JPEG no container de desenvolvimento:** causa as 6 falhas PHP, anteriores a esta etapa. Correção sugerida, não aplicada porque o `Dockerfile.dev` é do ambiente e não é desta tarefa: instalar `libjpeg62-turbo-dev` e `libfreetype6-dev` e rodar `docker-php-ext-configure gd --with-jpeg --with-freetype` antes do `docker-php-ext-install`.
- **Fontes oficiais gaúchas:** o regulamento do MTG não estava acessível (404) e o Pagat falhou por TLS neste ambiente. As regras seguem a Wikipédia (pt/en), e as variações estão documentadas para revisão humana.
- **Pontuação acima do alvo:** o placar final pode passar do alvo (por exemplo, 17 a 11 numa partida de 12), porque a última mão soma todos os seus pontos. Como isso não muda o vencedor, o placar foi mantido sem corte.
- **Escopo do jogo:** é só 1×1. Não há duplas, sinais, "pido flor" nem tempo por jogada.
- **Lighthouse:** os números de desempenho valem para o ambiente local (sem compressão). As medições finais de produção dependem do nginx com gzip e cache em `/build/`, proposta da DESG-04 que segue não aplicada.

## 8. Preparação para multiplayer

O motor é puro, sem React, DOM nem storage, e todo o estado é JSON. As intenções (`PlayerAction`) são validadas por `apply`, a visão de cada assento sai de `viewFor` (sem cartas alheias) e os eventos (`TrucoEvent`) formam um log que permite reconstruir a partida. A interface já fala só com `TrucoTransport`. Para jogar online, basta:

1. rodar o mesmo `engine.ts` em um worker Node autoritativo, com o baralho embaralhado no servidor;
2. implementar `TrucoTransport` sobre WebSocket;
3. usar `chooseAction` para ocupar assentos vagos ou substituir desconectados.

Nada de Reverb, Redis, WebSocket, lobby ou ranking foi implementado. Os detalhes estão em `docs/truco-gaucho.md` (seção 3) e na proposta de infraestrutura da DESG-05 (seção 9).

## 9. Estado final do Git

- Branch `main`; o último commit continua sendo `53a448a` (DESG-05). Nada foi enviado ao remoto, e **a DESG-06 não foi commitada**: aguarda a aprovação deste relatório.
- Pendentes da DESG-06: os arquivos da seção 3 e este `executed.md`.
- Pendentes anteriores, que não entram no commit da DESG-06: `correio.md` (nunca entra), `README.md`, `Dockerfile.dev`, `compose.yaml`, `compose.lan.yaml` e `setup-docker.sh`.
- `public/build` e `bootstrap/ssr` foram regerados (são ignorados pelo Git), e o container `ssr` foi reiniciado com o bundle novo. Os containers do Playwright foram descartáveis (`--rm`); scripts, relatórios do Lighthouse e capturas ficaram só no scratchpad.

## Histórico preservado

# DESG-05 — Expansão do portal: ferramentas gratuitas e jogos

Data: 14/12/2026. Ambiente: desenvolvimento local, host nativo (PHP 8.4, Node 24). `correio.md` SHA-256: `49ee3804c8d611fe6fbe0ba791465b88905d14c425d2cb7a45af4a82844b3804` (o anterior era `ad684bf6…`; como mudou, a etapa foi executada).
Não houve push, deploy, acesso à VPS nem alteração na infra externa. Nenhum arquivo Docker foi tocado.

## 0. Preparação

- Git: branch `main`. A DESG-04 já estava consolidada no commit local `ea03748`, com o `executed.md` e sem o `correio.md`. Nada foi enviado ao remoto.
- A DESG-05 **não foi commitada**, seguindo o padrão das etapas anteriores: o commit fica para depois da aprovação deste relatório.

## 1. Funcionalidades implementadas

**Ferramentas** (`/ferramentas`): 11 páginas novas e 5 reaproveitadas da Central Campeira.

| Categoria | Ferramenta | Endereço |
|---|---|---|
| Contas e compras | Porcentagem (5 modos), Desconto (inclusive sucessivo), Juros simples × compostos | `/ferramentas/calculadora-de-porcentagem`, `…-de-desconto`, `…-de-juros` |
| Datas e horas | Idade, Diferença entre datas (com dias úteis), Horas trabalhadas (turno noturno) | `/ferramentas/calculadora-de-idade`, `/ferramentas/diferenca-entre-datas`, `/ferramentas/calculadora-de-horas-trabalhadas` |
| Saúde | IMC (faixas da OMS, com aviso informativo) | `/ferramentas/calculadora-de-imc` |
| Conversores | Temperatura, Comprimento (9 unidades) | `/ferramentas/conversor-de-temperatura`, `/ferramentas/conversor-de-comprimento` |
| Texto e segurança | Gerador de senhas (Web Crypto), Contador de palavras | `/ferramentas/gerador-de-senhas`, `/ferramentas/contador-de-palavras` |
| Reaproveitadas | Volume, Peso, Área, Combustível, Viagem | continuam em `/nossa-terra/ferramentas/…`, sem endereço concorrente |

- Todos os cálculos rodam no navegador. Não há ferramentas tributárias nem trabalhistas que dependam de tabelas legais.
- As ferramentas reaproveitadas respeitam o painel: se uma for desativada, some da lista; se for renomeada, aparece com o novo título.
- O gerador de senhas usa `crypto.getRandomValues`, amostragem por rejeição (sem viés de módulo), garante ao menos um caractere de cada tipo escolhido e embaralha com Fisher–Yates.

**Jogos e Passatempos** (`/jogos`): 7 jogos.

| Jogo | Destaques | Recorde local |
|---|---|---|
| Jogo da memória gaúcho | 8 pares, palavra regional ↔ significado | menos jogadas |
| Jogo da velha | contra o computador (fácil, médio, difícil/minimax imbatível) ou 2 pessoas; quem começa alterna a cada rodada | placar da sessão |
| Desafios matemáticos | 3 níveis, rodadas de 10, bônus por sequência, divisões sempre exatas | pontos por nível |
| Jogo da forca | 4 temas, letra base revela os acentos, teclado físico e na tela | vitórias da sessão |
| Caça-palavras | 3 temas; normal 10×10, difícil 12×12 com palavras invertidas; seleção por toque ou teclado (setas + Enter) | menor tempo por nível |
| Quiz da cultura gaúcha | 20 perguntas no banco, 10 por rodada, alternativas embaralhadas, explicação em cada resposta | acertos |
| Quiz de conhecimentos gerais | idem | acertos |

- Os textos, as perguntas e as listas de palavras são originais, sem imagens nem recursos de terceiros.
- Nenhum jogo usa API externa nem pede login. Os recordes ficam em `localStorage` (prefixo `desgarrados:jogos:`), com proteção para SSR e para armazenamento bloqueado.
- Movimento: as transições seguem a regra global de `prefers-reduced-motion` (DESG-04); o skeleton usa `motion-safe:animate-pulse`.

## 2. Decisões arquiteturais

- **Catálogo único, em duas camadas.** `lib/features/catalog.ts` é o índice leve: slug, área, tipo (`calculator`, `converter`, `utility`, `game`), categoria, título e descrição. A busca global importa só ele. Os textos longos (para que serve, como usar, fórmulas e avisos) ficam em `lib/features/content.ts`, que é carregado só com a página da funcionalidade.
- **Página genérica, sem aplicação paralela.** As rotas usam duas páginas Inertia: `portal/feature-directory` (índice com filtro por categoria e busca) e `portal/feature`. A página de cada item tem: cabeçalho, área interativa, compartilhamento, “Para que serve/Sobre o jogo”, “Como usar/Como jogar”, fórmulas, avisos, funcionalidades relacionadas e JSON-LD `WebApplication`.
- **Widget só no navegador.** `ClientWidget` renderiza o mesmo skeleton no SSR e no primeiro render do cliente, então a hidratação sempre coincide. Depois, importa o widget com `import()`. Isso evita divergência com os jogos aleatórios e mantém cada widget no seu próprio chunk. O conteúdo informativo (SEO) é todo renderizado pelo SSR.
- **Lógica separada da interface.** As regras ficam em `lib/tools/*` e `lib/games/*`: funções puras, com `Rng` injetável (mulberry32 nos testes). A interface fica em `components/features/**`. As 9 calculadoras e conversores de formulário compartilham um componente genérico (`form-tool.tsx`) e as definições em `lib/features/form-tools.ts`.
- **Servidor só valida o endereço.** `FreeFeatureController` + `App\Support\FreeFeatures` (listas de slugs, usadas nas rotas, nos 404 e no sitemap). Um teste JS compara essas listas com o catálogo TS, para que os dois não divirjam.
- **`tsconfig.json`:** `allowImportingTsExtensions` permite que as libs puras se importem com `.ts`, o que deixa o `node --test` (Node 24, com remoção nativa de tipos) testá-las direto, sem build.
- **Monetização futura:** `components/features/ad-slot.tsx` marca as posições `feature-after-content` (depois do texto explicativo, longe dos controles) e `directory-after-list`. Hoje não renderiza nada: não há anúncio, script nem placeholder visível.

## 3. Experiência do usuário

- **Sobreposição corrigida:** o diálogo de localização deixou de abrir sozinho na primeira visita, quando cobria o aviso de cookies e bloqueava a navegação. A escolha é feita pelo botão “Escolher região” do cabeçalho, com seleção manual de UF e município. A geolocalização continua sendo pedida só depois que o visitante toca em “Usar minha localização”. As preferências salvas (`desgarrados:location:*`) e o aviso de cookies seguem as mesmas regras.
- Navegação: “Ferramentas” e “Jogos” entraram no menu desktop (2xl), no menu móvel e no rodapé. A busca global (Ctrl+K) passou a encontrar as ferramentas e os jogos (grupo “Ferramentas e jogos”) e ganhou os dois acessos de seção.
- Índices em lista agrupada por categoria (sem grade de cards), com filtro por categoria e busca local, além de estado vazio com “Ver tudo”.
- Toque: alvos ≥ 44 px (`min-h-11`) e os botões de reinício ficam à direita da barra de placar. Teclado: tudo é operável por Tab/Enter; o caça-palavras usa roving tabindex com setas. Leitores de tela: status com `aria-live`, rótulos descritivos nas cartas e casas, e o foco vai para cada nova pergunta do quiz (mas não no carregamento da página).

## 4. Novas rotas

```
GET /ferramentas                 tools.index   → portal/feature-directory
GET /ferramentas/{slug}          tools.show    → portal/feature (404 fora da lista)
GET /jogos                       games.index   → portal/feature-directory
GET /jogos/{slug}                games.show    → portal/feature (404 fora da lista)
```

O sitemap ganhou 20 URLs: os 2 índices e as 18 páginas.

## 5. Arquivos

- **Alterados:** `routes/web.php`, `app/Http/Controllers/SeoController.php`, `resources/js/components/portal-location.tsx`, `resources/js/components/portal-search.tsx`, `resources/js/layouts/public-layout.tsx`, `resources/js/lib/public-navigation.ts`, `tsconfig.json`.
- **Novos (backend):** `app/Http/Controllers/FreeFeatureController.php`, `app/Support/FreeFeatures.php`.
- **Novos (lógica):** `resources/js/lib/tools/{numbers,calculators,password}.ts`, `resources/js/lib/games/{random,records,memory,tic-tac-toe,hangman,quiz,quiz-gaucho,quiz-general,math-challenge,word-search}.ts`, `resources/js/lib/features/{catalog,content,form-tools,widgets}.ts`.
- **Novos (interface):** `resources/js/pages/portal/{feature,feature-directory}.tsx`, `resources/js/components/features/{client-widget,share-button,ad-slot}.tsx`, `components/features/tools/{form-tool,password-generator,word-counter}.tsx`, `components/features/games/{game-ui,memory-game,tic-tac-toe-game,math-game,hangman-game,word-search-game,quiz-game}.tsx`.
- **Novos (testes):** `tests/Feature/FreeFeaturesTest.php`, `tests/js/free-tools.test.mjs`, `tests/js/games.test.mjs`.

## 6. Resultados dos testes

| Verificação | Resultado |
|---|---|
| PHP (suíte completa) | 196 aprovados, 2 ignorados (198), 3.167 asserções |
| `FreeFeaturesTest` (novo) | 5/5: índices, 18 páginas, 404 (slug inexistente, área trocada, ferramenta reaproveitada), configurações do painel, sitemap |
| JS (`npm run test:calculators`) | 45/45 (26 anteriores e 19 novos) |
| Novos testes unitários | parsing pt-BR, os 5 modos de porcentagem, desconto sucessivo, juros com taxa equivalente, idade em 29/02, dias úteis, turno noturno, IMC (m/cm), conversões, contagem de grafemas, senhas (conjuntos, viés, Web Crypto real); memória, velha (busca exaustiva: o nível difícil nunca perde), forca com acentos, quizzes, desafios, caça-palavras (cada palavra conferida na grade), recordes no SSR e coerência entre catálogo, PHP e textos |
| TypeScript | limpo |
| PHPStan nível 7 | 0 erros |
| Pint | ok |
| Build cliente + SSR | ok |
| Playwright (Chromium 1248, `php -S` + SSR isolados, SQLite descartável, `APP_ENV=production`) | 17/17 jornadas: porcentagem, IMC, idade, horas, senhas, contador, velha (difícil não perde; 2 jogadores), forca com teclado físico, memória com teclado, rodada de contas completa, quiz completo, caça-palavras, filtro e busca do índice, busca global encontrando jogo, diálogo de localização fechado na primeira visita e abrindo manualmente |
| Hidratação | sem erros de console nem avisos de hidratação nas 20 páginas novas e em 6 páginas anteriores (home, Nossa Terra, conversor de volume, ditados, sobre, calendário rural) |
| Responsivo | 320, 390, 768 e 1440 px nas 26 páginas: sem rolagem horizontal; o cabeçalho continua em uma linha (81 px) em 1536 e 1920 px com os dois links novos |
| SEO (HTML do SSR) | `<title>` específico, meta description, canonical, `<h1>`, textos explicativos e JSON-LD presentes em todas as páginas; slug inválido responde 404 com a página de não encontrado; 20 URLs novas no sitemap |

## 7. Impacto nos bundles

- Chunk `app`: **101 → 109 KB** (gzip 30 → 32 KB). O aumento vem do índice leve do catálogo, usado pela busca global. Os textos longos ficaram fora.
- Página `feature`: 21 KB (gzip 8 KB, com os textos de todas as páginas). `feature-directory`: 4,5 KB (gzip 1,9 KB).
- Widgets sob demanda, carregados só na página que os usa (gzip): form-tool 2,7 KB; senhas 2,1 + 0,7 KB; contador 0,8 KB; memória 1,6 KB; velha 1,7 KB; contas 1,8 KB; forca 1,6 + 0,9 KB; caça-palavras 3,1 KB; quiz 5 KB (os 2 bancos); `game-ui` compartilhado 0,8 KB.
- Nenhuma dependência nova.

## 8. Pendências reais

- **Commit da DESG-05:** aguarda a aprovação deste relatório.
- **AdSense:** só existe a estrutura (`AdSlot`). Ativar exige conta aprovada, um banner de consentimento compatível com a LGPD (hoje o aviso diz que não há cookies de publicidade, e o texto e a política de privacidade terão de mudar) e uma CSP que permita os domínios do Google.
- **Proposta de gzip e cache em `/build/` no nginx de produção** (vem da DESG-04): continua não aplicada. Com mais chunks, ganha ainda mais importância.
- O Lighthouse não foi executado de novo nesta etapa: as medições foram funcionais, de hidratação, responsivas e de SEO no HTML.

## 9. Proposta arquitetural — Truco online (não implementado)

**Escopo:** Truco Gaúcho (baralho espanhol de 40 cartas, sem 8, 9 e coringas; manilhas fixas: espadão, bastião, 7 de espadas e 7 de ouros; flor e envido opcionais por sala), contra o computador e multiplayer, 1×1 e em duplas (2×2). Sem apostas, dinheiro real ou prêmios: a pontuação é só simbólica (até 12 ou até 24, conforme a sala).

**Motor de regras (compartilhado):** um pacote TypeScript puro (`lib/truco/engine.ts`) com o estado imutável e `apply(state, action) → state | erro`, para as ações `jogar carta`, `truco/retruco/vale-quatro`, `quero/não quero`, `envido/real envido/falta envido`, `flor` e `ir ao baralho`. As variantes entram como configuração (`rules: { flor, envido, pontos, manilhas }`), o que permite outros trucos no futuro (paulista, com vira) sem reescrever o motor.
- **Contra o computador:** roda 100% no navegador, no mesmo modelo dos jogos atuais. Um bot heurístico pontua a força da mão e decide blefe e aceitação conforme a dificuldade. Não exige servidor.

**Multiplayer, com estado autoritativo no servidor:**
- O servidor é a fonte da verdade. O cliente envia **intenções** (`{matchId, seq, action}`), o servidor valida com o motor e difunde o novo estado **filtrado por jogador** (cada um recebe só as próprias cartas e a contagem das cartas dos demais).
- Validar o mesmo motor nos dois lados: o motor TS roda em um worker Node dedicado (`truco-engine`), chamado pelo Laravel via fila Redis ou HTTP interno. A alternativa é portar as regras para PHP, mas isso duplicaria a lógica. **Recomendação: worker Node** com o motor compartilhado, para não divergir das regras do modo offline.
- **Tempo real:** Laravel Reverb (WebSocket) com canais privados `match.{id}` (estado público da mesa) e `match.{id}.player.{seat}` (mão privada), mais um canal de presença `room.{id}` para o lobby. A autorização dos canais fica nas policies do Laravel.
- **Embaralhamento:** `random_int` (CSPRNG) no servidor, com Fisher–Yates. A semente nunca vai ao cliente. Para auditoria, fazer commit-reveal: publicar o `hash(semente + matchId)` no início e revelar a semente ao fim da partida.
- **Turnos:** `seq` monotônico e lock otimista por partida (Redis `WATCH`/Lua, ou `lock_version` na tabela). Ação fora de turno ou com `seq` repetido é descartada, o que torna os reenvios idempotentes. Um timer por jogada (por exemplo, 30 s) é aplicado no servidor por job agendado: no tempo esgotado, a jogada é automática ou o jogador vai ao baralho.
- **Reconexão:** o estado vivo fica em Redis (`match:{id}` com TTL). Ao reconectar, o cliente pede um snapshot (`GET /truco/partidas/{id}`) e volta a assinar o canal. Durante a desconexão, a cadeira fica reservada por 90 s e, depois, um bot assume ou a partida é encerrada, conforme a sala.
- **Salas:** públicas (lobby com fila por modo) e privadas (código de convite de 6 caracteres, com expiração). Jogadores convidados usam um token de sessão anônimo; contas são opcionais e servem para histórico.
- **Persistência (MariaDB/Postgres):** `truco_rooms`, `truco_matches` (regras, status, placar, semente revelada), `truco_match_players` (assento, equipe, usuário ou convidado) e `truco_actions` (log append-only, com `seq` e índice `(match_id, seq)`). O estado vivo fica em Redis; o log permite reconstruir a partida, revisar denúncias e auditar.
- **Antitrapaça:** sem informação oculta no cliente; rate limit por conexão (`throttle` + limite no Reverb); validação de todas as ações no servidor; detecção de conluio por padrões (os mesmos jogadores, sempre juntos, com abandono seletivo); denúncias. Sem dinheiro em jogo, o incentivo à fraude é baixo.
- **Estimativa na VPS** (ordem de grandeza, a validar com teste de carga): Reverb em 1 processo PHP com cerca de 80–120 MB de RAM, para alguns milhares de conexões ociosas; Redis com ~2–5 KB por partida ativa (100 partidas ≈ 0,5 MB); worker do motor em Node com ~60–100 MB; tráfego de ~1–2 KB por jogada, cerca de 40 jogadas por mão. Para 100 partidas simultâneas, o custo de CPU é desprezível; o limite prático são as conexões WebSocket e a memória do Reverb. Na infraestrutura: um container `reverb` atrás do nginx (`/app` e `/apps` com upgrade WebSocket), um `redis`, o worker `truco-engine` e o scheduler para os timers. Tudo isso exige autorização de infra na VPS, que não foi tocada.
- **Fases sugeridas:** (1) motor + Truco contra o computador, sem servidor; (2) salas privadas 1×1 com Reverb e Redis; (3) duplas, lobby público e reconexão; (4) ranking simbólico e moderação.

## 10. Estado final do Git

- Branch `main`; o último commit continua sendo `ea03748` (DESG-04). Nada foi enviado ao remoto.
- Não commitados: as alterações e os arquivos novos das seções 5 e 6, mais o `correio.md` (que nunca entra no commit) e este `executed.md`.
- Os processos iniciados nesta etapa (`php -S` em 8765 e SSR em 13799, ambos isolados) foram encerrados. O `artisan serve :8000` de outro projeto não foi tocado. A base SQLite e as capturas de tela ficaram só no scratchpad.
- `public/build` e `bootstrap/ssr` foram regerados localmente; são ignorados pelo Git.

## Histórico preservado

# DESG-04 — Performance, acessibilidade e experiência mobile

Data: 14/12/2026. Ambiente: desenvolvimento local, host nativo (PHP 8.4, Node 24), SQLite descartável no scratchpad, `APP_ENV=production`. `correio.md` SHA-256: `ad684bf62f1d648c48cf24a4feafc0b27b52b33b75f8b985af3a563041e0c840` (o anterior era `b736543a…`; como mudou, a etapa foi executada).
Não houve push, deploy, acesso à VPS nem alteração na infra externa (`infra-abrasil`).

## 0. Preparação

- Git: branch `main`, remoto `origin` → `brasilgb/desgarrados`.
- **Validação da DESG-03 sobre o código definitivo** (era a ressalva da etapa anterior): PHP com 190 testes aprovados e 2 ignorados; JS 26/26; TypeScript, PHPStan nível 7 e Pint limpos; build do cliente e do SSR ok.
- **Commit local da DESG-03:** `af6c41f`, com o `executed.md` e sem o `correio.md`, como na DESG-02. Nada foi enviado ao remoto.
- **Processos encerrados:** os `php -S` das portas 8765/8766, iniciados na homologação da DESG-03. O SSR da porta 13799 já estava parado. O `artisan serve :8000` ativo pertence ao projeto `icppd` e não foi tocado.
- Os servidores, o SSR e os proxies desta etapa (portas 8765/8767/8865/8867/13798/13799) foram encerrados no fim. O worktree temporário do baseline foi removido.

## 1. Diagnóstico inicial

Método: Lighthouse 12.8.2 via `npx` (fora das dependências do projeto) no Chromium 1248 do Playwright, headless, com o throttling simulado padrão. No mobile, isso é um Moto G Power emulado, 4G lento (150 ms RTT, 1,6 Mbps) e CPU 4×. No desktop, o preset padrão. Seis páginas: home, Nossa Terra, ferramenta (peso bovino), caderno (causos), publicação (O Negrinho do Pastoreio) e Sobre. Cada valor é **uma execução de laboratório**, não dado de campo.

Causas encontradas, por impacto:

1. **Produção sem compressão nem cache de assets.** No `nginx/conf.d/apps.conf` da infra, o server `desgarrados.com.br` não tem `gzip` e não define `expires`/`Cache-Control` em `/build/` (o `vetoros` tem os dois). São cerca de 650 KB a mais por página no primeiro acesso, e os revisitantes baixam tudo de novo. É o maior gargalo e fica **fora do escopo** (infra externa); a proposta está na seção 8.
2. **Bundle público carregava o admin.** `inertia-shared.tsx` importava `AdminLayout` e `AuthLayout` de forma estática. Sidebar, dropdown-menu, floating-ui e tooltip iam para o chunk `app` de todo visitante: 231 KB, dos quais cerca de 120 KB não eram usados.
3. **Fontes baixadas em dobro.** O provider `bunny` do `laravel-vite-plugin` gera, para cada peso, uma regra `@font-face` WOFF2 e outra regra WOFF **separada**. A última vence, então o navegador baixava os WOFF (21 KB cada) e os 3 preloads de WOFF2 eram desperdiçados: 93–114 KB de fontes por página.
4. **Payload do Inertia inflado.** Os cards de listagem levavam a publicação inteira, com `body`, `source_references`, `lock_version`, `status` e SEO. Medido pelo kernel, com o mesmo método antes e depois: caderno 148,6 KB de props, publicação 103,8 KB (só `related` tinha 84,8 KB), home 65,1 KB. Tudo isso entrava no HTML do SSR.
5. **Hero (o elemento LCP) sem `srcset`.** A imagem de 1672–1920 px (289–317 KB) era servida igual em qualquer tela, e o navegador só a descobria depois de CSS, JS e fontes.
6. **Contraste (WCAG 1.4.3).** Terracota `#bb623e` usado como texto pequeno (4,01:1 sobre `#fbf8f1` e 3,22:1 sobre `#e8dfcf`). Botões brancos sobre `#bb623e` com 4,25:1. Cinzas `#777366`/`stone-500` com 3,6–4,47:1. O token `--muted-foreground` do `:root`, usado nos diálogos renderizados fora do tema do portal, tinha 4,47:1.
7. `prefers-reduced-motion` só cobria `.portal-card`. Transições utilitárias (elevação no hover, menus) continuavam animando.
8. Mobile: a 320 px o cabeçalho quebrava em duas linhas (o menu caía para baixo, com cerca de 110 px a menos acima da dobra). O `<h1>` longo da publicação estourava a largura. Os links do rodapé e do breadcrumb tinham menos de 24 px de altura.

Verificado e **sem problema**: CLS em 0 em todas as páginas; nenhuma consulta N+1 nas listagens (eager loading com colunas restritas; as 3 consultas repetidas de `portal_settings` na home são as 3 áreas opcionais, com cerca de 1 ms no total); TTFB de 50–100 ms com SSR; Best Practices e SEO em 100.

## 2. Alterações realizadas

| Área | Alteração | Arquivos |
|---|---|---|
| Bundle | `AdminLayout` e `AuthLayout` passam a ser carregados sob demanda. O `resolve` próprio busca a página e o layout privado em paralelo, e `layout()` continua síncrono, o que mantém os props de layout das páginas `auth/*` e `settings/*`. O `PublicLayout` segue estático, para não criar cascata nas páginas públicas. O `TooltipProvider` saiu do app global e foi para o `AdminLayout`. Chunk `app`: **231 → 101 KB** (gzip 30 KB). | `inertia-shared.tsx`, `app.tsx`, `ssr.tsx`, `layouts/admin-layout.tsx` |
| Fontes | Provider `local` com os 3 WOFF2 (Instrument Sans, OFL, subset latino) versionados em `resources/fonts/`. Agora há 1 `@font-face` por peso, e os preloads são de fato aproveitados. Fontes por página: **93–114 → 51 KB**. O build deixou de depender da rede para buscar as fontes. `@source not '../fonts'` evita que o Tailwind varra os binários. | `vite.config.ts`, `resources/fonts/`, `resources/css/app.css` |
| Imagens | Variantes WebP de 640, 960 e 1280 px para os 4 heros (12–105 KB), geradas com GD, mais `srcset`, `sizes="(max-width: 767px) 150vw, 100vw"` (que reflete o recorte do `object-fit: cover` no celular), `width`/`height` e preload no `<head>` via SSR com `fetchpriority="high"`. O fallback para PNG remove o `srcset`. Imagens por página com hero: **295–322 → 112–118 KB**. | `portal-hero-image.tsx`, `portal-page-hero.tsx`, `pages/portal/home.tsx`, `public/images/brand/*-{640,960,1280}.webp` |
| Inertia/Eloquent | `PortalController::LISTING_COLUMNS` aplicado ao `publishedQuery` (home, cadernos, busca) e ao `related`. Props: home **65 → 13 KB**, caderno **149 → 11 KB**, publicação **104 → 21 KB**. Isso também deixa de expor `user_id`/`lock_version`/`status` no HTML público. Teste novo: `PortalListingPayloadTest`. | `PortalController.php`, `tests/Feature/PortalListingPayloadTest.php` |
| Contraste | Texto terracota `#bb623e` → `#9a4a2a` (≥ 4,69:1 em todos os fundos do portal). Botões brancos `bg-[#bb623e]` → `#a4532f` (5,44:1). `#777366` → `#625f55`. `stone-500` → `stone-600` nas páginas públicas. `--muted-foreground` do `:root` → `oklch(0.5 0 0)`. Contornos e anéis de foco mantêm o `#bb623e` original. O dashboard do admin ficou de fora (tem modo escuro). | 22 arquivos `.tsx` do portal, `auth/login.tsx`, `app.css` |
| Movimento | Com `prefers-reduced-motion: reduce`, todas as transições e animações vão a 0,01 ms e o scroll suave é desativado. | `app.css` |
| Mobile | O botão de região mostra só o ícone abaixo de 360 px; o `aria-label` já existia. Cabeçalho a 320 px: 2 linhas → 1 (73 px). Rodapé com alvos de `min-h-8`, breadcrumb com `min-h-6`. `<h1>` da publicação com `hyphens-auto` e `wrap-break-word`. Campos das calculadoras com `enterKeyHint="done"` e `autoComplete="off"`; o `inputMode` decimal/numérico e os 16 px no mobile (sem zoom no iOS) já estavam presentes. | `portal-location.tsx`, `public-layout.tsx`, `portal-breadcrumb.tsx`, `show.tsx`, `regional-tool-calculator.tsx` |

Não foram adicionadas dependências nem serviços pagos. Não houve redesign.

## 3. Métricas comparativas (Lighthouse, laboratório)

**Cenário A: servidor como a produção está hoje (sem gzip, sem cache).** Mobile:

| Página | Perf | A11y | LCP | TBT | Peso |
|---|---|---|---|---|---|
| Home | 61 → 66 | 96 → 100 | 8,26 → 6,46 s | 192 → 202 ms | 1318 → 949 KB |
| Nossa Terra | 63 → 67 | 96 → 100 | 8,11 → 6,61 s | 170 → 133 ms | 1310 → 963 KB |
| Ferramenta | 63 → 68 | 96 → 100 | 8,36 → 6,60 s | 170 → 132 ms | 1285 → 917 KB |
| Caderno | 62 → 70 | 96 → 100 | 7,36 → 5,71 s | 172 → 154 ms | 1163 → 823 KB |
| Publicação | 63 → 72 | 96 → 100 | 6,77 → 5,41 s | 179 → 120 ms | 1033 → 810 KB |
| Sobre | 65 → 71 | 96 → 100 | 6,91 → 5,70 s | 166 → 130 ms | 1014 → 809 KB |

**Cenário B: com gzip nível 5 e cache imutável em `/build/assets`** (proxy local que simula o nginx proposto na seção 8). Mobile:

| Página | Perf | A11y | LCP | TBT | Peso |
|---|---|---|---|---|---|
| Home | 73 → **85** | 96 → **100** | 4,94 → 3,64 s | 321 → 218 ms | 662 → 399 KB |
| Nossa Terra | 71 → **83** | 96 → **100** | 5,10 → 3,97 s | 345 → 216 ms | 679 → 402 KB |
| Ferramenta | 72 → **84** | 96 → **100** | 5,16 → 3,64 s | 313 → 259 ms | 696 → 396 KB |
| Caderno | 83 → **91** | 96 → **100** | 4,00 → 3,17 s | 156 → 145 ms | 497 → 318 KB |
| Publicação | 79 → **91** | 96 → **100** | 3,52 → 2,90 s | 381 → 199 ms | 393 → 294 KB |
| Sobre | 84 → **93** | 96 → **100** | 3,72 → 3,05 s | 199 → 123 ms | 451 → 317 KB |

No **desktop (cenário B)**, Performance ficou entre 98 e 100 (antes 98–99), com LCP de 0,76 a 1,07 s. Accessibility ficou em 100 (antes 96).

Em todos os cenários: Best Practices 100, SEO 100 e CLS 0,000.

Transferência por tipo no cenário B (home, mobile): fontes 93 → 51 KB, imagens 295 → 118 KB, scripts 201 → 173 KB, documento 33 → 17 KB.

**Metas do correio:**

| Meta | Situação |
|---|---|
| Accessibility ≥ 95 | Atingida: 100 em todas as páginas e formatos. |
| SEO ≥ 95 | Atingida: 100. |
| CLS ≤ 0,1 | Atingida: 0. |
| Hidratação sem erros | Atingida (seção 5). |
| Sem rolagem horizontal | Atingida (seção 4). |
| Performance ≥ 90 | **Parcial.** Desktop: 98–100. Mobile no cenário B: 91–93 nas páginas sem hero fotográfico; 83–85 nas que têm hero. Sem gzip em produção, o mobile fica em 66–72. |
| LCP ≤ 2,5 s | **Não atingida no mobile simulado.** Desktop: 0,8–1,1 s. Mobile no cenário B: 2,9–4,0 s. |

O que ainda pesa no LCP mobile: o hero de cerca de 100 KB na rede de 1,6 Mbps, e cerca de 0,8 s de CPU (×4) para executar `react-dom` e o Inertia (106 KB gzip, inevitável na stack). Para baixar mais seria preciso reduzir a qualidade do hero ou trocá-lo por uma imagem menor no celular. Isso é uma decisão visual, não foi aplicada para não otimizar só pela nota.

## 4. Resultados por resolução

Playwright/Chromium, 11 páginas (home, Nossa Terra, 2 calculadoras, caderno, publicação longa, Sobre, Contribua, Privacidade, Minha Região, Calendário) em 7 larguras. No mobile, toque e DPR 2.

| Largura | Rolagem horizontal | Títulos cortados | Alvos < 24 px (soma das 11 páginas) |
|---|---|---|---|
| 320 px | 0 | 1 → 0 | 138 → 36 |
| 360 px | 0 | 0 | 39 |
| 390 px | 0 | 0 | 39 |
| 430 px | 0 | 0 | 40 |
| 768 px | 0 | 0 | 39 |
| 1024 px | 0 | 0 | 37 |
| 1440 px | 0 | 0 | 41 |

Os alvos restantes são links de texto isolados ("Saiba mais", links de fontes oficiais, crédito do rodapé) e checkboxes dentro de `<label>` clicável. Pelo critério 2.5.8 eles se enquadram nas exceções de espaçamento ou controle equivalente. Nas capturas a 320, 390, 768 e 1440 px a identidade visual está preservada.

## 5. Acessibilidade e calculadoras

- Corrigidos: contraste (seção 2), movimento reduzido, alvos do rodapé e do breadcrumb, quebra do cabeçalho e do título.
- Já estavam corretos e foram conferidos: labels associadas aos campos, `aria-invalid`/`aria-describedby` nos formulários, foco visível (`outline` terracota), `lang="pt-BR"`, um único `<h1>` por página, hero decorativo com `aria-hidden` e `alt=""`, e resultado das calculadoras numa região `aria-live="polite" aria-atomic="true"`, com `role="alert"` para erros e `role="status"` para pendências.
- **Hidratação (Chromium headless, 390 px):** 29 páginas (as 17 ferramentas mais home, Nossa Terra, 2 cadernos, publicação, Sobre, Contribua, Privacidade, Minha Região, Calendário, Ditados e Login) sem nenhum erro ou aviso de console.
- **17/17 calculadoras** recalculam depois da hidratação ao digitar `123,5` (vírgula decimal).
- **Admin:** login de um usuário criado **só na base SQLite descartável** do scratchpad, que nunca foi a base real. Depois do login, `/admin` carrega o chunk `admin-layout` sob demanda e a área principal renderiza sem erros.

## 6. Testes

| Verificação | Resultado |
|---|---|
| PHP | 191 aprovados e 2 ignorados, de 193 (+1: `PortalListingPayloadTest`, 40 asserções) |
| JS (calculadoras) | 26/26 |
| TypeScript | limpo |
| PHPStan nível 7 | 0 erros |
| Pint | limpo |
| Build cliente e SSR | ok |
| `git diff --check` (fora do `correio.md`) | limpo |

O `correio.md` continua com espaços finais nas linhas de cabeçalho; é texto do correio e não foi alterado.

## 7. Arquitetura para expansão (levantamento, nada implementado)

O que já é reaproveitável:

- `lib/regional-calculations.js`: funções puras (`calculateRegionalTool`, `IncompleteNumberError`, formatadores pt-BR de número, moeda e quantidade). São testáveis com `node --test` e servem a calculadoras e conversores.
- `lib/regional-tools-catalog.ts`: registro tipado com `ToolId` mais metadados de SEO (`seoTitle`, `about`, `method`).
- `components/regional-tool-calculator.tsx`: formulário com resultado ao vivo, já com a11y, cópia do resultado e campos declarativos (`fields`, `choices`, `unit`, `step`).
- `PortalPageHero`, `PortalSeo`/`JsonLd`, `PortalBreadcrumb` e o `PublicLayout`, que vale para qualquer página `portal/*`.

Sugestão para quando houver novas ferramentas ou jogos:

- Generalizar o catálogo para `kind: 'calculator' | 'converter' | 'utility' | 'game'`, mantendo URLs por slug.
- Extrair do `RegionalToolCalculator` um `ToolShell` (cabeçalho, "Como usar", "Como a conta é feita", relacionados) e deixar o miolo plugável.
- Carregar cada jogo como página Inertia própria, com o chunk sob demanda. O padrão de `resolve` desta etapa já evita que o bundle público cresça.
- Para o Truco online, o estado de partida exige servidor (WebSocket/Reverb e autoridade no backend). Isso não cabe no modelo atual de páginas estáticas e precisa de uma etapa de arquitetura própria.

## 8. Infraestrutura SSR (revisão; nada aplicado)

O Docker continua indisponível no host (`docker info` falha), por isso **a imagem não está homologada**.

O `Dockerfile` copia `bootstrap/ssr` inteiro, o que agora é necessário: os layouts sob demanda geraram chunks em `bootstrap/ssr/assets/`. `resources/fonts` não está no `.dockerignore`, então o build encontra as fontes.

Medições locais do SSR:

- `/health` responde `{"status":"OK"}`.
- RSS do processo Node: 88 MB ao iniciar e 141 MB depois de 200 renders.
- TTFB com SSR (mediana de 10): home 69 ms, caderno 49 ms, publicação 50 ms.

Proposta para o compose da infra, a aplicar só com autorização para a VPS:

```yaml
networks:
  desgarrados-ssr: { internal: true }        # rede dedicada, sem saída nem portas no host

services:
  desgarrados:
    networks: [infra-abrasil-network, desgarrados-ssr]
    environment:
      INERTIA_SSR_URL: http://desgarrados-ssr:13714
      INERTIA_SSR_TIMEOUT: 2                 # fallback para render no navegador se o SSR travar
  desgarrados-ssr:
    image: <mesma imagem do serviço desgarrados>
    command: ["node", "bootstrap/ssr/ssr.js"]
    user: www-data
    environment: { INERTIA_SSR_HOST: 0.0.0.0, INERTIA_SSR_PORT: 13714, NODE_OPTIONS: --max-old-space-size=192 }
    networks: [desgarrados-ssr]              # sem "ports:"; /render e /shutdown só na rede interna
    restart: unless-stopped
    healthcheck: { test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:13714/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"], interval: 30s, timeout: 3s, retries: 3, start_period: 10s }
    mem_limit: 256m                          # cerca de 1,8× o RSS medido após 200 renders
    cpus: 0.5
```

Como o `/shutdown` não tem autenticação, a garantia é a rede `internal` sem `ports:`. O worker e o scheduler não precisam entrar nessa rede.

Proposta para o nginx de produção (`server desgarrados.com.br`). É o maior ganho disponível, e é o cenário B da seção 3:

```nginx
gzip on; gzip_comp_level 5; gzip_min_length 1024; gzip_vary on; gzip_proxied any;
gzip_types text/css application/javascript application/json image/svg+xml text/xml application/xml;
location /build/assets/ { alias /var/www/desgarrados/build/assets/; try_files $uri =404; expires 1y; add_header Cache-Control "public, immutable"; }
location /images/ { try_files $uri =404; expires 30d; }
```

Validação na VPS:

```sh
curl -sI -H 'Accept-Encoding: gzip' https://desgarrados.com.br/ | grep -i content-encoding
curl -sI https://desgarrados.com.br/build/assets/<chunk>.js | grep -i cache-control
```

Rollback: remover as linhas e fazer `nginx -s reload`.

## 9. Pendências e limitações

- **Metas de mobile não atingidas:** Performance ≥ 90 e LCP ≤ 2,5 s (detalhes na seção 3). Dependem, em ordem: (1) do gzip e do cache no nginx de produção; (2) de uma decisão visual sobre a qualidade ou o tamanho do hero no celular.
- As métricas são de laboratório: uma execução por página, máquina WSL e throttling simulado. Não representam visitantes reais. Para isso seria preciso medir dados de campo (CrUX ou RUM), o que está fora desta etapa (sem analytics).
- Na primeira visita aparecem **dois overlays empilhados**: o diálogo "De que canto tu és?" e o banner de cookies. É fricção de UX pré-existente; mudar exige decidir o fluxo, fora do escopo desta etapa (sem nova navegação ou redesign).
- O `admin/dashboard.tsx` mantém o terracota original porque o contraste precisa ser revisto junto com o modo escuro do painel.
- A comparação "antes/depois" do HTML via servidor do worktree não serviu para o payload, porque o PHP do worktree resolvia as classes pelo `vendor` compartilhado. Por isso o payload foi comparado pelo kernel, com o mesmo método nos dois lados. As métricas Lighthouse "antes" foram coletadas antes de qualquer alteração em PHP e continuam válidas.
- O `node_modules` do Docker usa Node 22 e o host usa Node 24. Sem impacto observado, mas convém alinhar quando a imagem for homologada.
- Para regenerar as variantes do hero quando um hero mudar: redimensionar com GD (`imagecopyresampled` + `imagewebp` qualidade 72) para 640, 960 e 1280 px, salvando como `<nome>-<largura>.webp` ao lado do original.

## 10. Git

- Branch `main`. Commits locais: `f9186da` (DESG-02) e `af6c41f` (DESG-03). Nada foi enviado ao remoto.
- A DESG-04 **não está commitada**:
  - 31 arquivos modificados, já contando `executed.md` e o `correio.md` (texto do correio, que não foi alterado).
  - Novos: 12 variantes WebP em `public/images/brand/`, `resources/fonts/instrument-sans/` (3 WOFF2) e `tests/Feature/PortalListingPayloadTest.php`.
- `public/build` e `bootstrap/ssr` foram regerados localmente; são ignorados pelo Git.

## Histórico preservado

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
