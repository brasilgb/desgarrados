<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use App\Models\GameRoom;
use Illuminate\Foundation\Http\FormRequest;

class CloseGameRoomRequest extends FormRequest
{
    public function authorize(): bool
    {
        $room = $this->route('room');

        return $room instanceof GameRoom && ($this->user()?->can('close', $room) ?? false);
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:5', 'max:500']];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['reason' => 'motivo'];
    }
}
