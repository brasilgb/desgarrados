<?php

namespace App\Services\Agenda;

use Closure;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/**
 * Reads a public address for the importer, and nothing else.
 *
 * - only http and https, ports 80 and 443, no user or password in the address;
 * - every address the name resolves to must be public (no loopback, private, link-local, reserved or
 *   cloud metadata ranges), and the connection is pinned to an address that was checked (DNS rebinding);
 * - redirects are followed by hand, at most config('agenda.max_redirects'), each one checked again;
 * - the body is read up to config('agenda.max_bytes') and the request has a timeout;
 * - nothing received is ever executed: adapters only parse text.
 */
class SafeFetcher
{
    /** @var Closure(string): list<string> */
    private Closure $resolver;

    /** @param  (Closure(string): list<string>)|null  $resolver  host => IP addresses; replaceable in tests */
    public function __construct(?Closure $resolver = null)
    {
        $this->resolver = $resolver ?? fn (string $host): array => self::resolve($host);
    }

    /**
     * @param  array{etag?: string|null, last_modified?: string|null}  $conditions
     *
     * @throws FetchFailed
     */
    public function fetch(string $url, int $timeout = 20, array $conditions = []): FetchResult
    {
        $current = $url;
        // One budget for the whole read, redirects included: always shorter than the job timeout.
        $deadline = microtime(true) + min(90, max(5, $timeout * 2));
        for ($hop = 0; $hop <= (int) config('agenda.max_redirects', 3); $hop++) {
            [$host, $port, $ip] = $this->check($current);
            // The request goes to the exact host that was checked and pinned ("evil.com." would escape the pin).
            $current = self::withHost($current, $host);
            $left = (int) floor($deadline - microtime(true));
            if ($left < 2) {
                throw new FetchFailed('A fonte demorou demais para responder.', transient: true);
            }
            $headers = ['User-Agent' => (string) config('agenda.user_agent'), 'Accept' => 'text/calendar, application/ld+json, text/html, application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5'];
            if ($hop === 0 && filled($conditions['etag'] ?? null)) {
                $headers['If-None-Match'] = (string) $conditions['etag'];
            }
            if ($hop === 0 && filled($conditions['last_modified'] ?? null)) {
                $headers['If-Modified-Since'] = (string) $conditions['last_modified'];
            }

            $max = (int) config('agenda.max_bytes');
            $tooBig = false;
            try {
                // cURL handler: the connection goes to the checked address (CURLOPT_RESOLVE). The body stops
                // downloading as soon as it passes the limit, whatever the server declared.
                $response = Http::withHeaders($headers)->timeout(min($timeout, $left))->connectTimeout(min(10, $timeout, $left))
                    ->withOptions([
                        'allow_redirects' => false,
                        'curl' => [CURLOPT_RESOLVE => ["{$host}:{$port}:{$ip}"]],
                        'progress' => function ($total, $downloaded) use ($max, &$tooBig): void {
                            if ($downloaded > $max || $total > $max) {
                                $tooBig = true;
                                throw new FetchFailed('Conteúdo grande demais (mais de '.$max.' bytes).');
                            }
                        },
                    ])
                    ->get($current);
            } catch (FetchFailed $failure) {
                throw $failure;
            } catch (ConnectionException $exception) {
                if ($tooBig) {
                    throw new FetchFailed('Conteúdo grande demais (mais de '.$max.' bytes).');
                }
                throw new FetchFailed('A fonte não respondeu: '.mb_substr($exception->getMessage(), 0, 200), transient: true);
            } catch (\Throwable $exception) {
                if ($tooBig) {
                    throw new FetchFailed('Conteúdo grande demais (mais de '.$max.' bytes).');
                }
                throw $exception;
            }

            // Defence in depth: the address actually reached must be the one checked.
            $reached = (string) ($response->handlerStats()['primary_ip'] ?? '');
            if ($reached !== '' && ($reached !== $ip || ! self::isPublic($reached))) {
                throw new FetchFailed('Endereço recusado: a conexão não foi para o endereço conferido.');
            }
            $status = $response->status();
            if ($status >= 300 && $status < 400 && $status !== 304) {
                $location = $response->header('Location');
                if ($location === '') {
                    throw new FetchFailed("Redirecionamento {$status} sem destino.");
                }
                $current = self::absolute($current, $location);

                continue;
            }
            if ($status === 304) {
                return new FetchResult(304, '', '', $current, $response->header('ETag') ?: null, $response->header('Last-Modified') ?: null);
            }
            if ($status === 429 || $status >= 500) {
                throw new FetchFailed("A fonte respondeu {$status}.", transient: true, status: $status);
            }
            if ($status >= 400) {
                throw new FetchFailed("A fonte respondeu {$status}.", status: $status);
            }

            $body = $response->body();
            if (strlen($body) > $max) {
                throw new FetchFailed('Conteúdo grande demais (mais de '.$max.' bytes).', status: $status);
            }

            return new FetchResult($status, $body, strtolower(trim(explode(';', $response->header('Content-Type'))[0])), $current, $response->header('ETag') ?: null, $response->header('Last-Modified') ?: null);
        }

        throw new FetchFailed('Redirecionamentos demais.');
    }

