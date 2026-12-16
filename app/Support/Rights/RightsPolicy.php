<?php

namespace App\Support\Rights;

use Illuminate\Validation\Rule;

/**
 * What the portal accepts as proof that it may publish a text or a file (docs/politica-editorial.md).
 *
 * Own work needs nothing else. Work of other people needs the author, where it came from and why
 * publishing is allowed, all checked by a person. Being available on the internet, or crediting the
 * author, is never enough.
 */
class RightsPolicy
{
    public const TYPES = [
        'own' => 'Produção própria do Desgarrados',
        'contribution' => 'Contribuição recebida pelo formulário do portal',
        'public_domain' => 'Domínio público',
        'licensed' => 'Licença livre, com uso comercial permitido',
        'authorized' => 'Autorização expressa do titular',
    ];

    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const WITHDRAWN = 'withdrawn';

    public const STATUSES = [self::PENDING => 'Em revisão', self::APPROVED => 'Aprovada', self::WITHDRAWN => 'Retirada por direitos autorais'];

    public const FIELDS = ['rights_type', 'rights_status', 'rights_author', 'rights_source', 'rights_source_url', 'rights_license', 'rights_evidence', 'rights_checked_at'];

    /** Free licences that allow commercial use. NC (no commercial use) and ND (no changes) are refused. */
    private const FREE_LICENSE = '/^(cc0( 1\.0)?|cc[ -]by(-sa)?[ -][1-4]\.\d( .*)?)$/i';

    private const REQUIRED = [
        'own' => [],
        'contribution' => ['rights_evidence'],
        'public_domain' => ['rights_author', 'rights_source', 'rights_evidence', 'rights_checked_at'],
        'licensed' => ['rights_author', 'rights_source_url', 'rights_license', 'rights_checked_at'],
        'authorized' => ['rights_author', 'rights_evidence', 'rights_checked_at'],
    ];

    private const LABELS = [
        'rights_author' => 'o nome do autor', 'rights_source' => 'a fonte original', 'rights_source_url' => 'o endereço da fonte',
        'rights_license' => 'a licença', 'rights_evidence' => 'a comprovação', 'rights_checked_at' => 'a data da verificação',
    ];

    /**
     * Why something may not be published, by field; empty when it may.
     *
     * @param  array<string, mixed>  $rights
     * @return array<string, string>
     */
    public static function problems(array $rights): array
    {
        $type = $rights['rights_type'] ?? null;
        if (! is_string($type) || ! isset(self::TYPES[$type])) {
            return ['rights_type' => 'Informe a situação autoral antes de publicar.'];
        }
        $problems = [];
        foreach (self::REQUIRED[$type] as $field) {
            if (blank($rights[$field] ?? null)) {
                $problems[$field] = 'Informe '.self::LABELS[$field].' antes de publicar.';
            }
        }
        if ($type === 'licensed' && filled($rights['rights_license'] ?? null) && ! self::acceptsLicense((string) $rights['rights_license'])) {
            $problems['rights_license'] = 'Esta licença não permite uso comercial ou adaptação. São aceitas CC0, CC BY e CC BY-SA, com a versão.';
        }
        if (($rights['rights_status'] ?? null) !== self::APPROVED) {
            $problems['rights_status'] = 'A revisão autoral precisa estar aprovada para publicar.';
        }

        return $problems;
    }

    public static function acceptsLicense(string $license): bool
    {
        return preg_match(self::FREE_LICENSE, trim($license)) === 1;
    }

    /** @return array<string, list<mixed>> */
    public static function rules(): array
    {
        return [
            'rights_type' => ['nullable', Rule::in(array_keys(self::TYPES))],
            'rights_status' => ['nullable', Rule::in(array_keys(self::STATUSES))],
            'rights_author' => ['nullable', 'string', 'max:180'],
            'rights_source' => ['nullable', 'string', 'max:255'],
            'rights_source_url' => ['nullable', 'url', 'max:2048', 'regex:/^https?:\/\//i'],
            'rights_license' => ['nullable', 'string', 'max:80'],
            'rights_evidence' => ['nullable', 'string', 'max:2000'],
            'rights_checked_at' => ['nullable', 'date', 'before_or_equal:today'],
        ];
    }

    /** @return array{types: array<string, string>, statuses: array<string, string>, required: array<string, list<string>>} */
    public static function options(): array
    {
        return ['types' => self::TYPES, 'statuses' => self::STATUSES, 'required' => self::REQUIRED];
    }
}
