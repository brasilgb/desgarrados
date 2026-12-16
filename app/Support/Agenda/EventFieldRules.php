<?php

namespace App\Support\Agenda;

use App\Models\TerritorialUnit;
use App\Services\Agenda\EventNormalizer;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Validation\Rule;

/** The public fields of an event, with the same rules when the public sends them and when an editor approves. */
final class EventFieldRules
{
    /**
     * @param  string|null  $currentCategory  an older category the event already has, also accepted
     * @return array<string, mixed>
     */
    public static function rules(?string $currentCategory = null): array
    {
        return [
            'name' => ['required', 'string', 'min:4', 'max:180'],
            'municipality_code' => ['required', 'integer', Rule::exists('territorial_units', 'ibge_code')->where('unit_type', 'municipality')],
            'category' => ['required', 'string', Rule::in([...EventNormalizer::categories(), ...($currentCategory !== null ? [$currentCategory] : [])])],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'starts_at_time' => ['nullable', 'date_format:H:i', 'required_with:ends_at_time'],
            'ends_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'ends_at_time' => ['nullable', 'date_format:H:i'],
            'venue' => ['required', 'string', 'min:2', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'organizer' => ['nullable', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:1000'],
            'admission' => ['nullable', 'in:free,paid'],
            'additional_url' => ['nullable', 'string', 'url:http,https', 'max:2048', 'not_regex:~^https?://[^/?#]*@~i'],
        ];
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return [
            'municipality_code.*' => 'Escolha o município na lista.',
            'category.in' => 'Escolha uma categoria da lista.',
            'ends_on.after_or_equal' => 'O fim não pode ser antes do início.',
            'starts_at_time.required_with' => 'Para informar o horário de fim, informe também o de início.',
            'additional_url.*' => 'Informe um endereço completo, começando com https://.',
        ];
    }

    /** @return array<string, string> */
    public static function attributes(): array
    {
        return ['name' => 'nome do evento', 'municipality_code' => 'município', 'category' => 'categoria', 'starts_on' => 'data de início', 'starts_at_time' => 'horário de início', 'ends_on' => 'data de fim', 'ends_at_time' => 'horário de fim',
            'venue' => 'local', 'address' => 'endereço', 'organizer' => 'organização', 'description' => 'descrição', 'admission' => 'entrada', 'additional_url' => 'link oficial', 'contact_email' => 'e-mail', 'image' => 'imagem', 'justification' => 'explicação', 'evidence_url' => 'link da fonte'];
    }

    /**
     * What one rule alone cannot see: an event of one day that ends before it starts, and dates too far away.
     *
     * @param  array<string, mixed>  $data
     */
    public static function checkDates(Validator $validator, array $data, bool $mustBeUpcoming = true): void
    {
        if ($validator->errors()->hasAny(['starts_on', 'ends_on', 'starts_at_time', 'ends_at_time'])) {
            return;
        }
        $start = (string) $data['starts_on'];
        $end = filled($data['ends_on'] ?? null) ? (string) $data['ends_on'] : $start;
        $today = CarbonImmutable::now((string) config('agenda.timezone'));
        if ($mustBeUpcoming && $end < $today->toDateString()) {
            $validator->errors()->add('starts_on', 'Este evento já terminou. A agenda recebe eventos de hoje em diante.');
        }
        if ($start > $today->addYears(2)->toDateString()) {
            $validator->errors()->add('starts_on', 'Informe uma data nos próximos dois anos.');
        }
        if ($end > CarbonImmutable::parse($start)->addDays(120)->toDateString()) {
            $validator->errors()->add('ends_on', 'Um evento pode durar até 120 dias na agenda.');
        }
        if ($end === $start && filled($data['ends_at_time'] ?? null) && filled($data['starts_at_time'] ?? null) && $data['ends_at_time'] <= $data['starts_at_time']) {
            $validator->errors()->add('ends_at_time', 'No mesmo dia, o fim precisa ser depois do início. Se passa da meia-noite, informe o dia seguinte como data de fim.');
        }
    }

    /**
     * Text without tags before it is checked: "<b></b>" is not a name of seven letters.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function prepare(array $input): array
    {
        foreach (['name', 'venue', 'address', 'organizer', 'description', 'justification'] as $key) {
            if (is_string($input[$key] ?? null)) {
                $input[$key] = EventNormalizer::clean($input[$key]) ?: null;
            }
        }

        return $input;
    }

    /**
     * The fields of an event in the form that clean() gives, so that only real differences are found.
     *
     * @param  array<string, mixed>  $snapshot
     * @return array<string, mixed>
     */
    public static function normalized(array $snapshot): array
    {
        $values = self::prepare($snapshot);
        if (($values['ends_on'] ?? null) === $values['starts_on']) {
            $values['ends_on'] = null;
        }

        return $values;
    }

    /**
     * Plain text, blanks as null, and the name of the municipality from the IBGE catalogue.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function clean(array $data): array
    {
        $unit = TerritorialUnit::query()->where('unit_type', 'municipality')->where('ibge_code', (int) $data['municipality_code'])->firstOrFail(['ibge_code', 'name', 'state_code']);
        $line = fn (string $key): ?string => filled($data[$key] ?? null) && ($text = EventNormalizer::clean((string) $data[$key])) !== '' ? $text : null;
        $plain = fn (string $key): ?string => filled($data[$key] ?? null) ? (string) $data[$key] : null;

        return [
            'name' => $line('name') ?? '', 'municipality_code' => (int) $unit->ibge_code, 'municipality' => (string) $unit->name, 'state' => (string) $unit->state_code,
            'category' => (string) $data['category'], 'starts_on' => (string) $data['starts_on'], 'starts_at_time' => $plain('starts_at_time'),
            // The end of an event of one day is its own day: nothing to store.
            'ends_on' => $plain('ends_on') === $data['starts_on'] ? null : $plain('ends_on'), 'ends_at_time' => $plain('ends_at_time'),
            'venue' => $line('venue'), 'address' => $line('address'), 'organizer' => $line('organizer'), 'description' => $line('description'), 'admission' => $plain('admission'), 'additional_url' => $plain('additional_url'),
        ];
    }
}
