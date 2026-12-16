<?php

namespace Tests\Feature;

use App\Actions\Agenda\ConfirmSubmission;
use App\Actions\Agenda\DecideSubmission;
use App\Enums\UserRole;
use App\Jobs\SendSubmissionConfirmation;
use App\Mail\ConfirmEventSubmission;
use App\Models\EventSource;
use App\Models\EventSubmission;
use App\Models\RegionalEvent;
use App\Models\TerritorialUnit;
use App\Models\User;
use App\Support\Agenda\EventImage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** DESG-23: "Divulgue seu evento", corrections and cancellations sent by the public. */
class EventSubmissionTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 'organizadora@exemplo.test';

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        Mail::fake();
        Storage::fake('local');
        Storage::fake('public');
        $this->travelTo(now('America/Sao_Paulo')->setDate(2026, 12, 16)->setTime(10, 0));
        foreach ([[4322509, 'Vacaria'], [4314407, 'Pelotas']] as [$code, $name]) {
            TerritorialUnit::query()->forceCreate(['ibge_code' => $code, 'unit_type' => 'municipality', 'name' => $name, 'state_code' => 'RS']);
        }
    }

    /**
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    private function data(array $changes = []): array
    {
        return ['name' => 'Baile da Virada', 'municipality_code' => '4322509', 'category' => 'Bailes e fandangos', 'starts_on' => '2026-12-31', 'venue' => 'CTG de teste', 'contact_email' => self::EMAIL, ...$changes];
    }

    private function user(UserRole $role = UserRole::Editor): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role, 'email_verified_at' => now()])->save();

        return $user->refresh();
    }

    private function lastToken(): string
    {
        return explode('#', Mail::sent(ConfirmEventSubmission::class)->last()->link)[1];
    }

    /** @param array<string, mixed> $changes */
    private function confirmed(array $changes = []): EventSubmission
    {
        Cache::flush();
        $this->post('/divulgue-seu-evento', $this->data($changes))->assertSessionHasNoErrors()->assertRedirect('/divulgue-seu-evento/verifique-seu-email');
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $this->lastToken()])->assertRedirect('/divulgue-seu-evento/recebido');

        return EventSubmission::query()->latest('id')->firstOrFail();
    }

    /** @param array<string, mixed> $attributes */
    private function event(array $attributes = []): RegionalEvent
    {
        return RegionalEvent::query()->forceCreate(['name' => 'Feira da Serra', 'slug' => 'feira-da-serra', 'category' => 'Feiras e exposições', 'municipality' => 'Pelotas', 'municipality_code' => 4314407, 'state' => 'RS', 'starts_on' => '2027-01-10', 'source_name' => 'Prefeitura', 'source_url' => 'https://exemplo.test', 'verified_at' => '2026-12-01', 'status' => 'published', ...$attributes]);
    }

    public function test_a_request_goes_from_the_form_to_the_agenda_only_after_the_email_and_an_editor(): void
    {
        $this->post('/divulgue-seu-evento', $this->data(['ends_on' => '2027-01-01', 'starts_at_time' => '22:00', 'ends_at_time' => '05:00', 'description' => "<b>Baile</b> com\njantar"]))->assertSessionHasNoErrors();
        $submission = EventSubmission::query()->firstOrFail();
        $this->assertSame(['awaiting_email', 'Vacaria', 'RS', 'Baile com jantar', '2027-01-01'], [$submission->state, $submission->proposed['municipality'], $submission->proposed['state'], $submission->proposed['description'], $submission->proposed['ends_on']]);
        $this->assertSame(0, RegionalEvent::query()->count());

        // Not even the editorial team sees it before the e-mail is confirmed.
        $editor = $this->user();
        $this->actingAs($editor)->get("/admin/agenda/envios/{$submission->id}")->assertForbidden();
        $this->actingAs($editor)->get('/admin/regional-events?fila=comunidade')->assertInertia(fn ($page) => $page->where('submissions.total', 0));
        auth()->logout();

        $this->get('/divulgue-seu-evento/confirmar')->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->assertSame('awaiting_email', $submission->refresh()->state, 'opening the page confirms nothing');
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $this->lastToken()])->assertRedirect('/divulgue-seu-evento/recebido');
        $this->assertSame(['review', null], [$submission->refresh()->state, $submission->token_hash]);

        // Waiting: in no public page.
        foreach (['/', '/agenda-regional', '/agenda-regional?q=Baile', '/busca/sugestoes?q=Baile', '/sitemap.xml'] as $page) {
            $this->get($page)->assertOk()->assertDontSee('Baile da Virada')->assertDontSee(self::EMAIL);
        }

        $this->actingAs($editor)->get('/admin/regional-events?fila=comunidade')->assertInertia(fn ($page) => $page->where('submissions.total', 1)->missing('submissions.data.0.contact_email'));
        $this->actingAs($editor)->get("/admin/agenda/envios/{$submission->id}")->assertInertia(fn ($page) => $page->where('submission.contact_email', self::EMAIL));
        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/aprovar", [...$submission->proposed, 'name' => 'Baile da Virada em Vacaria', 'with_image' => false, 'distinct' => false])->assertSessionHasNoErrors();

        $event = RegionalEvent::query()->firstOrFail();
        $this->assertSame(['published', 'community', 'Baile da Virada em Vacaria', null, $editor->id], [$event->status, $event->origin, $event->name, $event->source_url, $event->updated_by]);
        $submission->refresh();
        $this->assertSame(['approved', $editor->id, $event->id], [$submission->state, $submission->decided_by, $submission->regional_event_id]);
        $this->assertSame(['received', 'confirmed', 'approved'], $submission->logs()->pluck('action')->all());
        auth()->logout();
        $this->get("/agenda-regional/{$event->slug}")->assertOk()->assertDontSee(self::EMAIL);
        $this->get("/agenda-regional/{$event->slug}/calendario.ics")->assertOk();
    }

    public function test_the_link_works_once_expires_and_is_replaced_by_a_new_one(): void
    {
        $this->post('/divulgue-seu-evento', $this->data());
        $first = $this->lastToken();
        $this->assertDatabaseMissing('event_submissions', ['token_hash' => $first]);
        $this->travel(25)->hours();
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $first])->assertRedirect('/divulgue-seu-evento/confirmar')->assertSessionHas('confirmacao', 'expired');

        $this->post('/divulgue-seu-evento/reenviar', ['contact_email' => strtoupper(self::EMAIL)])->assertSessionHas('reenviado', true);
        $second = $this->lastToken();
        $this->assertNotSame($first, $second);
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $first])->assertSessionHas('confirmacao', 'invalid');
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $second])->assertRedirect('/divulgue-seu-evento/recebido');
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $second])->assertSessionHas('confirmacao', 'invalid');
        foreach (['', 'curto', ['lista'], str_repeat('a', 5000)] as $odd) {
            $this->post('/divulgue-seu-evento/confirmar', ['token' => $odd])->assertSessionHas('confirmacao', 'invalid');
        }
        $this->assertSame(1, EventSubmission::query()->where('state', 'review')->count());
    }

    public function test_resending_stops_the_earlier_link_at_once_and_answers_the_same_to_everyone(): void
    {
        $this->post('/divulgue-seu-evento', $this->data());
        $token = $this->lastToken();
        Queue::fake();
        $known = $this->post('/divulgue-seu-evento/reenviar', ['contact_email' => self::EMAIL]);
        $unknown = $this->post('/divulgue-seu-evento/reenviar', ['contact_email' => 'ninguem@exemplo.test']);
        $this->assertSame([$known->getStatusCode(), $known->headers->get('Location')], [$unknown->getStatusCode(), $unknown->headers->get('Location')]);
        Queue::assertPushed(SendSubmissionConfirmation::class, 1);
        // The queue carries only the number of the request: no address, no token.
        $this->assertSame(['submissionId' => 1], array_intersect_key(get_object_vars(Queue::pushed(SendSubmissionConfirmation::class)->first()), ['submissionId' => 0]));
        $this->assertSame('invalid', app(ConfirmSubmission::class)->handle($token)['result'], 'the new message did not leave the queue yet');

        for ($times = 0; $times < 6; $times++) {
            $this->post('/divulgue-seu-evento/reenviar', ['contact_email' => self::EMAIL])->assertSessionHas('reenviado', true);
        }
        Queue::assertPushed(SendSubmissionConfirmation::class, 3);
    }

    public function test_limits_trap_and_invalid_data(): void
    {
        $this->post('/divulgue-seu-evento', $this->data(['website' => 'https://spam.test']))->assertRedirect('/divulgue-seu-evento/verifique-seu-email')->assertSessionHasNoErrors();
        $this->assertSame(0, EventSubmission::query()->count());

        foreach ([
            'name' => ['name' => ''], 'municipality_code' => ['municipality_code' => '9999999'], 'category' => ['category' => 'Inventada'], 'venue' => ['venue' => ''], 'contact_email' => ['contact_email' => 'x'],
            'ends_on' => ['ends_on' => '2026-12-30'], 'starts_on' => ['starts_on' => '2026-12-15'], 'ends_at_time' => ['starts_at_time' => '22:00', 'ends_at_time' => '02:00'], 'starts_at_time' => ['ends_at_time' => '02:00'],
            'additional_url' => ['additional_url' => 'javascript:alert(1)'], 'admission' => ['admission' => 'R$ 20'],
        ] as $field => $change) {
            $this->post('/divulgue-seu-evento', $this->data($change))->assertSessionHasErrors($field);
            $this->assertNull(session()->getOldInput('contact_email'), 'the private contact is not kept in the session');
        }
        $this->post('/divulgue-seu-evento', $this->data(['additional_url' => 'https://usuario:senha@exemplo.test']))->assertSessionHasErrors('additional_url');
        $this->post('/divulgue-seu-evento', $this->data(['starts_on' => '2028-12-31']))->assertSessionHasErrors('starts_on');
        $this->assertSame(0, EventSubmission::query()->count());

        Cache::flush();
        for ($times = 0; $times < 3; $times++) {
            $this->post('/divulgue-seu-evento', $this->data())->assertSessionHasNoErrors();
        }
        $this->post('/divulgue-seu-evento', $this->data())->assertSessionHasErrors('form');
        $byEmail = session('errors')->first('form');
        $this->post('/divulgue-seu-evento', $this->data(['contact_email' => 'a@exemplo.test']))->assertSessionHasNoErrors();
        $this->post('/divulgue-seu-evento', $this->data(['contact_email' => 'b@exemplo.test']))->assertSessionHasNoErrors();
        $this->post('/divulgue-seu-evento', $this->data(['contact_email' => 'c@exemplo.test']))->assertSessionHasErrors('form');
        $this->assertSame($byEmail, session('errors')->first('form'), 'both limits answer the same');
    }

    public function test_an_image_is_checked_rewritten_and_private_until_approval(): void
    {
        $this->post('/divulgue-seu-evento', $this->data(['image' => UploadedFile::fake()->image('cartaz.jpg', 800, 600)]))->assertSessionHasErrors('image_rights');
        $php = UploadedFile::fake()->createWithContent('cartaz.jpg', "\xFF\xD8\xFF<?php echo 1;");
        $svg = UploadedFile::fake()->createWithContent('cartaz.png', '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
        $gif = UploadedFile::fake()->image('cartaz.gif', 10, 10);
        // A PNG of a few bytes that says it has 50.000 x 50.000 pixels.
        $bomb = UploadedFile::fake()->createWithContent('bomba.png', "\x89PNG\r\n\x1a\n".pack('N', 13).'IHDR'.pack('NN', 50000, 50000)."\x08\x06\x00\x00\x00".pack('N', 0));
        $large = UploadedFile::fake()->image('grande.jpg')->size(6000);
        foreach ([$php, $svg, $gif, $bomb, $large] as $file) {
            $this->post('/divulgue-seu-evento', $this->data(['image' => $file, 'image_rights' => '1']))->assertSessionHasErrors('image');
        }
        $this->assertSame([], Storage::disk('local')->allFiles());

        $picture = imagecreatetruecolor(2400, 1200);
        ob_start();
        imagejpeg($picture);
        $jpeg = (string) ob_get_clean();
        // A comment segment with a secret, right after the start of the file, as cameras write theirs.
        $jpeg = substr($jpeg, 0, 2)."\xFF\xFE".pack('n', 2 + 13).'SEGREDO-GPS-1'.substr($jpeg, 2).'CARGA-ESCONDIDA';
        $submission = $this->confirmed(['image' => UploadedFile::fake()->createWithContent('cartaz.jpg', $jpeg), 'image_rights' => '1']);
        $path = (string) $submission->image_path;
        $bytes = (string) Storage::disk('local')->get($path);
        $this->assertStringStartsWith('RIFF', $bytes);
        $this->assertStringNotContainsString('SEGREDO', $bytes);
        $this->assertStringNotContainsString('CARGA', $bytes);
        $this->assertSame([1600, 800], [$submission->image_width, $submission->image_height]);
        $this->assertNotNull($submission->image_rights_at);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->get("/admin/agenda/envios/{$submission->id}/imagem")->assertRedirect('/login');

        $editor = $this->user();
        $this->actingAs($editor)->get("/admin/agenda/envios/{$submission->id}/imagem")->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/aprovar", [...$submission->proposed, 'with_image' => true, 'distinct' => false])->assertSessionHasNoErrors();
        $event = RegionalEvent::query()->firstOrFail();
        Storage::disk('public')->assertExists((string) $event->image_path);
        $this->assertSame([], Storage::disk('local')->allFiles(), 'the private copy is gone');
        $this->get("/agenda-regional/{$event->slug}")->assertInertia(fn ($page) => $page->where('image.url', '/storage/'.$event->image_path));

        // Out of the portal, the picture leaves the public address too.
        $event->forceFill(['status' => 'draft'])->save();
        $this->assertSame([], Storage::disk('public')->allFiles());
        Storage::disk('local')->assertExists((string) $event->image_path);
        $event->delete();
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_an_image_of_exactly_five_megabytes_is_accepted_and_one_byte_more_is_not(): void
    {
        $picture = imagecreatetruecolor(400, 300);
        ob_start();
        imagejpeg($picture);
        $jpeg = (string) ob_get_clean();
        $file = fn (int $bytes) => UploadedFile::fake()->createWithContent('cartaz.jpg', str_pad($jpeg, $bytes, "\0"));

        $this->post('/divulgue-seu-evento', $this->data(['image' => $file(5 * 1024 * 1024 + 1), 'image_rights' => '1']))->assertSessionHasErrors(['image' => 'A imagem pode ter até 5 MB.']);
        $this->assertSame(0, EventSubmission::query()->count());
        $submission = $this->confirmed(['image' => $file(5 * 1024 * 1024), 'image_rights' => '1']);
        $this->assertLessThan(50_000, strlen((string) Storage::disk('local')->get((string) $submission->image_path)), 'written again, without the padding');
    }

    public function test_an_event_can_be_approved_without_its_image(): void
    {
        $submission = $this->confirmed(['image' => UploadedFile::fake()->image('cartaz.png', 300, 200), 'image_rights' => '1']);
        $this->actingAs($this->user())->post("/admin/agenda/envios/{$submission->id}/aprovar", [...$submission->proposed, 'with_image' => false, 'distinct' => false])->assertSessionHasNoErrors();
        $this->assertNull(RegionalEvent::query()->firstOrFail()->image_path);
        $this->assertSame([], [...Storage::disk('local')->allFiles(), ...Storage::disk('public')->allFiles()]);
    }

    public function test_duplicates_ask_for_a_decision_and_approving_twice_creates_one_event(): void
    {
        $source = EventSource::query()->forceCreate(['name' => 'Fonte', 'slug' => 'fonte', 'adapter' => 'csv', 'url' => 'https://exemplo.test/a.csv', 'state' => 'RS']);
        $imported = $this->event(['name' => '3º Baile da Virada', 'slug' => 'baile', 'municipality' => 'Vacaria', 'municipality_code' => 4322509, 'starts_on' => '2026-12-31', 'status' => 'review', 'event_source_id' => $source->id, 'origin' => 'imported']);
        $one = $this->confirmed();
        $two = $this->confirmed(['contact_email' => 'outra@exemplo.test']);
        $editor = $this->user();
        $this->actingAs($editor)->get("/admin/agenda/envios/{$two->id}")->assertInertia(fn ($page) => $page->has('duplicates', 1)->where('duplicates.0.id', $imported->id)->where('similarRequests.0.id', $one->id));

        $data = [...$one->proposed, 'with_image' => false, 'distinct' => false];
        $this->actingAs($editor)->post("/admin/agenda/envios/{$one->id}/aprovar", $data)->assertSessionHasErrors('distinct');
        $this->actingAs($editor)->post("/admin/agenda/envios/{$one->id}/aprovar", [...$data, 'distinct' => true])->assertSessionHasNoErrors();
        $this->actingAs($this->user())->post("/admin/agenda/envios/{$one->id}/aprovar", [...$data, 'distinct' => true])->assertSessionHas('success');
        $this->actingAs($this->user())->post("/admin/agenda/envios/{$one->id}/rejeitar", ['note' => 'tarde demais'])->assertSessionHas('error');
        $this->assertSame(1, RegionalEvent::query()->where('origin', 'community')->count());
        $this->assertSame(['approved', $editor->id], [$one->refresh()->state, $one->decided_by]);

        $before = $imported->refresh()->getAttributes();
        $this->actingAs($editor)->post("/admin/agenda/envios/{$two->id}/vincular", ['event_id' => $imported->id])->assertSessionHasNoErrors();
        $this->assertSame(['linked', $imported->id], [$two->refresh()->state, $two->regional_event_id]);
        $this->assertSame($before, $imported->refresh()->getAttributes());
    }

    public function test_rejecting_needs_an_internal_reason_that_stays_private(): void
    {
        $submission = $this->confirmed();
        $editor = $this->user();
        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/rejeitar", ['note' => ''])->assertSessionHasErrors('note');
        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/rejeitar", ['note' => 'Fora do tema'])->assertSessionHasNoErrors();
        $this->assertSame(['rejected', 'Fora do tema', $editor->id], [$submission->refresh()->state, $submission->decision_note, $submission->decided_by]);
        $this->assertNotNull($submission->decided_at);
        $this->assertSame(0, RegionalEvent::query()->count());
    }

    /** @param array<string, mixed> $changes */
    private function correction(RegionalEvent $event, array $changes): EventSubmission
    {
        Cache::flush();
        $this->post("/agenda-regional/{$event->slug}/corrigir", ['type' => 'correction', 'name' => $event->name, 'municipality_code' => $event->municipality_code, 'category' => $event->category, 'starts_on' => $event->starts_on->toDateString(), 'justification' => 'A data mudou, vi no cartaz.', 'contact_email' => self::EMAIL, ...$changes])->assertSessionHasNoErrors();
        $this->post('/divulgue-seu-evento/confirmar', ['token' => $this->lastToken()])->assertRedirect('/divulgue-seu-evento/recebido');

        return EventSubmission::query()->latest('id')->firstOrFail();
    }

    public function test_a_correction_shows_before_and_after_and_never_overwrites_a_newer_edit(): void
    {
        $source = EventSource::query()->forceCreate(['name' => 'Fonte', 'slug' => 'fonte', 'adapter' => 'csv', 'url' => 'https://exemplo.test/a.csv', 'state' => 'RS']);
        $event = $this->event(['event_source_id' => $source->id, 'locked_fields' => ['name'], 'origin' => 'imported']);
        $this->post("/agenda-regional/{$event->slug}/corrigir", ['type' => 'correction', 'name' => $event->name, 'municipality_code' => 4314407, 'category' => $event->category, 'starts_on' => '2027-01-10', 'justification' => 'Nada mudou aqui.', 'contact_email' => self::EMAIL])->assertSessionHasErrors('form');

        $submission = $this->correction($event, ['starts_on' => '2027-01-17', 'venue' => 'Parque novo']);
        $this->assertSame(['starts_on' => '2027-01-17', 'venue' => 'Parque novo'], $submission->proposed);
        $this->assertSame('2027-01-10', $event->refresh()->starts_on->toDateString(), 'confirming the e-mail changes nothing');

        $editor = $this->user();
        $version = DecideSubmission::version($event);
        $this->actingAs($editor)->get("/admin/agenda/envios/{$submission->id}")->assertInertia(fn ($page) => $page->where('version', $version)->where('submission.original.starts_on', '2027-01-10')->where('current.starts_on', '2027-01-10')->where('locked', ['name']));

        // Someone else edits the event while the page is open.
        $event->forceFill(['venue' => 'Ginásio'])->save();
        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/aplicar", ['version' => $version, 'fields' => ['starts_on', 'venue']])->assertSessionHasErrors('version');
        $this->assertSame(['Ginásio', 'review'], [$event->refresh()->venue, $submission->refresh()->state]);

        $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/aplicar", ['version' => DecideSubmission::version($event), 'fields' => ['starts_on']])->assertSessionHasNoErrors();
        $event->refresh();
        $this->assertSame(['2027-01-17', 'Ginásio', 'rescheduled'], [$event->starts_on->toDateString(), $event->venue, $event->event_status]);
        $this->assertEqualsCanonicalizing(['name', 'starts_on', 'event_status'], $event->locked_fields, 'the importer will not undo it, and older locks stay');
        $this->assertDatabaseHas('regional_event_changes', ['regional_event_id' => $event->id, 'kind' => 'public_correction', 'reviewed_by' => $editor->id]);
    }

    public function test_a_cancellation_needs_an_editor_too(): void
    {
        $event = $this->event();
        $submission = $this->correction($event, ['type' => 'cancellation']);
        $this->assertSame('cancellation', $submission->type);
        $this->assertSame('scheduled', $event->refresh()->event_status);
        $this->actingAs($this->user())->post("/admin/agenda/envios/{$submission->id}/aplicar", ['version' => DecideSubmission::version($event)])->assertSessionHasNoErrors();
        $this->assertSame(['cancelled', 'published'], [$event->refresh()->event_status, $event->status]);
        auth()->logout();
        $this->post("/agenda-regional/{$event->slug}/corrigir", ['type' => 'cancellation', 'justification' => 'Já cancelado antes.', 'contact_email' => self::EMAIL])->assertSessionHasErrors('form');

        $hidden = $this->event(['slug' => 'rascunho', 'status' => 'review']);
        $this->get("/agenda-regional/{$hidden->slug}/corrigir")->assertNotFound();
        $this->post("/agenda-regional/{$hidden->slug}/corrigir", ['type' => 'cancellation', 'justification' => 'Evento escondido.', 'contact_email' => self::EMAIL])->assertNotFound();
    }

    public function test_only_the_editorial_team_reaches_the_requests(): void
    {
        $submission = $this->confirmed();
        foreach (['' => 'get', '/imagem' => 'get', '/aprovar' => 'post', '/aplicar' => 'post', '/vincular' => 'post', '/rejeitar' => 'post'] as $path => $method) {
            auth()->logout();
            $this->{$method}("/admin/agenda/envios/{$submission->id}{$path}")->assertRedirect('/login');
            $this->assertNotSame(200, $this->actingAs($this->user(UserRole::Player))->{$method}("/admin/agenda/envios/{$submission->id}{$path}")->getStatusCode());
        }
        $this->assertSame('review', $submission->refresh()->state);
        $this->actingAs($this->user(UserRole::Admin))->get("/admin/agenda/envios/{$submission->id}")->assertOk();
    }

    public function test_the_contact_is_encrypted_and_transport_errors_do_not_reach_the_log(): void
    {
        $this->post('/divulgue-seu-evento', $this->data());
        $row = DB::table('event_submissions')->first();
        $this->assertStringNotContainsString(self::EMAIL, (string) json_encode($row));
        $this->assertArrayNotHasKey('contact_email', EventSubmission::query()->firstOrFail()->toArray());

        Log::spy();
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('550 <'.self::EMAIL.'> recusado'));
        (new SendSubmissionConfirmation((int) $row->id))->handle();
        Log::shouldHaveReceived('warning')->once()->withArgs(fn (string $message, array $context) => ! str_contains($message.json_encode($context), self::EMAIL));
    }

    public function test_the_daily_cleaning_removes_only_what_was_left_behind(): void
    {
        $this->post('/divulgue-seu-evento', $this->data(['image' => UploadedFile::fake()->image('a.jpg', 50, 50), 'image_rights' => '1']));
        $abandoned = EventSubmission::query()->firstOrFail();
        $kept = $this->confirmed(['contact_email' => 'b@exemplo.test']);
        $old = $this->confirmed(['contact_email' => 'c@exemplo.test']);
        $old->forceFill(['state' => 'rejected', 'decided_at' => now()->subDays(1)])->save();
        Storage::disk('local')->put('agenda/envios/orfa.webp', 'x');
        touch(Storage::disk('local')->path('agenda/envios/orfa.webp'), now()->subDays(2)->getTimestamp());

        $this->artisan('agenda:limpar-envios')->assertSuccessful();
        Storage::disk('local')->assertMissing('agenda/envios/orfa.webp');
        Storage::disk('local')->assertExists((string) $abandoned->image_path);
        $this->assertSame(3, EventSubmission::query()->count());

        $this->travel(8)->days();
        $this->artisan('agenda:limpar-envios')->assertSuccessful();
        $this->assertNull($abandoned->fresh());
        Storage::disk('local')->assertMissing((string) $abandoned->image_path);
        $this->travel(90)->days();
        $this->artisan('agenda:limpar-envios')->assertSuccessful();
        $this->assertSame([null, null], [$old->refresh()->contact_email, $old->contact_hash]);
        $this->assertSame('b@exemplo.test', $kept->refresh()->contact_email, 'still waiting for a decision');
    }

    public function test_the_way_back_keeps_only_the_filters_of_the_agenda(): void
    {
        $this->get('/divulgue-seu-evento?periodo=mes&mes=2027-01&municipio=4322509&url=https://mal.test')->assertInertia(fn ($page) => $page->where('back', '/agenda-regional?periodo=mes&mes=2027-01&municipio=4322509'));
        $this->get('/divulgue-seu-evento/recebido')->assertInertia(fn ($page) => $page->where('back', '/agenda-regional?periodo=mes&mes=2027-01&municipio=4322509'));
    }

    public function test_findings_of_the_review_stay_fixed(): void
    {
        // A JPEG that shows a small size to the check and a big one to the decoder (marker TEM before the frame).
        $picture = imagecreatetruecolor(3000, 3000);
        ob_start();
        imagejpeg($picture, null, 10);
        $big = (string) ob_get_clean();
        $small = "\xFF\xC0".pack('n', 17)."\x08".pack('nn', 100, 100)."\x03\x01\x22\x00\x02\x11\x01\x03\x11\x01";
        $forged = substr($big, 0, 2)."\xFF\x01".pack('n', 2 + strlen($small)).$small.substr($big, 2);
        $this->assertNotNull(EventImage::problem(UploadedFile::fake()->createWithContent('a.jpg', $forged)));
        $this->assertNotNull(EventImage::problem(UploadedFile::fake()->createWithContent('a.jpg', substr($big, 0, 2).$small.substr($big, 2))));
        $this->assertNull(EventImage::problem(UploadedFile::fake()->createWithContent('a.jpg', $big)));

        // Tags are not a name.
        $this->post('/divulgue-seu-evento', $this->data(['name' => '<b></b>']))->assertSessionHasErrors('name');

        // One mailbox gets a few messages a day, whatever the suffix and the number of requests.
        Cache::flush();
        config(['agenda.submissions.per_ip_hour' => 500, 'agenda.submissions.resend_per_ip_hour' => 500]);
        Mail::fake();
        foreach (range(1, 10) as $hour) {
            $this->post('/divulgue-seu-evento', $this->data(['contact_email' => "vitima+{$hour}@exemplo.test"]));
            $this->post('/divulgue-seu-evento/reenviar', ['contact_email' => 'vitima+1@exemplo.test']);
            $this->travel(61)->minutes();
        }
        Mail::assertSentCount(6);
    }

    public function test_corrections_compare_real_changes_and_keep_the_event_consistent(): void
    {
        $long = $this->event(['description' => str_repeat("Texto longo da redação.\n\n", 60), 'ends_on' => '2027-01-10', 'starts_at_time' => '20:00', 'ends_at_time' => '23:00', 'address' => 'Rua Velha, 10']);
        $same = ['type' => 'correction', 'name' => $long->name, 'municipality_code' => 4314407, 'category' => $long->category, 'starts_on' => '2027-01-10', 'ends_on' => '2027-01-10', 'starts_at_time' => '20:00', 'ends_at_time' => '23:00', 'address' => 'Rua Velha, 10', 'description' => $long->description, 'justification' => 'Explicação do pedido.', 'contact_email' => self::EMAIL];
        $this->post("/agenda-regional/{$long->slug}/corrigir", $same)->assertSessionHasErrors('form');

        $submission = $this->correction($long, [...$same, 'municipality_code' => 4322509, 'starts_at_time' => '10:00', 'ends_at_time' => '12:00']);
        $this->assertSame(['municipality_code', 'municipality', 'state', 'starts_at_time', 'ends_at_time'], array_values(array_intersect(['municipality_code', 'municipality', 'state', 'starts_at_time', 'ends_at_time', 'description', 'ends_on'], array_keys($submission->proposed))));
        $editor = $this->user();
        $apply = fn (array $fields) => $this->actingAs($editor)->post("/admin/agenda/envios/{$submission->id}/aplicar", ['version' => DecideSubmission::version($long->refresh()), 'fields' => $fields]);
        $apply(['ends_at_time'])->assertSessionHasErrors('fields');
        $apply(['municipality', 'starts_at_time', 'ends_at_time'])->assertSessionHasNoErrors();
        $this->assertSame(['Vacaria', 4322509, 'RS'], [$long->refresh()->municipality, $long->municipality_code, $long->state]);

        // A request without any data says nothing about an event that is not public.
        $hidden = $this->event(['slug' => 'em-revisao', 'status' => 'review']);
        $this->post("/agenda-regional/{$hidden->slug}/corrigir", [])->assertNotFound();
    }
}
