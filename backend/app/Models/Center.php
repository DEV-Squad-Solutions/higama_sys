<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Center extends Model
{
    protected $fillable = [
        'slug', 'name', 'name_ar', 'tagline', 'description', 'phone', 'whatsapp', 'email',
        'address', 'city', 'lat', 'lng', 'map_url', 'logo_path', 'theme', 'socials', 'content', 'is_active', 'vodafone_number', 'payment_note', 'pay_mode', 'pay_deposit',
    ];

    protected function casts(): array
    {
        return ['theme' => 'array', 'content' => 'array', 'socials' => 'array', 'is_active' => 'boolean'];
    }

    /** Public fields of a center (safe for anonymous visitors). */
    public function toPublic(): array
    {
        $out = $this->only(['id', 'slug', 'name', 'name_ar', 'tagline', 'description', 'phone', 'whatsapp',
            'email', 'address', 'city', 'lat', 'lng', 'map_url', 'logo_path', 'theme', 'socials', 'content', 'vodafone_number', 'payment_note', 'pay_mode', 'pay_deposit']);
        // A chosen preset is expanded into its colors so the browser needs no list of its own.
        if ($t = \App\Support\Themes::find($out['theme']['preset'] ?? null)) {
            $out['theme'] = ['preset' => $t['id'], 'color' => $t['primary'], 'bg' => $t['bg'], 'navy' => $t['navy']];
        }
        // The home page photo: the stored path is turned into a link the browser can open.
        if (! empty($out['content']['hero_image'])) {
            $out['content']['hero_image_url'] = \Illuminate\Support\Facades\Storage::disk('public')->url($out['content']['hero_image']);
        }
        // The hero cover photo the admin uploaded (falls back to the built-in one on the page).
        if (! empty($out['content']['hero_bg'])) {
            $out['content']['hero_bg_url'] = \Illuminate\Support\Facades\Storage::disk('public')->url($out['content']['hero_bg']);
        }
        return $out;
    }

    /** The one place that says how much the customer sends by Vodafone Cash for a service: the whole price, or the deposit the admin set (never more than the price). */
    public function amountDue(float $price): float
    {
        if ($this->pay_mode === 'fixed' && (float) $this->pay_deposit > 0) return round(min((float) $this->pay_deposit, $price), 2);
        return round($price, 2);
    }

    /** Readable, unique, URL-safe name: "Elsharawy Recovery" -> elsharawy-recovery. Arabic is kept. */
    public static function makeSlug(string $name, ?int $ignoreId = null): string
    {
        $base = trim(preg_replace('/[^\p{L}\p{N}]+/u', '-', mb_strtolower($name)), '-') ?: 'center';
        $base = Str::limit($base, 60, '');
        $slug = $base;
        $i = 2;
        while (static::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base . '-' . $i++;
        }
        return $slug;
    }

    /** The first center: used when a request names none (keeps pre-multi-center clients working). */
    public static function default(): self
    {
        return static::orderBy('id')->first()
            ?? static::create(['slug' => 'elsharawy-recovery', 'name' => 'ELSHARAWY RECOVERY', 'name_ar' => 'الشراوي ريكفري']);
    }
}
