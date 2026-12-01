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
        return response()->json($sp->only(['id', 'name', 'title', 'is_active', 'hours']) + [
            'days_off' => array_values(array_filter($sp->days_off ?? [], fn ($d) => $d >= $today)),
            'today_count' => \App\Models\Booking::where('specialist_id', $sp->id)->whereDate('appointment_date', $today)->whereIn('status', ['pending', 'confirmed'])->count(),
            'upcoming_count' => \App\Models\Booking::where('specialist_id', $sp->id)->whereDate('appointment_date', '>=', $today)->whereIn('status', ['pending', 'confirmed'])->count(),
        ]);
    }

    public function update(Request $r)
    {
        $sp = $this->mine($r);
        $d = $r->validate([
            'hours' => 'sometimes|nullable|array',
            'hours.*' => 'array',
            'hours.*.start' => 'required|date_format:H:i',
            'hours.*.end' => 'required|date_format:H:i|after:hours.*.start',
            'days_off' => 'sometimes|nullable|array|max:120',
            'days_off.*' => 'date_format:Y-m-d|after_or_equal:today',
        ]);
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
}
