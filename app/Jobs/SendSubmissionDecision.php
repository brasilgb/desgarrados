<?php

namespace App\Jobs;

use App\Mail\EventSubmissionDecided;
use App\Mail\EventSubmissionExpiring;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Tells who sent a request what was decided, once. The queue carries only the number of the notice; the
 * row is claimed before sending, so a repeated job, or two workers, send one message. A run cut in the
 * middle of the sending is not repeated: a missing message is better than the same one twice.
 */
class SendSubmissionDecision implements ShouldQueueAfterCommit
{
    use Queueable;

    public int $tries = 4;

    /** @var list<int> */
    public array $backoff = [60, 300, 1800];

    public int $timeout = 60;

    public function __construct(public readonly int $noticeId) {}

    public function handle(): void
    {
        $submission = DB::transaction(fn (): ?EventSubmission => $this->claim());
        if ($submission === null) {
            return;
        }
        try {
            Mail::to((string) $submission->contact_email)->send($submission->state === 'review' ? new EventSubmissionExpiring($submission) : new EventSubmissionDecided($submission));
        } catch (Throwable $exception) {
            $last = $this->attempts() >= $this->tries;
            $this->notice()->where('state', 'sending')->update(['state' => $last ? 'failed' : 'pending', 'last_error' => mb_substr($exception::class, 0, 120), 'updated_at' => now()]);
            // Not rethrown: the failed_jobs table would keep the message of the transport, with the address.
            Log::warning('Event submission decision not sent.', ['event_submission_notice_id' => $this->noticeId, 'exception' => $exception::class, 'attempt' => $this->attempts()]);
            if (! $last && $this->job !== null) {
                $this->release($this->backoff[$this->attempts() - 1] ?? 1800);
            }

            return;
        }
        $this->notice()->update(['state' => 'sent', 'sent_at' => now(), 'last_error' => null, 'updated_at' => now()]);
    }

    /** The process was stopped (time limit, or no more attempts): what was being sent stays uncertain. */
    public function failed(?Throwable $exception): void
    {
        $this->notice()->where('state', 'sending')->update(['state' => 'uncertain', 'updated_at' => now()]);
        $this->notice()->where('state', 'pending')->update(['state' => 'failed', 'last_error' => $exception !== null ? mb_substr($exception::class, 0, 120) : null, 'updated_at' => now()]);
    }

    /** The request to tell about, when this run is the one that sends. */
    private function claim(): ?EventSubmission
    {
        $notice = $this->notice()->lockForUpdate()->first();
        if ($notice?->state === 'sending' && $notice->claimed_at?->lte(now()->subSeconds($this->timeout))) {
            $notice->forceFill(['state' => 'uncertain'])->save();
        }
        if ($notice?->state !== 'pending') {
            return null;
        }
        $submission = EventSubmission::query()->with('event')->find($notice->event_submission_id);
        if ($submission?->contact_email === null || $submission->confirmed_at === null || $submission->state !== ($notice->decision === EventSubmissionNotice::EXPIRING ? 'review' : $notice->decision)) {
            $notice->forceFill(['state' => 'skipped'])->save();

            return null;
        }
        $notice->forceFill(['state' => 'sending', 'claimed_at' => now(), 'attempts' => $notice->attempts + 1])->save();

        return $submission;
    }

    /** @return Builder<EventSubmissionNotice> */
    private function notice(): Builder
    {
        return EventSubmissionNotice::query()->whereKey($this->noticeId);
    }
}
