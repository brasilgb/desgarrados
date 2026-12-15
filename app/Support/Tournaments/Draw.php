<?php

declare(strict_types=1);

namespace App\Support\Tournaments;

/**
 * The draw, and nothing else: the same seed and the same number of entries always give the same bracket, so
 * anyone can repeat it (docs/campeonatos.md has the recipe). The entries are only their registration numbers.
 */
final class Draw
{
    public static function seed(): string
    {
        return bin2hex(random_bytes(32));
    }

    public static function commitment(string $seed): string
    {
        return hash('sha256', $seed);
    }

    public static function rounds(int $entries): int
    {
        return (int) ceil(log(max(2, $entries), 2));
    }

    /**
     * Fisher–Yates, from the last to the first. The number of each step is the first 13 hexadecimal digits of
     * HMAC-SHA256(step, seed).
     *
     * @return list<int> The numbers 1 to `$entries`, in the order drawn.
     */
    public static function shuffle(int $entries, string $seed): array
    {
        $order = range(1, $entries);
        for ($step = $entries - 1; $step > 0; $step--) {
            $chosen = (int) hexdec(substr(hash_hmac('sha256', (string) $step, $seed), 0, 13)) % ($step + 1);
            [$order[$step], $order[$chosen]] = [$order[$chosen], $order[$step]];
        }

        return array_values($order);
    }

    /**
     * First round. Who has no opponent advances, and these places are spread over the whole bracket.
     *
     * @return list<array{int, int|null}>
     */
    public static function bracket(int $entries, string $seed): array
    {
        $bits = self::rounds($entries) - 1;
        $pairings = 2 ** $bits;
        $order = self::shuffle($entries, $seed);
        $byes = [];
        for ($index = 0; $index < 2 * $pairings - $entries; $index++) {
            // The bits of the number backwards: 0, half, a quarter, three quarters…
            $byes[$bits === 0 ? 0 : (int) bindec(strrev(str_pad(decbin($index), $bits, '0', STR_PAD_LEFT)))] = true;
        }
        $bracket = [];
        for ($position = 0; $position < $pairings; $position++) {
            $home = (int) array_shift($order);
            $bracket[] = [$home, isset($byes[$position]) ? null : array_shift($order)];
        }

        return $bracket;
    }
}
