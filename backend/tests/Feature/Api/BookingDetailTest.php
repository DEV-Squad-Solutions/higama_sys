<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use Laravel\Sanctum\Sanctum;

/** A client opens one of their bookings, edits the allowed fields, and cancels it. */
class BookingDetailTest extends ApiTestCase
{
    public function test_owner_sees_details_and_edits_allowed_fields_only(): void
    {
        $u = $this->makeUser();
        $b = $this->booking($u);
        Sanctum::actingAs($u);
        $this->getJson("/api/my-bookings/{$b->id}")->assertOk()->assertJsonPath('editable', true)->assertJsonPath('booking_ref', $b->booking_ref);
        $this->putJson("/api/my-bookings/{$b->id}", ['notes' => 'ركبتي', 'pain_level' => 'متوسط', 'complaints' => ['آلام الظهر'], 'status' => 'confirmed', 'appointment_date' => '2030-01-01'])->assertOk();
        $b->refresh();
        $this->assertSame('ركبتي', $b->notes);
        $this->assertSame('pending', $b->status);                       // status and date are not client-editable
        $this->assertNotSame('2030-01-01', $b->appointment_date->toDateString());
    }

    public function test_other_clients_and_past_or_cancelled_bookings_are_refused(): void
    {
        $u = $this->makeUser(); $other = $this->makeUser();
        $b = $this->booking($u);
        Sanctum::actingAs($other);
        $this->getJson("/api/my-bookings/{$b->id}")->assertNotFound();
        $this->putJson("/api/my-bookings/{$b->id}", ['notes' => 'x'])->assertNotFound();
        Sanctum::actingAs($u);
        $b->update(['status' => 'cancelled']);
        $this->putJson("/api/my-bookings/{$b->id}", ['notes' => 'x'])->assertStatus(422);
        $b->update(['status' => 'pending', 'appointment_date' => now()->subDay()->toDateString()]);
        $this->putJson("/api/my-bookings/{$b->id}", ['notes' => 'x'])->assertStatus(422);
    }

    public function test_guest_needs_the_token_and_phone_alone_is_not_enough(): void
    {
        $b = $this->booking($this->makeUser(), null, ['user_id' => null, 'guest_name' => 'ضيف', 'guest_phone' => '01012345678']);
        $tok = str_repeat('a', 40);
        $b->forceFill(['guest_token_hash' => hash('sha256', $tok)])->save();
        $this->getJson("/api/guest/bookings/{$b->id}")->assertStatus(401);
        $this->getJson("/api/guest/bookings/{$b->id}", ['X-Guest-Token' => str_repeat('b', 40)])->assertNotFound();
        $this->getJson("/api/guest/bookings/{$b->id}", ['X-Guest-Token' => $tok])->assertOk()->assertJsonPath('guest_name', 'ضيف');
        $this->putJson("/api/guest/bookings/{$b->id}", ['notes' => 'ملاحظة'], ['X-Guest-Token' => $tok])->assertOk();
        $this->assertSame('ملاحظة', $b->fresh()->notes);
    }
}
