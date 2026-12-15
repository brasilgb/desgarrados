<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\UserRole;
use App\Support\Nickname;
use Carbon\CarbonInterface;
use Database\Factories\PlayerProfileFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Public side of a player account. Only the nickname, the join date and (when the player allows it)
 * the location ever leave the server for other people; name and e-mail stay on `users`.
 *
 * @property int $id
 * @property int $user_id
 * @property string $nickname
 * @property string $nickname_key
 * @property string|null $state_code
 * @property int|null $municipality_code
 * @property bool $show_location
 * @property bool $is_public
 * @property CarbonInterface $terms_accepted_at
 * @property CarbonInterface|null $adult_declared_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User $user
 * @property-read TerritorialUnit|null $municipality
 */
class PlayerProfile extends Model
{
    /** @use HasFactory<PlayerProfileFactory> */
    use HasFactory;

    protected $fillable = ['nickname', 'state_code', 'municipality_code', 'show_location', 'is_public'];

    protected function casts(): array
    {
        return [
            'municipality_code' => 'integer',
            'show_location' => 'boolean',
            'is_public' => 'boolean',
            'terms_accepted_at' => 'datetime',
            'adult_declared_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (PlayerProfile $profile): void {
            $profile->nickname_key = Nickname::key($profile->nickname);
        });
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<TerritorialUnit, $this> */
    public function municipality(): BelongsTo
    {
        return $this->belongsTo(TerritorialUnit::class, 'municipality_code', 'ibge_code');
    }

    /** @return HasMany<PlayerGameStat, $this> */
    public function gameStats(): HasMany
    {
        return $this->hasMany(PlayerGameStat::class);
    }

    /**
     * Who the portal may show to anyone: active player accounts, with the e-mail confirmed, that did not hide.
     *
     * @param  Builder<PlayerProfile>  $query
     */
    #[Scope]
    protected function shown(Builder $query): void
    {
        $query->where('is_public', true)
            ->whereHas('user', fn (Builder $users) => $users->where('role', UserRole::Player->value)->where('is_active', true)->whereNotNull('email_verified_at'));
    }

    /** The online tables are for adults; playing against the computer asks for nothing. Never asked twice. */
    public function declareAdult(): void
    {
        if ($this->adult_declared_at === null) {
            $this->adult_declared_at = now();
            $this->save();
        }
    }

    /** "Santa Maria/RS", "RS" or null, regardless of the privacy choice. */
    public function locationLabel(): ?string
    {
        $municipality = $this->municipality_code ? $this->municipality : null;

        return match (true) {
            $municipality !== null => $municipality->name.'/'.$this->state_code,
            $this->state_code !== null => $this->state_code,
            default => null,
        };
    }

    /**
     * What anyone may see. Never includes name, e-mail, ids or activity.
     *
     * @return array{nickname: string, joined_at: string|null, location: string|null}
     */
    public function publicCard(): array
    {
        return [
            'nickname' => $this->nickname,
            'joined_at' => $this->created_at?->toDateString(),
            'location' => $this->show_location ? $this->locationLabel() : null,
        ];
    }
}
