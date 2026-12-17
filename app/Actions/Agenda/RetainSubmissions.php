<?php

namespace App\Actions\Agenda;

use App\Jobs\SendSubmissionDecision;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use App\Support\Agenda\EventImage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The proposed life of a request that nobody decided, and of the free text of the decided ones (DESG-24).
 * Off until the privacy policy is approved: config agenda.submissions.retention_enabled.
 *
 * The public event is another record and is never touched here.
 */
class RetainSubmissions
{
    /** What stays of a request: enough to count and compare requests, nothing a person wrote. */
    private const KEPT = ['municipality_code', 'municipality', 'state', 'category', 'starts_on', 'ends_on', 'event_status'];

    /** @return array{warned: int, expired: int, anonymized: int} */
    public function run(bool $simulate = false): array
    {
        return ['warned' => $this->warn($simulate), 'expired' => $this->expire($simulate), 'anonymized' => $this->anonymizeDecided($simulate)];
    }

    /** Tells the person before the request is erased. One row per request: repeating the command sends nothing again. */
    private function warn(bool $simulate): int
    {
        $query = EventSubmission::query()->where('state', 'review')->where('confirmed_at', '<=', now()->subDays(self::days('undecided_days') - self::days('undecided_warning_days')))
            ->whereDoesntHave('notices', fn (Builder $notice) => $notice->where('decision', EventSubmissionNotice::EXPIRING));
        if ($simulate) {
            return $query->count();
        }
        $warned = 0;
        $query->chunkById(200, function ($submissions) use (&$warned): void {
            foreach ($submissions as $submission) {
                $notice = DB::transaction(function () use ($submission): ?EventSubmissionNotice {
                    $fresh = EventSubmission::query()->whereKey($submission->id)->where('state', 'review')->lockForUpdate()->first();

                    return $fresh === null ? null : EventSubmissionNotice::query()->firstOrCreate(['event_submission_id' => $fresh->id, 'decision' => EventSubmissionNotice::EXPIRING]);
                });
                if ($notice === null || ! $notice->wasRecentlyCreated) {
                    continue;
                }
                $warned++;
                try {
                    SendSubmissionDecision::dispatch($notice->id);
                } catch (Throwable $exception) {
                    // Stays pending: agenda:avisos queues it again, and the request does not expire before that.
                    Log::warning('Event submission warning not queued.', ['event_submission_notice_id' => $notice->id, 'exception' => $exception::class]);
                }
            }
        });

        return $warned;
    }

    /** Past the limit, and with the days of the warning counted from when it left, or definitely could not. */
    private function expire(bool $simulate): int
    {
        $warnedBefore = now()->subDays(self::days('undecided_warning_days'));
        $query = EventSubmission::query()->where('state', 'review')->where('confirmed_at', '<=', now()->subDays(self::days('undecided_days')))
            ->whereHas('notices', fn (Builder $notice) => $notice->where('decision', EventSubmissionNotice::EXPIRING)
                ->where(fn (Builder $sent) => $sent->where(fn (Builder $done) => $done->where('state', 'sent')->where('sent_at', '<=', $warnedBefore))
                    ->orWhere(fn (Builder $lost) => $lost->whereIn('state', ['failed', 'uncertain', 'skipped'])->where('updated_at', '<=', $warnedBefore))));
        if ($simulate) {
            return $query->count();
        }
        $expired = 0;
        $query->chunkById(200, function ($submissions) use (&$expired): void {
            foreach ($submissions as $submission) {
                $image = DB::transaction(function () use ($submission): string|false|null {
                    // An editor may have decided a moment ago: their decision wins.
                    $fresh = EventSubmission::query()->whereKey($submission->id)->where('state', 'review')->lockForUpdate()->first();
                    if ($fresh === null) {
                        return false;
                    }
                    $image = $fresh->image_path;
                    $fresh->forceFill(['state' => 'expired', 'decided_at' => now(), 'image_path' => null, 'contact_email' => null, 'contact_hash' => null]);
                    $this->erase($fresh);
                    $fresh->record('expired');

                    return $image;
                });
                if ($image !== false) {
                    EventImage::delete($image);
                    $expired++;
                }
            }
        });

        return $expired;
    }

    /** The same limit of the contact: after it, the history keeps what happened, not what was written. */
    private function anonymizeDecided(bool $simulate): int
    {
        $query = EventSubmission::query()->whereNotNull('decided_at')->where('decided_at', '<', now()->subDays(self::days('contact_days')))->whereNull('anonymized_at');
        if ($simulate) {
            return $query->count();
        }
        $count = 0;
        $query->chunkById(200, function ($submissions) use (&$count): void {
            foreach ($submissions as $submission) {
                DB::transaction(function () use ($submission): void {
                    $this->erase($submission);
                    $submission->record('anonymized');
                });
                $count++;
            }
        });

        return $count;
    }

    private function erase(EventSubmission $submission): void
    {
        $keep = fn (array $values): array => [...array_intersect_key($values, array_flip(self::KEPT)), 'name' => EventSubmission::ERASED_NAME];
        $submission->forceFill([
            'proposed' => $keep($submission->proposed), 'original' => null,
            'justification' => null, 'evidence_url' => null, 'decision_note' => null, 'token_hash' => null, 'token_expires_at' => null,
            'contact_email' => null, 'contact_hash' => null, 'anonymized_at' => now(),
        ])->save();
        // The differences of a correction repeat the text; the history keeps the action, who and when.
        $submission->logs()->update(['details' => null]);
    }

    private static function days(string $key): int
    {
        return max(1, (int) config("agenda.submissions.{$key}"));
    }
}
