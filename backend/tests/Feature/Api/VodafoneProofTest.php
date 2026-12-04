<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

/** Manual Vodafone Cash: the customer uploads a screenshot, only an admin can see it, the admin confirms. */
class VodafoneProofTest extends ApiTestCase
{
    private function book(array $extra = []): \Illuminate\Testing\TestResponse
    {
        $s = $this->therapy();
        return $this->postJson('/api/bookings/guest', $extra + [
            'therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
            'guest_name' => 'Mona', 'guest_phone' => '01001112222',
        ]);
    }

    private function png(string $name = 'p.png', int $kb = 10): UploadedFile
    {
        return UploadedFile::fake()->image($name, 200, 300)->size($kb);
    }

    public function test_a_guest_booking_needs_no_email_and_is_pending(): void
    {
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $this->assertSame('pending', $r->json('status'));
        $this->assertArrayNotHasKey('confirm_email_sent', $r->json());
        $this->assertArrayNotHasKey('payment_url', $r->json());
    }

    public function test_amount_due_is_the_full_price_or_the_fixed_deposit_from_one_place(): void
    {
        $c = Center::default();
        $this->assertEquals(300.0, $c->amountDue(300));
        $c->update(['pay_mode' => 'fixed', 'pay_deposit' => 100]);
        $this->assertEquals(100.0, $c->fresh()->amountDue(300));
        $this->assertEquals(80.0, $c->fresh()->amountDue(80));   // never more than the price
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $this->assertEquals(100.0, (float) Booking::withoutGlobalScopes()->find($r->json('id'))->payment_amount);
    }

    public function test_guest_uploads_an_image_and_only_an_admin_can_open_it(): void
    {
        Storage::fake('local');
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $id = $r->json('id'); $tok = ['X-Guest-Token' => $r->json('guest_token')];
        $up = $this->post("/api/guest/bookings/$id/proof", ['proof' => $this->png()], $tok + ['Accept' => 'application/json'])->assertOk();
        $this->assertNotNull($up->json('proof_uploaded_at'));
        $b = Booking::withoutGlobalScopes()->find($id);
        $this->assertMatchesRegularExpression('#^proofs/[A-Za-z0-9]{40}\.(png|jpg|jpeg|webp)$#', $b->proof_path);
        $this->assertStringNotContainsString($b->booking_ref, $b->proof_path);
        Storage::disk('local')->assertExists($b->proof_path);
        // never in an API body
        $this->assertArrayNotHasKey('proof_path', $this->getJson("/api/guest/bookings/$id", $tok)->json());
        // no token, wrong token, and a customer all fail
        $this->getJson("/api/admin/bookings/$id/proof")->assertUnauthorized();
        $this->getJson("/api/admin/bookings/$id/proof", $tok)->assertUnauthorized();
        Sanctum::actingAs($this->makeUser());
        $this->getJson("/api/admin/bookings/$id/proof")->assertForbidden();
        Sanctum::actingAs($this->admin());
        $this->get("/api/admin/bookings/$id/proof")->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_only_images_under_the_size_cap_and_only_with_the_right_token(): void
    {
        Storage::fake('local');
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $id = $r->json('id'); $tok = ['X-Guest-Token' => $r->json('guest_token'), 'Accept' => 'application/json'];
        $this->post("/api/guest/bookings/$id/proof", ['proof' => UploadedFile::fake()->create('x.pdf', 20, 'application/pdf')], $tok)->assertStatus(422);
        $this->post("/api/guest/bookings/$id/proof", ['proof' => UploadedFile::fake()->create('x.svg', 5, 'image/svg+xml')], $tok)->assertStatus(422);
        $this->post("/api/guest/bookings/$id/proof", ['proof' => $this->png('big.png', 7000)], $tok)->assertStatus(422);
        $this->post("/api/guest/bookings/$id/proof", ['proof' => $this->png()], ['X-Guest-Token' => str_repeat('a', 40), 'Accept' => 'application/json'])->assertStatus(404);
        $this->assertNull(Booking::withoutGlobalScopes()->find($id)->proof_path);
    }

    public function test_a_second_upload_replaces_the_first_file(): void
    {
        Storage::fake('local');
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $id = $r->json('id'); $tok = ['X-Guest-Token' => $r->json('guest_token'), 'Accept' => 'application/json'];
        $this->post("/api/guest/bookings/$id/proof", ['proof' => $this->png()], $tok)->assertOk();
        $first = Booking::withoutGlobalScopes()->find($id)->proof_path;
        $this->post("/api/guest/bookings/$id/proof", ['proof' => $this->png('q.png')], $tok)->assertOk();
        $second = Booking::withoutGlobalScopes()->find($id)->proof_path;
        $this->assertNotSame($first, $second);
        Storage::disk('local')->assertMissing($first);
        Storage::disk('local')->assertExists($second);
    }

    public function test_admin_confirms_from_the_booking_and_nothing_cancels_a_pending_one(): void
    {
        $this->openWeek();
        $r = $this->book()->assertCreated();
        $id = $r->json('id');
        Booking::withoutGlobalScopes()->whereKey($id)->update(['created_at' => now()->subDays(3)]);
        $this->getJson('/api/guest/bookings', ['X-Guest-Token' => $r->json('guest_token')])->assertOk();
        $this->assertSame('pending', Booking::withoutGlobalScopes()->find($id)->status);   // no auto-cancel
        Sanctum::actingAs($this->admin());
        $this->putJson("/api/bookings/$id", ['status' => 'confirmed'])->assertOk();
        $this->assertSame('confirmed', Booking::withoutGlobalScopes()->find($id)->status);
    }
}
