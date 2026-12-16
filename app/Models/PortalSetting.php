<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PortalSetting extends Model
{
    /**
     * The only settings sent to the pages, which are public. Anything else (personal data of the person
     * responsible, Pix, switches, advertising) has to be asked for by the page that needs it.
     */
    public const PUBLIC_KEYS = [
        'portal_name', 'portal_description', 'institutional_intro', 'logo_path', 'share_image_path', 'contact_email',
        'instagram_url', 'facebook_url', 'youtube_url', 'show_sayings', 'show_collections', 'show_categories',
    ];

    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];
}
