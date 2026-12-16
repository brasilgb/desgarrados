<?php

namespace App\Http\Requests\Agenda;

use App\Support\Agenda\EventFieldRules;
use App\Support\Agenda\EventImage;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

/** "Divulgue seu evento": the public data of a new event, the private contact and an optional picture. */
class StoreEventSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** A bot that fills the trap gets the same answer as a person; nothing is validated or stored. */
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
        return $this->isTrapped() ? [] : [
            ...EventFieldRules::rules(),
            'contact_email' => ['required', 'string', 'email:rfc', 'max:255'],
            'image' => ['nullable', 'file', 'mimetypes:image/jpeg,image/png,image/webp', 'max:5120'],
            'image_rights' => ['exclude_without:image', 'accepted'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [...EventFieldRules::messages(), 'image.max' => 'A imagem pode ter até 5 MB.', 'image.*' => 'Envie uma imagem JPEG, PNG ou WebP de até 5 MB.', 'image_rights.accepted' => 'Para enviar a imagem, confirme que você pode autorizar o uso.'];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return EventFieldRules::attributes();
    }

    /** @return list<callable> */
    public function after(): array
    {
        return $this->isTrapped() ? [] : [function (Validator $validator): void {
            EventFieldRules::checkDates($validator, $this->all());
            $image = $this->file('image');
            if ($image instanceof UploadedFile && ! $validator->errors()->has('image') && ($problem = EventImage::problem($image)) !== null) {
                $validator->errors()->add('image', $problem);
            }
        }];
    }
}
