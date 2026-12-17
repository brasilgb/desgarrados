# Lista para o lançamento (DESG-24)

Este servidor é de desenvolvimento: nada aqui foi publicado. Os comandos estão em `docs/producao.md`; esta é a ordem e o que precisa ser decidido.

## Decidir antes

- [ ] Política de Privacidade com o texto da agenda, e a retenção (`docs/proposta-privacidade-agenda.md`)
- [ ] Controlador, canal de contato e data de vigência preenchidos no painel
- [ ] Prazo das cópias de segurança (proposta: 30 dias)
- [ ] Lotes da fila editorial (`docs/fila-editorial.md`)
- [ ] Autorização do MTG para os calendários

## Preparar

- [ ] **Variáveis:** seção 1 de `producao.md`. `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` com https e `APP_KEY` de sempre
- [ ] **Desligados:** `AGENDA_AUTO_PUBLISH=false`, `AGENDA_FORMULARIO=false`, `AGENDA_RETENCAO=false`, AdSense e Pix
- [ ] **SMTP:** `MAIL_*`, com SPF, DKIM e DMARC; teste só para um endereço seu
- [ ] **Imagem de produção:** construir e ensaiar em um ambiente de testes separado. **Ainda não foi feito**
- [ ] **Cópia e restauração:** seção 2, com prova em um banco novo
- [ ] **HTTPS e Nginx:** seção 5, com limite de 12 MB e `/internal/` fechado

## Publicar

- [ ] **Migrações** com a imagem nova, antes de trocar os contêineres
- [ ] Volume de `public/` recriado, `storage:link`, Nginx recarregado
- [ ] **Permissões:** comandos como `www-data`; `storage` e `bootstrap/cache` graváveis
- [ ] **Worker** e **agendador**, um agendador só. `php artisan schedule:list` mostra as tarefas `agenda:*`
- [ ] **SSR:** `curl -s https://…/ | grep -c '<h1'` responde 1
- [ ] **Cache:** `/build/assets/` por um ano; páginas sem cache de CDN
- [ ] Conferência da seção 8 e `tests/e2e/seo/rastrear.py` no endereço final

## Abrir aos poucos

1. Portal com o conteúdo já publicado.
2. No dia seguinte, um lote da fila por vez.
3. Agenda com eventos aprovados, um a um.
4. `AGENDA_FORMULARIO=true`, depois da política e do SMTP.
5. `AGENDA_RETENCAO=true`, depois de `agenda:retencao --simular`.

## Acompanhar

- [ ] `/up` consultado a cada minuto por um serviço externo
- [ ] `docker compose logs app worker scheduler`, `queue:failed` e `agenda:avisos` todo dia na primeira semana
- [ ] Espaço em disco e validade do certificado
- [ ] Sitemap enviado ao Search Console

## Voltar atrás

Seção 11 de `producao.md`: volta só a imagem, **sem** `migrate:rollback`. Para fechar só o formulário, `AGENDA_FORMULARIO=false` e recrie o `app`. Um texto publicado pela fila volta a rascunho pelo editor.
