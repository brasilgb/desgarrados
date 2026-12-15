<?php

declare(strict_types=1);

namespace App\Support;

/** Reads a static Pix "Copia e Cola" (BR Code, EMV TLV format), to catch a wrong paste before it is published. */
final class PixCode
{
    /** @param array<int, string> $fields */
    private function __construct(private readonly array $fields, private readonly bool $checksumValid) {}

    public static function parse(string $code): ?self
    {
        // Lengths count characters in the standard, but some banks count bytes in accented names.
        foreach (['UTF-8', '8bit'] as $encoding) {
            $fields = self::read($code, $encoding);
            if ($fields !== null && ($fields[0] ?? null) === '01' && array_key_last($fields) === 63) {
                return new self($fields, strtoupper($fields[63]) === self::checksum(substr($code, 0, -4)));
            }
        }

        return null;
    }

    /** Why this code cannot be the permanent Pix of the support page, or null when it can. */
    public static function problem(string $code): ?string
    {
        $pix = self::parse($code);

        return match (true) {
            $pix === null => 'Este não é um código Pix copia e cola válido. Copie o código completo no app do Mercado Pago.',
            ! $pix->checksumValid => 'O código Pix está incompleto ou foi alterado. Copie de novo no app do Mercado Pago.',
            $pix->account() === null => 'Este código não tem uma chave Pix. Use um Pix estático, e não uma cobrança gerada para um pagamento.',
            ($pix->fields[1] ?? '') === '12' => 'Este código vale para um único pagamento. Use um Pix estático permanente.',
            (float) ($pix->fields[54] ?? '0') > 0 => 'Este código tem um valor definido. Gere um Pix sem valor, para cada pessoa escolher quanto contribuir.',
            default => null,
        };
    }

    /** Name of the receiver written in the code, shown to the administrator for checking. */
    public function receiver(): string
    {
        return $this->fields[59] ?? '';
    }

    /** The Pix key, or null when the code has none (dynamic charges carry a URL instead). */
    private function account(): ?string
    {
        for ($id = 26; $id <= 51; $id++) {
            $account = self::read($this->fields[$id] ?? '', 'UTF-8') ?? [];
            if (strtolower($account[0] ?? '') === 'br.gov.bcb.pix') {
                return ($account[1] ?? '') === '' ? null : $account[1];
            }
        }

        return null;
    }

    /** @return array<int, string>|null */
    private static function read(string $data, string $encoding): ?array
    {
        $fields = [];
        $length = mb_strlen($data, $encoding);
        for ($offset = 0; $offset < $length;) {
            $header = mb_substr($data, $offset, 4, $encoding);
            if (preg_match('/^\d{4}$/D', $header) !== 1) {
                return null;
            }
            $size = (int) substr($header, 2);
            if ($offset + 4 + $size > $length) {
                return null;
            }
            $fields[(int) substr($header, 0, 2)] = mb_substr($data, $offset + 4, $size, $encoding);
            $offset += 4 + $size;
        }

        return $fields;
    }

    /** CRC-16/CCITT-FALSE, the checksum of the last field. */
    private static function checksum(string $data): string
    {
        $crc = 0xFFFF;
        foreach (str_split($data) as $char) {
            $crc ^= ord($char) << 8;
            for ($bit = 0; $bit < 8; $bit++) {
                $crc = ($crc & 0x8000) !== 0 ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
            }
        }

        return sprintf('%04X', $crc);
    }
}
