# SEO e links contextuais (DESG-24)

## Conferir

```bash
python3 -I tests/e2e/seo/rastrear.py http://127.0.0.1:8000 /tmp/relatorio.json
```

Segue o sitemap e os links internos, só com leituras, e sai com erro se achar link quebrado, canônica errada, metadado ausente ou repetido, página órfã ou vazia, JSON-LD inválido ou página sem SSR. Fora de produção o portal bloqueia os buscadores de propósito, por cabeçalho.

## Regras

- A primeira página de uma lista tem um só endereço, sem `?page=1`. As seguintes dizem "página N" no título. Página além da última responde 404.
- Sem eventos, a agenda fica oculta dos buscadores e fora do sitemap; volta sozinha com o primeiro evento publicado. O mesmo vale para os campeonatos.
- A imagem padrão de compartilhamento tem 1200×630 e informa as medidas, para o WhatsApp.

## "Veja também"

Uma linha de até três links no fim de textos, receitas e eventos. A lista por assunto está em `app/Support/ContextualLinks.php` e só mostra o que está aberto ao público: um rascunho citado ali aparece quando for publicado. Para mudar, edite a lista do assunto, do mais próximo ao mais distante. Nenhuma página é criada por causa dela.

| De | Para |
| --- | --- |
| Receitas de carne | Churrasco como encontro, conversor de peso, bovinos no Pampa |
| Pães, cucas e massas | Café colonial, conversor de peso, trigo |
| Chimarrão | Roda de mate, erva-mate, Truco |
| Causos e humor | Truco, roda de mate, quiz de cultura gaúcha |
| Vida campeira | Bovinos no Pampa, arrobas, calendário rural |
| Tradicionalismo e festas | Agenda (com eventos), quiz |
| Eventos | Custo da viagem, custo de combustível, pilcha |

## Recomendações ainda não feitas

- Fotos próprias ou com licença comprovada nos textos e nas receitas: hoje todos compartilham a mesma imagem no WhatsApp, e o Google exige foto para o resultado de receita.
- Os cinco cadernos com menos links (anedotas, causos, histórias, música e tradições) recebem o link do menu, do caminho de navegação e dos textos sem seção. Não criei blocos novos para eles, para não encher as páginas.
