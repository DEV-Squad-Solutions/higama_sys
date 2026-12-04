<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Specialist;
use Illuminate\Http\Request;

/** A specialist's own panel: his profile, weekly hours and days off. Never another specialist's. */
class SpecialistSelfController extends Controller
{
    private function mine(Request $r): Specialist
    {
        $sp = Specialist::where('user_id', $r->user()->id)->first();
        abort_if(! $sp, 404, 'مفيش ملف متخصص مربوط بحسابك.');
        return $sp;
    }

    public function show(Request $r)
    {
        $sp = $this->mine($r);
        $today = now()->toDateString();
        return response()->json($sp->only(['id', 'name', 'title', 'bio', 'photo_url', 'is_active', 'hours']) + [
            'days_off' => array_values(array_filter($sp->days_off ?? [], fn ($d) => $d >= $today)),
            'today_count' => \App\Models\Booking::where('specialist_id', $sp->id)->whereDate('appointment_date', $today)->whereIn('status', ['pending', 'confirmed'])->count(),
            'upcoming_count' => \App\Models\Booking::where('specialist_id', $sp->id)->whereDate('appointment_date', '>=', $today)->whereIn('status', ['pending', 'confirmed'])->count(),
        ]);
    }

    public function update(Request $r)
    {
        $sp = $this->mine($r);
        $d = $r->validate([
            'name' => 'sometimes|string|min:2|max:120',
            'title' => 'sometimes|nullable|string|max:120',
            'bio' => 'sometimes|nullable|string|max:1000',
            'hours' => 'sometimes|nullable|array',
            'hours.*' => 'array',
            'hours.*.start' => 'required|date_format:H:i',
            'hours.*.end' => 'required|date_format:H:i|after:hours.*.start',
            'days_off' => 'sometimes|nullable|array|max:120',
            'days_off.*' => 'date_format:Y-m-d|after_or_equal:today',
        ]);
        foreach (['name', 'title', 'bio'] as $k) if (array_key_exists($k, $d)) $sp->$k = $d[$k];   // the public card on the site
        if (array_key_exists('hours', $d)) {
            $h = [];
            foreach (($d['hours'] ?? []) as $dow => $v) {
                if (! in_array((string) $dow, ['0', '1', '2', '3', '4', '5', '6'], true)) continue;
                $h[(string) $dow] = ['start' => $v['start'], 'end' => $v['end']];
            }
            $sp->hours = $h ?: null;
        }
        if (array_key_exists('days_off', $d)) {
            $off = array_values(array_unique($d['days_off'] ?? []));
            sort($off);
            $sp->days_off = $off;
        }
        $sp->save();
        return $this->show($r);
    }

    /** The doctor's own photo on the public team card. */
    public function photo(Request $r)
    {
        $r->validate(['photo' => 'required|file|mimes:jpg,jpeg,png,webp|max:3072'], ['photo.max' => 'الصورة أكبر من 3 ميجا.', 'photo.mimes' => 'الصورة لازم تكون JPG أو PNG أو WebP.']);
        $sp = $this->mine($r);
        $disk = \Illuminate\Support\Facades\Storage::disk('public');
        try { $path = app(\App\Media\MediaService::class)->storeImage($r->file('photo'), 'avatar', 'centers/' . $sp->center_id, $sp->center_id, $r->user()->id)['path']; } catch (\App\Media\MediaException $e) { abort(422, $e->getMessage()); }
        if ($sp->photo_path) app(\App\Media\MediaService::class)->delete($sp->photo_path, 'public');
        $sp->photo_path = $path;
        $sp->save();
        return $this->show($r);
    }
}
