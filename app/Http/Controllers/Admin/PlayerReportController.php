<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Actions\Players\ChangePlayerStatus;
use App\Actions\Players\ReplaceNickname;
use App\Enums\PlayerReportStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ResolvePlayerReportRequest;
use App\Models\PlayerReport;
use App\Services\AdminAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

/** Decides the reports of a nickname. One decision answers every report waiting about the same nickname. */
class PlayerReportController extends Controller
{
    public function resolve(ResolvePlayerReportRequest $request, PlayerReport $report, ReplaceNickname $replace, ChangePlayerStatus $status, AdminAudit $audit): RedirectResponse
    {
        $decision = PlayerReportStatus::from($request->validated('decision'));
        $player = $report->reported;
        if ($decision === PlayerReportStatus::Suspended && $player === null) {
            return back()->with('error', 'Convidados não têm conta para suspender.');
        }

        $decided = DB::transaction(function () use ($request, $report, $decision, $player, $replace, $status, $audit): bool {
            $same = fn (): Builder => PlayerReport::query()->where('status', PlayerReportStatus::Pending)->where('nickname_key', $report->nickname_key)->where('reported_id', $report->reported_id);
            $count = $same()->lockForUpdate()->count();
            if ($count === 0) {
                return false;
            }
            $same()->update(['status' => $decision, 'resolved_by' => $request->user()->id, 'resolved_at' => now()]);

            match ($decision) {
                PlayerReportStatus::Renamed => $replace->handle($report->nickname, $player),
                PlayerReportStatus::Suspended => $player->user->is_active ? $status->suspend($request->user(), $player->user, $request->validated('reason')) : null,
                default => null,
            };
            // The trail never expires, so it keeps the account and the decision, not the nickname.
            $audit->record($request->user(), 'games.report_'.$decision->value, $player?->user, array_filter(['reports' => $count, 'motive' => $report->reason->value, 'reason' => $request->validated('reason')]));

            return true;
        }, 3);

        return $decided
            ? back()->with('success', match ($decision) {
                PlayerReportStatus::Renamed => 'Apelido trocado e bloqueado.',
                PlayerReportStatus::Suspended => 'Conta suspensa.',
                default => 'Denúncia arquivada.',
            })
            : back()->with('error', 'Esta denúncia já foi decidida.');
    }
}
