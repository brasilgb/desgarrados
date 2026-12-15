<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Enums\PlayerReportStatus;
use App\Models\GameRoom;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ResolvePlayerReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('moderateReports', GameRoom::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'decision' => ['required', Rule::enum(PlayerReportStatus::class)->except([PlayerReportStatus::Pending])],
            'reason' => ['nullable', 'string', 'max:500', Rule::requiredIf($this->input('decision') === PlayerReportStatus::Suspended->value)],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['decision' => 'decisão', 'reason' => 'motivo'];
    }
}
