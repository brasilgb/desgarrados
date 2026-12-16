FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --no-scripts --ignore-platform-req=ext-*

FROM node:22-bookworm-slim AS node

# O plugin Vite do Wayfinder executa `php artisan wayfinder:generate` durante o build, então o estágio precisa de PHP e Node.
FROM php:8.4-cli AS frontend
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
COPY --from=vendor /app/vendor ./vendor
# Gera o cliente (public/build) e o bundle SSR autocontido (bootstrap/ssr/ssr.js, sem node_modules).
RUN php artisan package:discover --ansi && npm run build:ssr

# Estágio final (padrão do `docker compose build`): PHP-FPM, worker e scheduler.
FROM php:8.4-fpm
RUN apt-get update && apt-get install -y --no-install-recommends git curl libpng-dev libjpeg62-turbo-dev libwebp-dev libonig-dev libxml2-dev libzip-dev libicu-dev zip unzip && docker-php-ext-configure gd --with-jpeg --with-webp && docker-php-ext-install pdo_mysql mbstring exif pcntl bcmath gd zip intl opcache && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
# O portal aceita fotos de até 5 MB e 6000x6000; o padrão do PHP pararia em 2 MB, e girar uma foto desse tamanho ocupa 290 MB.
# Sem display_startup_errors = Off, um corpo acima de 8 MB responderia 200 com um aviso do PHP, e não 413.
RUN printf '%s\n' 'expose_php = Off' 'upload_max_filesize = 6M' 'post_max_size = 8M' 'memory_limit = 384M' 'display_errors = Off' 'display_startup_errors = Off' 'log_errors = On' > /usr/local/etc/php/conf.d/desgarrados.ini
WORKDIR /var/www/html
COPY --from=vendor /app/vendor ./vendor
COPY . .
RUN composer dump-autoload --no-dev --optimize --no-interaction && mkdir -p /opt/public-build storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache && chown -R www-data:www-data storage bootstrap/cache
COPY --from=frontend /app/public/build /opt/public-build
# SSR do Inertia: só o binário do Node e o bundle. O processo roda num serviço próprio
# (`node bootstrap/ssr/ssr.js`); o PHP-FPM continua igual e cai para renderização no navegador se ele parar.
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=frontend --chown=www-data:www-data /app/bootstrap/ssr ./bootstrap/ssr
COPY docker-entrypoint.sh /usr/local/bin/infra-entrypoint
RUN chmod +x /usr/local/bin/infra-entrypoint
ENTRYPOINT ["infra-entrypoint"]
CMD ["php-fpm", "-F"]
