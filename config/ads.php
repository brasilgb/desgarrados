<?php

return [
    // Header with the two-letter country of the visitor, written by the CDN or by the web server (docs/publicidade.md).
    // Empty: the country is unknown, and no ads are shown to anyone (App\Support\Ads\AdCountries).
    'country_header' => env('ADS_COUNTRY_HEADER', ''),
];
