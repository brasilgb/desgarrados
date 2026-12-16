<?php

return [
    // Addresses of the reverse proxies in front of the portal, separated by commas (IP or CIDR). Without them, behind a proxy, Laravel
    // sees every visitor with the address of the proxy: rate limits are shared by everybody and links come out as http (docs/producao.md).
    // Empty: no proxy is trusted. Never use "*" when the application can be reached without passing through the proxy.
    'proxies' => env('TRUSTED_PROXIES'),
];
