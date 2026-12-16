<?php

namespace App\Jobs;

use App\Mail\ConfirmEventSubmission;
use App\Models\EventSubmission;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

/**
 * Makes a new link and sends it. The token exists only here and in the e-mail: the queue carries just the
 * number of the request, and the database only a hash.
 */
class SendSubmissionConfirmation implements ShouldQueueAfterCommit
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [60, 300];

    public int $timeout = 60;

    public function __construct(public readonly int $submissionId) {}

    public function handle(): void
    {
        $token = Str::random(64);
        $submission = DB::transaction(function () use ($token): ?EventSubmission {
            $submission = EventSubmission::query()->whereKey($this->submissionId)->where('state', 'awaiting_email')->lockForUpdate()->first();
            $submission?->forceFill(['token_hash' => hash('sha256', $token), 'token_expires_at' => now()->addHours((int) config('agenda.submissions.token_hours'))])->save();

            return $submission;
        });
        if ($submission?->contact_email === null) {
            return;
        }
        try {
            Mail::to($submission->contact_email)->send(new ConfirmEventSubmission($submission, $token));
        } catch (Throwable $exception) {
            // Transport errors often repeat the address: only the kind of error is kept.
            Log::warning('Event submission confirmation not sent.', ['event_submission_id' => $submission->id, 'exception' => $exception::class, 'attempt' => $this->attempts()]);
            if ($this->attempts() < $this->tries && $this->job !== null) {
                $this->release($this->backoff[$this->attempts() - 1] ?? 300);
            }
        }
    }
}
