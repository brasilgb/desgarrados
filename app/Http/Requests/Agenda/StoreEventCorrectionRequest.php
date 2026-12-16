<?php

namespace App\Http\Requests\Agenda;

use App\Actions\Agenda\SubmitEvent;
use App\Models\RegionalEvent;
use App\Support\Agenda\EventFieldRules;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/** "Informar correção ou cancelamento" of a published event. */
class StoreEventCorrectionRequest extends FormRequest
{
    /** Before any validation: an event that is not on the portal answers as one that does not exist. */
    public function authorize(): bool
    {
        abort_unless($this->event()->status === 'published', 404);

        return true;
    }

    private function event(): RegionalEvent
    {
        $event = $this->route('event');
        abort_unless($event instanceof RegionalEvent, 404);

        return $event;
    }

    /** @return list<string> the fields that differ from the agenda, after the same cleaning on both sides */
    private function changedFields(): array
    {
        $current = EventFieldRules::normalized(SubmitEvent::snapshot($this->event()));
        $sent = fn (string $field): mixed => $field === 'ends_on' && $this->input('ends_on') === $this->input('starts_on') ? null : $this->input($field);

        return array_values(array_filter(array_keys(EventFieldRules::rules()), fn (string $field) => ! is_scalar($sent($field) ?? '') || (string) $sent($field) !== (string) $current[$field]));
    }

    public function isTrapped(): bool
    {
        return $this->filled('website');
    }

    protected function prepareForValidation(): void
    {
        $this->merge(EventFieldRules::prepare($this->only(['name', 'venue', 'address', 'organizer', 'description', 'justification'])));
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        if ($this->isTrapped()) {
            return [];
        }
        $fields = $this->input('type') === 'correction' ? EventFieldRules::rules((string) $this->event()->category) : [];
        if ($fields !== []) {
            // Many events of the agenda have no place yet: that must not stop a correction of the date.
            $fields['venue'] = ['nullable', 'string', 'max:255'];
            // What the person did not touch is not theirs to fix, such as a long text the editors wrote.
            foreach (array_diff(array_keys($fields), $this->changedFields(), ['municipality_code', 'starts_on']) as $field) {
                $fields[$field] = ['nullable'];
            }
        }

        return [
            'type' => ['required', 'in:correction,cancellation'],
            ...$fields,
            'justification' => ['required', 'string', 'min:10', 'max:2000'],
            'evidence_url' => ['nullable', 'string', 'url:http,https', 'max:2048', 'not_regex:~^https?://[^/?#]*@~i'],
            'contact_email' => ['required', 'string', 'email:rfc', 'max:255'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [...EventFieldRules::messages(), 'evidence_url.*' => 'Informe um endereço completo, começando com https://.'];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return EventFieldRules::attributes();
    }

    /** @return list<callable> */
    public function after(): array
    {
        return $this->isTrapped() || $this->input('type') !== 'correction' || array_intersect($this->changedFields(), ['starts_on', 'ends_on', 'starts_at_time', 'ends_at_time']) === [] ? [] : [fn (Validator $validator) => EventFieldRules::checkDates($validator, $this->all(), mustBeUpcoming: false)];
    }
}
