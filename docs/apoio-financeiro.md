# Apoie o Desgarrados: apoio voluntário por Pix estático

Etapa: DESG-08.1 (15/12/2026). Situação: **implementado e desativado** até o Pix ser cadastrado no painel.

O Desgarrados é um projeto pessoal, independente dos sistemas comerciais da ABrasil Sistemas. O apoio usa um único QR Code permanente do Mercado Pago, sem valor definido. Não há integração com API, cobrança, webhook, conciliação nem credencial.

## Como funciona

- `/apoie` mostra o QR Code e o código Pix copia e cola. A pessoa escolhe o valor no app do banco, sem cadastro nem identificação.
- O portal **não sabe quem pagou, nem se alguém pagou**, e por isso não mostra confirmação. Os recebimentos são acompanhados na conta do Mercado Pago.
- Os links discretos (rodapé, menu do celular e fim das partidas) só aparecem com o apoio ativo.
- É separado das contribuições editoriais (`/contribua`) e não dá vantagem em jogos.

## Como ativar

1. No app do Mercado Pago, gere o QR Code Pix da conta **sem definir valor** e copie o código copia e cola.
2. Entre em `/admin/apoios` (somente administradores).
3. Cole o código e salve **sem ativar**. O portal gera o QR Code a partir dele.
4. Leia o QR Code da tela com o app do banco. Confira se o recebedor é o mesmo que o painel mostra para o código.
5. Marque "Mostrar o Pix em /apoie" e salve.
6. Faça um Pix de valor baixo pelo QR Code e outro pelo copia e cola, e confira os dois no Mercado Pago.

O código contém a chave Pix, que fica visível para qualquer visitante. Prefira uma chave aleatória a CPF, telefone ou e-mail.

## Peças

| Arquivo | Papel |
|---|---|
| `app/Support/SupportPix.php` | Lê a configuração e decide se o apoio está no ar: chave ligada e código presente. Gera o QR Code (PNG) com a biblioteca `bacon/bacon-qr-code`. |
| `app/Support/PixCode.php` | Confere o código colado: formato BR Code, soma de verificação, chave Pix presente, uso permanente e sem valor. |
| `app/Http/Controllers/SupportController.php` | `/apoie` e `/apoie/qr-code`. |
| `app/Http/Controllers/Admin/SupportSettingsController.php` | `/admin/apoios`. |

A configuração fica em `portal_settings` (`support_enabled`, `support_pix_code`) e não é enviada às outras páginas. O QR Code é desenhado a cada acesso, sem arquivo nem serviço externo. Com o apoio desativado, só administradores o acessam.

Alterações ficam em `admin_audit_logs` (`support.updated`, `support.enabled`, `support.disabled`), sem a chave Pix.

## Limites

- O QR Code e o copia e cola vêm do mesmo código, então não podem divergir. O passo 4 continua necessário para conferir se a conta é a certa.
- Códigos dinâmicos (com URL no lugar da chave), de uso único ou com valor são recusados.

## Decisões do responsável

- Tratamento fiscal dos valores recebidos, com um contador.
- Menção ao apoio nos Termos de Uso, se desejada.
