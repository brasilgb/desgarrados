<?php

namespace Tests\Feature;

use App\Actions\Agenda\DecideSubmission;
use App\Jobs\SendSubmissionDecision;
use App\Mail\EventSubmissionDecided;
use App\Mail\EventSubmissionExpiring;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use App\Models\RegionalEvent;
use App\Models\TerritorialUnit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/** DESG-24: the proposed limits for requests nobody decided, and for the text of the decided ones. */
class EventSubmissionRetentionTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 'organizadora@exemplo.test';

    private User $editor;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        Mail::fake();
        config(['agenda.submissions.retention_enabled' => true]);
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(10, 10));
        TerritorialUnit::query()->forceCreate(['ibge_code' => 4322509, 'unit_type' => 'municipality', 'name' => 'Vacaria', 'state_code' => 'RS']);
        $this->editor = User::factory()->create();
    }

    /** @param array<string, mixed> $attributes */
    private function submission(array $attributes = []): EventSubmission
    {
        $path = 'agenda/envios/'.Str::uuid().'.webp';
        Storage::disk('local')->put($path, 'x');
        $submission = EventSubmission::query()->create(['uuid' => (string) Str::uuid(), 'type' => 'event', 'state' => 'review', 'confirmed_at' => now(),
            'proposed' => ['name' => 'Baile da Dona Fulana', 'municipality_code' => 4322509, 'municipality' => 'Vacaria', 'state' => 'RS', 'category' => 'Bailes e fandangos', 'starts_on' => '2027-03-31', 'starts_at_time' => null, 'ends_on' => null, 'ends_at_time' => null, 'venue' => 'Casa da Fulana', 'address' => 'Rua A, 1', 'organizer' => 'Fulana', 'description' => 'Ligue para Fulana', 'admission' => null, 'additional_url' => null],
            'justification' => 'Sou a Fulana', 'evidence_url' => 'https://exemplo.test/fulana', 'contact_email' => self::EMAIL, 'contact_hash' => EventSubmission::contactHash(self::EMAIL), 'image_path' => $path, 'image_width' => 10, 'image_height' => 10, ...$attributes])->refresh();
        $submission->record('confirmed', null, ['texto' => 'Fulana']);

        return $submission;
    }

    private function retain(): void
    {
        $this->artisan('agenda:retencao')->assertSuccessful();
    }

    public function test_it_does_nothing_until_the_policy_is_approved(): void
    {
        config(['agenda.submissions.retention_enabled' => false]);
        $this->assertFalse((bool) (require config_path('agenda.php'))['submissions']['retention_enabled'], 'off by default');
        $waiting = $this->submission();
        $this->travel(200)->days();
        $this->artisan('agenda:retencao')->expectsOutputToContain('desligada')->assertSuccessful();
        $this->artisan('agenda:retencao --simular')->expectsOutputToContain('1 aviso(s)')->assertSuccessful();
        $this->assertSame('review', $waiting->refresh()->state);
        $this->assertSame(0, EventSubmissionNotice::query()->count());
        Mail::assertNothingOutgoing();
    }

    public function test_a_request_without_a_decision_is_warned_once_and_erased_after_the_limit(): void
    {
        $submission = $this->submission();
        $this->travel(22)->days();
        $this->retain();
        Mail::assertNothingOutgoing();

        $this->travel(1)->days();
        $this->retain();
        $this->retain();
        Mail::assertSent(EventSubmissionExpiring::class, 1);
        Mail::assertSent(EventSubmissionExpiring::class, function (EventSubmissionExpiring $mail): bool {
            $text = $mail->render();

            return $mail->hasTo(self::EMAIL) && str_contains($text, '15/01/2027') && str_contains($text, 'Baile da Dona Fulana') && str_contains($text, '/divulgue-seu-evento');
        });

        $this->travel(6)->days();
        $this->retain();
        $this->assertSame('review', $submission->refresh()->state, 'day 29');

        $this->travel(1)->days();
        $this->retain();
        $submission->refresh();
        $this->assertSame(['expired', null, null, null, null, null], [$submission->state, $submission->contact_email, $submission->contact_hash, $submission->image_path, $submission->justification, $submission->evidence_url]);
        $this->assertSame([], Storage::disk('local')->allFiles('agenda/envios'));
        $this->assertStringNotContainsString('Fulana', (string) json_encode([DB::table('event_submissions')->get(), DB::table('event_submission_logs')->get(), DB::table('event_submission_notices')->get()]));
        $this->assertSame('Vacaria', $submission->proposed['municipality'], 'still counts by place and kind');
        $this->retain();
        Mail::assertSentCount(1);
    }

    public function test_the_time_of_the_warning_is_always_respected(): void
    {
        // Already old when the limits are turned on: first the warning, then the days it promises.
        $old = $this->submission(['confirmed_at' => now()->subDays(300)]);
        $this->retain();
        $this->travel(6)->days();
        $this->retain();
        $this->assertSame('review', $old->refresh()->state);
        $this->travel(1)->days();
        $this->retain();
        $this->assertSame('expired', $old->refresh()->state);

        // A warning still in the queue holds the request; one that failed for good does not hold it forever.
        Queue::fake();
        $stuck = $this->submission(['confirmed_at' => now()->subDays(300)]);
        $this->retain();
        $this->travel(60)->days();
        $this->retain();
        $this->assertSame('review', $stuck->refresh()->state);
        $stuck->notices()->update(['state' => 'failed', 'updated_at' => now()]);
        $this->travel(7)->days();
        $this->retain();
        $this->assertSame('expired', $stuck->refresh()->state);
    }

    public function test_a_decision_wins_over_the_warning_and_over_the_limit(): void
    {
        Queue::fake();
        $submission = $this->submission(['confirmed_at' => now()->subDays(25)]);
        $this->retain();
        app(DecideSubmission::class)->reject($submission, $this->editor, 'Motivo');
        foreach (EventSubmissionNotice::query()->orderBy('id')->get() as $notice) {
            (new SendSubmissionDecision($notice->id))->handle();
        }
        Mail::assertNotSent(EventSubmissionExpiring::class);
        Mail::assertSent(EventSubmissionDecided::class, 1);
        $this->assertSame('rejected', $submission->refresh()->notice?->decision, 'the panel shows the decision, not the warning');
        $this->travel(30)->days();
        $this->retain();
        $this->assertSame('rejected', $submission->refresh()->state);
    }

    public function test_decided_requests_lose_the_text_after_ninety_days_and_the_public_event_stays(): void
    {
        $submission = $this->submission();
        app(DecideSubmission::class)->approveEvent($submission, $this->editor, $submission->proposed, true, true);
        $event = RegionalEvent::query()->firstOrFail();
        $before = $event->getAttributes();
        $this->travel(90)->days();
        $this->retain();
        $this->assertNull($submission->refresh()->anonymized_at);

        $this->travel(1)->days();
        $this->retain();
        $submission->refresh();
        $this->assertNotNull($submission->anonymized_at);
        $this->assertStringNotContainsString('Fulana', (string) json_encode([DB::table('event_submissions')->get(), DB::table('event_submission_logs')->get()]));
        $this->assertSame([$event->id, $this->editor->id, 'approved'], [$submission->regional_event_id, $submission->decided_by, $submission->state]);
        $this->assertSame($before, $event->refresh()->getAttributes());
        Storage::disk('public')->assertExists((string) $event->image_path);
        $this->get(route('regional-events.show', $event))->assertOk()->assertSee('Baile da Dona Fulana');
        $logs = $submission->logs()->count();
        $this->retain();
        $this->assertSame($logs, $submission->logs()->count(), 'only once');
    }

    public function test_the_panel_opens_expired_requests_and_shows_the_limit_of_the_open_ones(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]));
        $open = $this->submission();
        $this->get(route('admin.event-submissions.show', $open))->assertInertia(fn ($page) => $page->where('deadline', fn (string $date) => str_starts_with($date, '2027-01-15')));
        $open->forceFill(['confirmed_at' => now()->subDays(40)])->save();
        $this->retain();
        $this->travel(8)->days();
        $this->retain();
        $this->get(route('admin.event-submissions.show', $open))->assertInertia(fn ($page) => $page->where('submission.state', 'expired')->where('submission.proposed.name', EventSubmission::ERASED_NAME)->where('deadline', null));
    }
}
