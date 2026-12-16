<?php

namespace App\Models;

use App\Support\ImageVariants;
use App\Support\Rights\HasRights;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Media extends Model
{
    use HasRights;

    protected $table = 'media';

    protected $fillable = ['user_id', 'path', 'original_name', 'alt_text', 'credit', 'mime_type', 'size', 'width', 'height', 'variants', 'source_submission_id', 'is_public', 'ai_generated', 'private_path', 'provenance'];

    protected function casts(): array
    {
        return ['is_public' => 'boolean', 'ai_generated' => 'boolean', 'provenance' => 'array', 'variants' => 'array'];
    }

    /** Responsive copies follow the original: made when it is public, gone as soon as it is not. */
    protected static function booted(): void
    {
        static::created(function (Media $media): void {
            if ($media->is_public) {
                app(ImageVariants::class)->generate($media);
            }
        });
        static::updated(function (Media $media): void {
            if ($media->wasChanged(['is_public', 'path'])) {
                $media->is_public ? app(ImageVariants::class)->generate($media) : app(ImageVariants::class)->remove($media);
            }
        });
        static::deleting(fn (Media $media) => app(ImageVariants::class)->remove($media));
    }

    /** @return BelongsTo<User, $this> */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<StorySubmission, $this> */
    public function sourceSubmission(): BelongsTo
    {
        return $this->belongsTo(StorySubmission::class, 'source_submission_id');
    }
}
