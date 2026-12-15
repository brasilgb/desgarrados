<?php

declare(strict_types=1);

/* Laravel for the load test. Refuses any database that is not the temporary one. */

use Illuminate\Contracts\Console\Kernel;

require '/app/vendor/autoload.php';
$app = require '/app/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (config('database.connections.mysql.database') !== 'desgarrados_bench' || config('database.connections.mysql.host') !== 'mysql') {
    throw new RuntimeException('Só roda no banco temporário do teste de carga.');
}
