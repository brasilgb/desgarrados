<?php

declare(strict_types=1);

namespace App\Http\Requests\Games;

use App\Enums\PlayerReportReason;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Who may report depends on the table (PlayerReportController). */
class ReportNicknameRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['seat' => ['required', 'integer', 'between:0,5'], 'reason' => ['required', Rule::enum(PlayerReportReason::class)]];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['reason.required' => 'Escolha o motivo da denúncia.'];
    }
}