    /**
     * @return array{0: string, 1: int, 2: string} host, port and the checked IP to connect to
     *
     * @throws FetchFailed
     */
    public function check(string $url): array
    {
        $parts = parse_url($url);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower(rtrim((string) ($parts['host'] ?? ''), '.'));
        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            throw new FetchFailed('Endereço recusado: só http ou https.');
        }
        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new FetchFailed('Endereço recusado: usuário ou senha no endereço.');
        }
        $port = (int) ($parts['port'] ?? ($scheme === 'https' ? 443 : 80));
        if (! in_array($port, [80, 443], true)) {
            throw new FetchFailed('Endereço recusado: porta não permitida.');
        }
        $literal = trim($host, '[]');
        $addresses = filter_var($literal, FILTER_VALIDATE_IP) ? [$literal] : ($this->resolver)($host);
        if ($addresses === []) {
            throw new FetchFailed('O nome da fonte não foi encontrado.', transient: true);
        }
        foreach ($addresses as $address) {
            if (! self::isPublic($address)) {
                throw new FetchFailed('Endereço recusado: aponta para uma rede interna ou reservada.');
            }
        }

        return [$host, $port, $addresses[0]];
    }

    public static function isPublic(string $ip): bool
    {
        // IPv4 written inside IPv6 (::ffff:10.0.0.1) is judged as the IPv4 it is.
        if (preg_match('/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i', $ip, $mapped)) {
            $ip = $mapped[1];
        }
        if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return false;
        }
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
            $long = ip2long($ip);
            foreach ([['100.64.0.0', 10], ['192.0.0.0', 24], ['198.18.0.0', 15], ['0.0.0.0', 8], ['169.254.0.0', 16], ['127.0.0.0', 8], ['224.0.0.0', 4], ['240.0.0.0', 4], ['192.0.2.0', 24], ['198.51.100.0', 24], ['203.0.113.0', 24]] as [$network, $bits]) {
                $mask = -1 << (32 - $bits);
                if (($long & $mask) === (ip2long($network) & $mask)) {
                    return false;
                }
            }

            return true;
        }
        $packed = (string) inet_pton($ip);

        $hex = bin2hex($packed);

        // Only global unicast 2000::/3, minus 6to4 (2002::/16), Teredo (2001:0::/32) and documentation (2001:db8::/32).
        // Everything else (::/96 IPv4-compatible, 100::/64, fc00::/7, fe80::/10, fec0::/10, ff00::/8, 64:ff9b::/96) is refused.
        return (ord($packed[0]) & 0xE0) === 0x20
            && ! str_starts_with($hex, '2002') && ! str_starts_with($hex, '20010000') && ! str_starts_with($hex, '20010db8');
    }

    /** Same address with the host as checked (lower case, no final dot), so cURL uses the pinned entry. */
    private static function withHost(string $url, string $host): string
    {
        $parts = parse_url($url) ?: [];
        $path = ($parts['path'] ?? '/').(isset($parts['query']) ? '?'.$parts['query'] : '');
        $literal = filter_var(trim($host, '[]'), FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) ? '['.trim($host, '[]').']' : $host;

        return strtolower((string) ($parts['scheme'] ?? 'https')).'://'.$literal.(isset($parts['port']) ? ':'.$parts['port'] : '').$path;
    }

    /** @return list<string> */
    private static function resolve(string $host): array
    {
        $addresses = gethostbynamel($host) ?: [];
        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $record) {
            if (isset($record['ipv6'])) {
                $addresses[] = $record['ipv6'];
            }
        }

        return array_values(array_unique($addresses));
    }

    private static function absolute(string $base, string $location): string
    {
        if (preg_match('~^https?://~i', $location)) {
            return $location;
        }
        $parts = parse_url($base);
        $origin = ($parts['scheme'] ?? 'https').'://'.($parts['host'] ?? '').(isset($parts['port']) ? ':'.$parts['port'] : '');
        if (str_starts_with($location, '//')) {
            return ($parts['scheme'] ?? 'https').':'.$location;
        }
        if (str_starts_with($location, '/')) {
            return $origin.$location;
        }
        $path = (string) ($parts['path'] ?? '/');

        return $origin.substr($path, 0, (int) strrpos($path, '/') + 1).$location;
    }
}
