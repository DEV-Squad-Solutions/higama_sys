<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\TherapySession;
use App\Models\User;
use App\Models\WorkSchedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

abstract class ApiTestCase extends TestCase
{
    use RefreshDatabase;

    /** Columns that must never appear in any API response. */
    protected const NEVER = ['password', 'remember_token', 'google_id', 'email_verified_at'];

    protected function makeUser(string $role = 'customer', array $extra = []): User
    {
        static $n = 0;
        $n++;
        $cid = array_key_exists('center_id', $extra) ? $extra['center_id'] : false;
        unset($extra['center_id']);
        $u = new User(array_merge([
            'name' => "User $n",
            'email' => "user{$n}@example.test",
            'password' => 'Password123!',
            'phone' => '0100000' . str_pad((string) $n, 4, '0', STR_PAD_LEFT),
            'age' => 30,
            'weight' => 80,
        ], $extra));
        $u->role = $role;
        if ($cid !== false) { $u->center_id = $cid; }
        $u->google_id = "gid-$n";
        $u->email_verified_at = now();
        $u->save();
        return $u;
    }

    protected function admin(): User
    {
        return $this->makeUser('admin');
    }

    protected function therapy(array $extra = []): TherapySession
    {
        return TherapySession::create(array_merge([
            'name' => 'Cupping', 'name_ar' => 'حجامة', 'description' => 'd',
            'duration_minutes' => 60, 'price' => 300, 'is_active' => true,
        ], $extra));
    }

    protected function openWeek(): void
    {
        for ($d = 0; $d <= 6; $d++) {
            WorkSchedule::updateOrCreate(['day_of_week' => $d], [
                'start_time' => '08:00:00', 'end_time' => '20:00:00', 'slot_duration' => 60, 'is_active' => true,
            ]);
        }
    }

    protected function booking(User $u, ?TherapySession $s = null, array $extra = []): Booking
    {
        $s ??= $this->therapy();
        return Booking::create(array_merge([
            'user_id' => $u->id, 'therapy_session_id' => $s->id,
            'appointment_date' => now()->addDays(3)->toDateString(),
            'appointment_time' => '10:00', 'appointment_start' => '10:00', 'appointment_end' => '11:00',
            'status' => 'pending', 'gender' => 'male', 'blood_thinner' => false,
            'conditions' => ['none'], 'goals' => ['relax'],
        ], $extra));
    }

    /** Sign a client up and confirm the emailed code, the way the app does. Returns the confirm response (user + token). */
    protected function signupConfirmed(array $p, array $headers = []): \Illuminate\Testing\TestResponse
    {
        \Illuminate\Support\Facades\Mail::fake();
        $r = $this->postJson('/api/auth/register', $p, $headers);
        if ($r->status() !== 201) return $r;
        $code = \Illuminate\Support\Facades\Mail::sent(\App\Mail\OtpMail::class)->last()->code;
        return $this->postJson('/api/auth/email/otp/confirm', ['email' => $p['email'], 'code' => $code], $headers);
    }

    protected function assertNoSecrets($json, array $extra = []): void
    {
        $flat = json_encode($json);
        foreach (array_merge(self::NEVER, $extra) as $k) {
            $this->assertStringNotContainsString('"' . $k . '"', $flat, "Response leaks column '$k'");
        }
    }

    /** Recursively collect every key used in a decoded JSON structure. */
    protected function keysOf($data): array
    {
        $keys = [];
        $walk = function ($v) use (&$walk, &$keys) {
            if (is_array($v)) {
                foreach ($v as $k => $x) {
                    if (is_string($k)) $keys[$k] = true;
                    $walk($x);
                }
            }
        };
        $walk($data);
        return array_keys($keys);
    }
}
