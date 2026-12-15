<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AdminAuditLog;
use App\Models\PortalSetting;
use App\Models\User;
use App\Support\FreeFeatures;
use App\Support\PixCode;
use App\Support\SupportPix;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** DESG-08.1: "Apoie o Desgarrados" with one static Pix, configured in the admin panel. */
class SupportPageTest extends TestCase
{
    use RefreshDatabase;

    /** Example of the BR Code manual of the Central Bank, with its published checksum. */
    private const MANUAL = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(SupportPix::DISK);
    }

    private static function field(string $id, string $value): string
    {
        return $id.sprintf('%02d', mb_strlen($value)).$value;
    }

    /** Builds a code with a correct checksum, calculated apart from the class under test. */
    private static function code(string $key = 'apoio@example.com', string $extra = '', string $name = 'Desgarrados', string $keyField = '01', string $initiation = ''): string
    {
        $body = '000201'.$initiation.self::field('26', self::field('00', 'br.gov.bcb.pix').self::field($keyField, $key))
            .'520400005303986'.$extra.'5802BR'.self::field('59', $name).self::field('60', 'ALEGRETE').'62070503***6304';
        $crc = 0xFFFF;
        for ($i = 0; $i < strlen($body); $i++) {
            $x = (($crc >> 8) ^ ord($body[$i])) & 0xFF;
            $x ^= $x >> 4;
            $crc = (($crc << 8) ^ ($x << 12) ^ ($x << 5) ^ $x) & 0xFFFF;
        }

        return $body.sprintf('%04X', $crc);
    }

    private function admin(): User
    {
        return User::factory()->create(['role' => UserRole::Admin]);
    }

    /** @param array<string, mixed> $data */
    private function save(User $user, array $data): TestResponse
    {
        return $this->actingAs($user)->from('/admin/apoios')->put('/admin/apoios', $data + ['enabled' => '0', 'pix_code' => self::MANUAL]);
    }

    private function png(int $size = 400): UploadedFile
    {
        return UploadedFile::fake()->image('qr.png', $size, $size);
    }

    public function test_support_is_off_until_configured(): void
    {
        $this->get('/apoie')->assertOk()->assertInertia(fn (Assert $page) => $page->component('portal/support/index')->where('pix', null)->where('support.available', false));
        $this->get('/apoie/qr-code')->assertNotFound();

        // The switch alone, without code and image, never opens the page.
        PortalSetting::create(['key' => SupportPix::ENABLED, 'value' => '1']);
        $this->get('/apoie')->assertInertia(fn (Assert $page) => $page->where('pix', null)->where('support.available', false));
    }

    public function test_administrator_configures_and_visitors_see_the_pix(): void
    {
        $this->save($this->admin(), ['enabled' => '1', 'qr_image' => $this->png()])->assertRedirect('/admin/apoios')->assertSessionHasNoErrors();
        auth()->logout();

        $this->get('/apoie')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('auth.user', null)
            ->where('support.available', true)
            ->where('pix.code', self::MANUAL)
            ->where('pix.qr_url', fn (string $url) => str_starts_with($url, '/apoie/qr-code?v=')));
        $this->get('/apoie/qr-code')->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_the_code_is_not_shared_with_the_other_pages(): void
    {
        $this->save($this->admin(), ['enabled' => '1', 'qr_image' => $this->png()]);
        auth()->logout();

        $this->get('/sobre')->assertOk()->assertDontSee('br.gov.bcb.pix')->assertInertia(fn (Assert $page) => $page
            ->missing('portalSettings.'.SupportPix::CODE)->missing('portalSettings.'.SupportPix::QR_PATH));
    }

    public function test_disabling_takes_the_page_and_the_image_down_and_keeps_the_configuration(): void
    {
        $admin = $this->admin();
        $this->save($admin, ['enabled' => '1', 'qr_image' => $this->png()]);
        $this->save($admin, ['enabled' => '0'])->assertSessionHasNoErrors();

        // The administrator still previews the image.
        $this->get('/apoie/qr-code')->assertOk();
        $this->get('/admin/apoios')->assertInertia(fn (Assert $page) => $page->where('pix.enabled', false)->where('pix.code', self::MANUAL)->where('pix.receiver', 'Fulano de Tal'));
        auth()->logout();
        $this->get('/apoie/qr-code')->assertNotFound();
        $this->get('/apoie')->assertDontSee('br.gov.bcb.pix')->assertInertia(fn (Assert $page) => $page->where('pix', null));
    }

    public function test_enabling_requires_code_and_image(): void
    {
        $admin = $this->admin();
        $this->save($admin, ['enabled' => '1'])->assertSessionHasErrors('enabled');
        $this->save($admin, ['enabled' => '1', 'pix_code' => '', 'qr_image' => $this->png()])->assertSessionHasErrors('enabled');

        $this->assertDatabaseMissing('portal_settings', ['key' => SupportPix::ENABLED]);
        $this->assertSame([], Storage::disk(SupportPix::DISK)->allFiles());
    }

    public function test_changing_the_code_requires_the_matching_image_and_replaces_the_old_file(): void
    {
        $admin = $this->admin();
        $this->save($admin, ['enabled' => '1', 'qr_image' => $this->png()]);
        $old = PortalSetting::query()->findOrFail(SupportPix::QR_PATH)->value;

        $this->save($admin, ['enabled' => '1', 'pix_code' => self::code()])->assertSessionHasErrors('qr_image');
        $this->assertSame(self::MANUAL, PortalSetting::query()->findOrFail(SupportPix::CODE)->value);

        $this->save($admin, ['enabled' => '1', 'pix_code' => self::code(), 'qr_image' => $this->png(500)])->assertSessionHasNoErrors();
        $new = PortalSetting::query()->findOrFail(SupportPix::QR_PATH)->value;
        $this->assertNotSame($old, $new);
        $this->assertSame([$new], Storage::disk(SupportPix::DISK)->allFiles());
    }

    public function test_invalid_images_are_refused(): void
    {
        $admin = $this->admin();
        foreach ([
            UploadedFile::fake()->create('qr.pdf', 20, 'application/pdf'),
            UploadedFile::fake()->createWithContent('qr.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
            UploadedFile::fake()->createWithContent('qr.png', '<?php echo 1;'),
            $this->png()->size(1500),
            $this->png(80),
        ] as $file) {
            $this->save($admin, ['qr_image' => $file])->assertSessionHasErrors('qr_image');
        }
        $this->assertSame([], Storage::disk(SupportPix::DISK)->allFiles());
    }

    /** @return array<string, array{string, string}> */
    public static function refusedCodes(): array
    {
        return [
            'free text' => ['apoio@example.com', 'não é um código Pix'],
            'truncated' => [substr(self::MANUAL, 0, -10), 'não é um código Pix'],
            'altered' => [str_replace('Fulano', 'Fulana', self::MANUAL), 'incompleto ou foi alterado'],
            'with amount' => [self::code(extra: self::field('54', '10.00')), 'valor definido'],
            'dynamic charge' => [self::code(key: 'pix.example.com/v2/abc', keyField: '25'), 'não tem uma chave Pix'],
            'single use' => [self::code(initiation: '010212'), 'único pagamento'],
        ];
    }

    #[DataProvider('refusedCodes')]
    public function test_unsuitable_codes_are_refused(string $code, string $message): void
    {
        $this->assertStringContainsString($message, (string) PixCode::problem($code));
        $this->save($this->admin(), ['pix_code' => $code])->assertSessionHasErrors('pix_code');
    }

    public function test_static_codes_are_accepted(): void
    {
        foreach ([self::MANUAL, self::code(), self::code(name: 'João da Estância'), self::code(initiation: '010211'), self::code(extra: self::field('54', '0.00'))] as $code) {
            $this->assertNull(PixCode::problem($code), $code);
        }
    }

    public function test_only_administrators_configure_it(): void
    {
        $this->get('/admin/apoios')->assertRedirect('/login');
        $this->put('/admin/apoios', ['enabled' => '1'])->assertRedirect('/login');

        $editor = User::factory()->create(['role' => UserRole::Editor]);
        $this->actingAs($editor)->get('/admin/apoios')->assertForbidden();
        $this->save($editor, ['qr_image' => $this->png()])->assertForbidden();
        $this->assertDatabaseMissing('portal_settings', ['key' => SupportPix::CODE]);
    }

    public function test_changes_are_audited_without_the_pix_key(): void
    {
        $admin = $this->admin();
        $this->save($admin, ['enabled' => '1', 'qr_image' => $this->png()]);
        $this->save($admin, ['enabled' => '1']);
        $this->save($admin, ['enabled' => '0']);

        $logs = AdminAuditLog::query()->where('action', 'like', 'support.%')->orderBy('id')->get();
        $this->assertSame(['support.updated', 'support.enabled', 'support.disabled'], $logs->pluck('action')->all());
        $this->assertSame(['changed' => ['pix_code', 'qr_image']], $logs[0]->properties);
    }

    public function test_charges_webhooks_and_their_tables_are_gone(): void
    {
        $this->assertFalse(Schema::hasTable('support_contributions'));
        $this->assertFalse(Schema::hasTable('support_payment_events'));
        $this->post('/apoie')->assertStatus(405);
        $uris = collect(Route::getRoutes()->getRoutes())->map->uri();
        $this->assertSame([], $uris->filter(fn (string $uri) => str_contains($uri, 'webhook') || str_starts_with($uri, 'apoie/pix'))->all());
    }

    public function test_games_stay_free_with_the_support_on_or_off(): void
    {
        $this->get('/jogos')->assertOk()->assertInertia(fn (Assert $page) => $page->where('support.available', false));
        $this->save($this->admin(), ['enabled' => '1', 'qr_image' => $this->png()]);
        auth()->logout();
        foreach (FreeFeatures::GAMES as $slug) {
            $this->get("/jogos/{$slug}")->assertOk()->assertInertia(fn (Assert $page) => $page->where('auth.user', null)->where('support.available', true));
        }
    }
}
