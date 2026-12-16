# Política editorial e direitos autorais

Vale para textos, versos, letras, áudios, vídeos, fotografias, ilustrações e documentos publicados no Desgarrados. A versão para o público fica em `/direitos-autorais`.

Este documento orienta a equipe. Não substitui parecer de advogado em caso duvidoso.

## Regra geral

Só vai ao ar o que o portal **pode provar** que tem direito de publicar, inclusive com anúncios na página. Na dúvida, não publique.

Não bastam: a obra estar na internet, citar o autor, ser antiga, ser conhecida, outro site já ter publicado.

## O que pode ser publicado

| Tipo de autoria | Exemplo | O que registrar |
| --- | --- | --- |
| Produção própria | Texto escrito pela equipe, ilustração feita para o portal | Nada além de escolher este tipo |
| Contribuição recebida | Relato enviado pelo formulário, com os termos aceitos | Preenchido pelo sistema |
| Domínio público | Conto de Simões Lopes Neto, morto em 1916 | Autor, fonte, por que está em domínio público, data da verificação |
| Licença livre | Fotografia CC BY-SA 4.0 | Autor, endereço da fonte, licença, data da verificação |
| Autorização expressa | Poema cedido pelo autor | Autor, onde está guardada a autorização, data da verificação |

Fatos, datas e informações não têm dono. Podem ser contados **com palavras próprias**, com as fontes indicadas.

## O que não publicar

- Letra de música, poema, conto, capítulo ou reportagem de terceiro, inteiro ou em trecho longo, sem autorização.
- Gravação, vídeo, fotografia ou ilustração sem origem e licença comprovadas.
- Licenças com `NC` (sem uso comercial) ou `ND` (sem adaptação): o portal pode ter anúncios e redimensiona imagens.
- Texto de outro site com algumas palavras trocadas.
- Material de autor desconhecido sem prova de que o prazo terminou.

## Domínio público no Brasil

Pela [Lei 9.610/1998](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm):

- **Autor conhecido:** 70 anos contados de 1º de janeiro do ano seguinte à morte. Obra póstuma segue o mesmo prazo (art. 41).
- **Obra em coautoria indivisível:** conta da morte do último coautor (art. 42).
- **Obra anônima ou sob pseudônimo:** 70 anos contados de 1º de janeiro do ano seguinte à primeira publicação (art. 43).
- **Fotografia e obra audiovisual:** 70 anos contados de 1º de janeiro do ano seguinte à divulgação (art. 44).
- **Sem sucessores, ou de autor desconhecido,** com ressalva dos conhecimentos étnicos e tradicionais (art. 45).

Confira cada camada em separado. O poema pode estar livre e a tradução, o arranjo, a gravação, as notas da edição ou a fotografia da página não (arts. 14 e 89 em diante). Prefira a edição original e transcreva sem as notas do editor moderno.

A etiqueta “Public domain” do Wikimedia Commons é só a afirmação de quem enviou o arquivo. Para o portal, vale uma destas provas:

1. fotógrafo identificado, morto há mais de 70 anos; ou
2. publicação identificada (livro, revista, jornal) há mais de 70 anos.

“Autor desconhecido, por volta de 1910” não basta.

## Licenças livres aceitas

CC0, CC BY e CC BY-SA, com a versão. Confira a licença **na página do autor**, não em uma cópia. A página mostra autor, licença com link, origem e o aviso de que a imagem foi redimensionada.

## Citação

Trecho curto, entre aspas, com autor e fonte, e só o necessário para comentar ou explicar (art. 46, III). O texto precisa se sustentar sem a citação.

## Conteúdo original

- Leia as fontes, feche, escreva. Depois confira fatos e datas.
- Use mais de uma fonte e indique todas em “Fontes e referências”.
- Trecho igual ao da fonte com mais de dez palavras seguidas: reescreva ou cite.
- Sobre obra protegida, escreva **a respeito** dela: contexto, autor, recepção. Não a reproduza.

## Revisão antes de publicar

1. Escolha o tipo de autoria no formulário da publicação.
2. Não sendo produção própria, preencha os campos pedidos e marque a revisão como **Aprovada** depois de conferir.
3. Confira cada imagem na biblioteca: o registro é do arquivo, não da publicação.
4. Salve. Faltando prova, o portal recusa a publicação e diz o que falta. Rascunho pode ser salvo incompleto.

A trava fica no modelo de dados: vale para o painel, as ações em lote, o agendamento, o importador e a restauração de versões. Arquivo sem comprovação vai para o acervo privado, fora das pastas públicas.

**Importador** (`desgarrados:editorial-import`): cada item do acervo traz o registro `rights`. Sem ele, o texto entra como rascunho. Imagem com licença livre é lida direto da página do Commons; domínio público exige a prova no arquivo do acervo. O que foi retirado não volta por atualização.

## Pedido de remoção

1. O pedido chega por `/contato` e aparece em Mensagens, no painel.
2. Confira: endereço da página, obra, relação de quem pede com a obra, e-mail.
3. Havendo dúvida razoável, arquive a publicação **no mesmo dia** e analise depois.
4. Procedente: no formulário, situação **Retirada por direitos autorais**, com o motivo em “Comprovação”, e estado editorial **Arquivado**. Para imagem, faça o mesmo em “Editar registro”, na biblioteca.
5. Confira que o endereço responde “conteúdo retirado” (código 410).
6. Responda a quem pediu, com o resultado.

Não exija documento pessoal de início. Peça só o que faltar para decidir.

## Auditoria

```
php artisan desgarrados:auditoria-autoral                # só mostra
php artisan desgarrados:auditoria-autoral --relatorio=/tmp/inventario.json
php artisan desgarrados:auditoria-autoral --aplicar      # copia e retira
```

Com `--aplicar`, o comando grava uma cópia de tudo em `storage/app/private/auditoria-autoral/<data>/`, classifica o que consegue provar e arquiva o resto. Nada é apagado do banco. O que ficar “sem comprovação” e for produção própria volta ao ar depois de registrado no painel.

Rode **uma vez em cada instalação** que já tinha conteúdo antes desta política, primeiro sem `--aplicar`.
