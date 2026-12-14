<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\PlayerProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<PlayerProfile> */
class PlayerProfileFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->state(['role' => UserRole::Player]),
            'nickname' => 'peao'.fake()->unique()->numberBetween(1000, 999999),
            'state_code' => null,
            'municipality_code' => null,
            'show_location' => false,
            'is_public' => true,
            'terms_accepted_at' => now(),
        ];
    }
}
