<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

/** The proof upload works for the booking's own customer, and a wrong booking never leaks a framework error. */
class ProofOwnershipTest extends ApiTestCase
{
    public function test_logged_in_customer_uploads_proof_for_their_own_booking(): void
    {
        Storage::fake('local');
        $u = $this->makeUser('customer');
        $b = $this->booking($u);
        Sanctum::actingAs($u);
        $this->post("/api/my-bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png', 300, 300)], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('ok', true);
        $this->assertNotNull($b->fresh()->proof_uploaded_at);
    }

    public function test_staff_who_booked_for_a_client_gets_a_friendly_error_not_a_model_message(): void
    {
        $client = $this->makeUser('customer');
        $b = $this->booking($client);
        Sanctum::actingAs($this->makeUser('admin'));
        $r = $this->post("/api/my-bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png')], ['Accept' => 'application/json']);
        $r->assertStatus(404);
        $this->assertStringNotContainsString('No query results', $r->getContent());
        $this->assertStringNotContainsString('App\\Models', $r->getContent());
        $this->assertNotEmpty($r->json('message'));
    }

    public function test_staff_can_attach_proof_for_a_client_and_a_customer_cannot_use_that_route(): void
    {
        Storage::fake('local');
        $client = $this->makeUser('customer');
        $b = $this->booking($client);
        Sanctum::actingAs($this->makeUser('customer'));
        $this->post("/api/admin/bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png')], ['Accept' => 'application/json'])->assertStatus(403);
        $this->assertNull($b->fresh()->proof_uploaded_at);

        Sanctum::actingAs($this->makeUser('admin'));
        $this->post("/api/admin/bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png', 300, 300)], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('ok', true);
        $this->assertNotNull($b->fresh()->proof_uploaded_at);
        $this->post("/api/admin/bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])->assertStatus(422);
    }
}
