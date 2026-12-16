<?php

namespace Tests\Feature;

use App\Actions\Agenda\DecideSubmission;
use App\Actions\Agenda\SubmitEvent;
use App\Enums\UserRole;
use App\Jobs\SendSubmissionDecision;
use App\Mail\EventSubmissionDecided;
use App\Models\EventSubmission;
use App\Models\EventSubmissionNotice;
use App\Models\RegionalEvent;
use App\Models\TerritorialUnit;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Illuminate\Support\Testing\Fakes\MailFake;
use Tests\TestCase;

/** DESG-23.1: one message for each final decision, and what it may and may not say. */
class EventSubmissionNoticeTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 'organizadora@exemplo.test';

    private const SECRET = 'MOTIVO-INTERNO';

    private User $editor;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(10, 0));
        TerritorialUnit::query()->forceCreate(['ibge_code' => 4322509, 'unit_type' => 'municipality', 'name' => 'Vacaria', 'state_code' => 'RS']);
        $this->editor = User::factory()->create(['name' => 'Editora Sigilosa']);
    }

    private function event(string $name = 'Feira da Serra', string $status = 'published'): RegionalEvent
    {
        return RegionalEvent::query()->forceCreate(['name' => $name, 'slug' => Str::slug($name), 'category' => 'Feiras e exposições', 'municipality' => 'Vacaria', 'municipality_code' => 4322509, 'state' => 'RS', 'starts_on' => '2027-01-10', 'source_name' => 'Prefeitura', 'source_url' => 'https://exemplo.test', 'verified_at' => '2026-12-01', 'status' => $status])->refresh();
    }

    /** @param array<string, mixed> $attributes */
    private function submission(string $type = 'event', ?RegionalEvent $event = null, array $attributes = []): EventSubmission
    {
        $proposed = match ($type) {
            'event' => ['name' => 'Baile da Virada & Cia', 'municipality_code' => 4322509, 'municipality' => 'Vacaria', 'state' => 'RS', 'category' => 'Bailes e fandangos', 'starts_on' => '2026-12-31', 'starts_at_time' => null, 'ends_on' => null, 'ends_at_time' => null, 'venue' => 'CTG Fictício', 'address' => null, 'organizer' => null, 'description' => null, 'admission' => null, 'additional_url' => null],
            'correction' => ['venue' => 'Galpão novo'],
            default => ['event_status' => 'cancelled'],
        };

        return EventSubmission::query()->create(['uuid' => (string) Str::uuid(), 'type' => $type, 'state' => 'review', 'regional_event_id' => $event?->id, 'proposed' => $proposed, 'original' => $event !== null ? SubmitEvent::snapshot($event) : null,
            'contact_email' => self::EMAIL, 'contact_hash' => EventSubmission::contactHash(self::EMAIL), 'confirmed_at' => now(), ...$attributes])->refresh();
    }

    private function decide(): DecideSubmission
    {
        return app(DecideSubmission::class);
    }

    private function text(EventSubmission $submission): string
    {
        return (new EventSubmissionDecided($submission->fresh(['event']) ?? $submission))->render();
    }

    private function work(EventSubmissionNotice $notice): void
    {
        (new SendSubmissionDecision($notice->id))->handle();
    }

    public function test_each_decision_says_what_happened_and_links_only_to_a_public_page(): void
    {
        Mail::fake();
        $approved = $this->decide()->approveEvent($this->submission(), $this->editor, $this->submission()->proposed, false, true);
        $page = route('regional-events.show', $approved->event);
        $text = $this->text($approved);
        $this->assertStringContainsString('aprovou o seu evento', $text);
        $this->assertStringContainsString('Baile da Virada & Cia', $text);
        $this->assertStringContainsString($page, $text);
        $this->get($page)->assertOk();

        // No longer public when the message leaves: no link.
        $approved->event?->forceFill(['status' => 'draft'])->save();
        $this->assertStringNotContainsString('http', $this->text($approved));

        $public = $this->event();
        $linked = $this->decide()->link($this->submission(), $this->editor, $public->id);
        $this->assertStringContainsString('já estava na agenda', $this->text($linked));
        $this->assertStringContainsString(route('regional-events.show', $public), $this->text($linked));

        // An event in review belongs to the editorial team: neither its name nor an address for it.
        $hidden = $this->event('Nome Ainda Sigiloso', 'review');
        $text = $this->text($this->decide()->link($this->submission(), $this->editor, $hidden->id));
        $this->assertStringNotContainsString('Sigiloso', $text);
        $this->assertStringNotContainsString('http', $text);

        $correction = $this->submission('correction', $public);
        $this->assertStringContainsString('atualizou o evento', $this->text($this->decide()->applyToEvent($correction, $this->editor, ['venue'], DecideSubmission::version($public))));
        $cancellation = $this->submission('cancellation', $public->refresh());
        $this->assertStringContainsString('marcou o evento como cancelado', $this->text($this->decide()->applyToEvent($cancellation, $this->editor, [], DecideSubmission::version($public->refresh()))));

        foreach (['event' => 'não publicar', 'correction' => 'não mudar o evento', 'cancellation' => 'não mudar o evento'] as $type => $expected) {
            $text = $this->text($this->decide()->reject($this->submission($type, $type === 'event' ? null : $public), $this->editor, self::SECRET));
            $this->assertStringContainsString($expected, $text);
            foreach ([self::SECRET, 'http', self::EMAIL, 'Editora Sigilosa', 'confirmar#'] as $private) {
                $this->assertStringNotContainsString($private, $text);
            }
        }
        // Eight decisions, eight messages: approved, linked twice, correction, cancellation and three rejections.
        Mail::assertSent(EventSubmissionDecided::class, 8);
        $this->assertSame(8, EventSubmissionNotice::query()->where('state', 'sent')->count());
    }

    public function test_a_decision_queues_one_message_after_the_commit_and_none_when_it_is_undone(): void
    {
        Queue::fake();
        $submission = $this->submission();
        try {
            DB::transaction(function () use ($submission): void {
                $this->decide()->reject($submission, $this->editor, self::SECRET);
                throw new \RuntimeException('desfeito');
            });
        } catch (\RuntimeException) {
        }
        Queue::assertNothingPushed();
        $this->assertSame(['review', 0], [$submission->refresh()->state, EventSubmissionNotice::query()->count()]);

        $this->decide()->reject($submission, $this->editor, self::SECRET);
        $this->decide()->reject($submission, $this->editor, 'outra vez');
        $this->decide()->approveEvent($submission, $this->editor, $submission->proposed, false, true);
        Queue::assertPushed(SendSubmissionDecision::class, 1);
        $job = Queue::pushed(SendSubmissionDecision::class)->first();
        $this->assertStringNotContainsString('exemplo.test', serialize($job));
        $this->assertStringNotContainsString(self::SECRET, serialize($job));

        // Even a second schedule for the same decision finds the same row.
        $this->expectException(UniqueConstraintViolationException::class);
        EventSubmissionNotice::query()->create(['event_submission_id' => $submission->id, 'decision' => 'rejected']);
    }

    public function test_a_repeated_job_sends_once_and_an_interrupted_one_is_not_repeated(): void
    {
        Queue::fake();
        Mail::fake();
        $this->decide()->reject($this->submission(), $this->editor, self::SECRET);
        $notice = EventSubmissionNotice::query()->firstOrFail();
        $this->work($notice);
        $this->work($notice);
        Mail::assertSent(EventSubmissionDecided::class, fn (EventSubmissionDecided $mail) => $mail->hasTo(self::EMAIL));
        Mail::assertSentCount(1);
        $this->assertSame(['sent', 1], [$notice->refresh()->state, $notice->attempts]);

        // Another worker is sending now: this one leaves it alone. Cut a while ago: nobody knows if it left.
        $notice->forceFill(['state' => 'sending', 'claimed_at' => now()->subSeconds(10)])->save();
        $this->work($notice);
        $this->assertSame('sending', $notice->refresh()->state);
        $this->travel(2)->minutes();
        $this->work($notice);
        $this->assertSame('uncertain', $notice->refresh()->state);
        $this->artisan('agenda:avisos', ['--falhos' => true])->assertSuccessful();
        $this->assertSame('uncertain', $notice->refresh()->state, 'only when a person accepts the risk of two messages');
        Mail::assertSentCount(1);
        $this->artisan('agenda:avisos', ['--incertos' => true])->assertSuccessful();
        $this->work($notice);
        Mail::assertSentCount(2);
    }

    public function test_a_failure_keeps_the_decision_and_private_data_out_of_the_log_and_can_be_tried_again(): void
    {
        Queue::fake();
        $submission = $this->decide()->reject($this->submission(), $this->editor, self::SECRET);
        $notice = EventSubmissionNotice::query()->firstOrFail();
        Log::spy();
        $mailer = app('mail.manager');
        Mail::shouldReceive('to')->twice()->andThrow(new \RuntimeException('550 <'.self::EMAIL.'> recusado'));
        $this->work($notice);
        $this->assertSame(['pending', 'RuntimeException', 1], [$notice->refresh()->state, $notice->getAttribute('last_error'), $notice->attempts]);
        $this->assertSame('rejected', $submission->refresh()->state);

        // The last attempt of the queue.
        $last = new SendSubmissionDecision($notice->id);
        $last->tries = 1;
        $last->handle();
        $this->assertSame('failed', $notice->refresh()->state);
        Log::shouldHaveReceived('warning')->twice()->withArgs(fn (string $message, array $context) => ! str_contains($message.json_encode($context), self::EMAIL));
        $this->artisan('agenda:avisos')->assertSuccessful();
        $this->assertSame('failed', $notice->refresh()->state);

        Mail::swap(new MailFake($mailer));
        $this->artisan('agenda:avisos', ['--falhos' => true])->assertSuccessful();
        Queue::assertPushed(SendSubmissionDecision::class, 2);
        $this->work($notice);
        Mail::assertSentCount(1);
        $this->assertSame('sent', $notice->refresh()->state);
    }

    public function test_what_the_queue_lost_is_queued_again_and_an_erased_contact_receives_nothing(): void
    {
        Queue::fake();
        Mail::fake();
        $submission = $this->decide()->reject($this->submission(), $this->editor, self::SECRET);
        $notice = EventSubmissionNotice::query()->firstOrFail();
        $this->artisan('agenda:avisos')->assertSuccessful();
        Queue::assertPushed(SendSubmissionDecision::class, 1);
        $this->travel(3)->hours();
        $this->artisan('agenda:avisos')->assertSuccessful();
        Queue::assertPushed(SendSubmissionDecision::class, 2);

        $this->travel(91)->days();
        $this->artisan('agenda:limpar-envios')->assertSuccessful();
        $this->assertNull($submission->refresh()->contact_email);
        $this->work($notice);
        Mail::assertNothingSent();
        $this->assertSame('skipped', $notice->refresh()->state);
        $submission->delete();
        $this->assertSame(0, EventSubmissionNotice::query()->count());
        $this->work($notice);
    }

    public function test_an_unconfirmed_request_gets_no_message_and_the_panel_shows_the_state(): void
    {
        Mail::fake();
        $this->decide()->reject($this->submission(attributes: ['state' => 'awaiting_email', 'confirmed_at' => null]), $this->editor, self::SECRET);
        $this->decide()->reject($this->submission(attributes: ['confirmed_at' => null]), $this->editor, self::SECRET);
        Mail::assertNothingSent();

        $submission = $this->decide()->reject($this->submission(), $this->editor, self::SECRET);
        $this->editor->forceFill(['role' => UserRole::Editor, 'email_verified_at' => now()])->save();
        $this->actingAs($this->editor->refresh())->get("/admin/agenda/envios/{$submission->id}")->assertInertia(fn ($page) => $page->where('notice.text', EventSubmissionNotice::STATES['sent']));
    }
}
