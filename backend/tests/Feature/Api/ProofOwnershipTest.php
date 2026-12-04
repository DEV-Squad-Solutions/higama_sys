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

    /** The transfer screenshot is private: no public URL comes back, the file sits on the private disk, and only staff of its own centre can stream it. */
    public function test_proof_is_private_and_has_no_public_url(): void
    {
        Storage::fake('local');
        Storage::fake('public');
        $u = $this->makeUser('customer');
        $b = $this->booking($u);
        Sanctum::actingAs($u);
        $r = $this->post("/api/my-bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png', 300, 300)], ['Accept' => 'application/json'])->assertOk();
        $this->assertArrayNotHasKey('url', $r->json());
        $this->assertArrayNotHasKey('proof_url', $r->json());
        $path = $b->fresh()->proof_path;
        $this->assertNotEmpty($path);
        Storage::disk('local')->assertExists($path);
        Storage::disk('public')->assertMissing($path);
        $this->assertStringNotContainsString('/storage/', $r->getContent());

        $admin = $this->makeUser('admin');
        Sanctum::actingAs($admin);
        $this->get("/api/admin/bookings/{$b->id}/proof", ['Accept' => 'application/json'])->assertOk();
    }

    /** Another centre's staff never reach the booking or its screenshot: the centre scope hides the row. */
    public function test_staff_of_another_centre_cannot_reach_the_proof(): void
    {
        Storage::fake('local');
        $home = \App\Models\Center::default();
        $other = \App\Models\Center::create(['name' => 'Other', 'slug' => 'other-proof']);
        $u = $this->makeUser('customer');
        $b = $this->booking($u);
        Sanctum::actingAs($u);
        $this->post("/api/my-bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p.png', 300, 300)], ['Accept' => 'application/json'])->assertOk();

        // staff of the other centre: their own centre is fixed by the middleware, so the booking is simply not there
        $outsider = $this->makeUser('admin', ['center_id' => $other->id]);
        Sanctum::actingAs($outsider);
        $this->get("/api/admin/bookings/{$b->id}/proof", ['Accept' => 'application/json'])->assertStatus(404);
        $this->post("/api/admin/bookings/{$b->id}/proof", ['proof' => UploadedFile::fake()->image('p2.png', 300, 300)], ['Accept' => 'application/json'])->assertStatus(404);
        $this->get("/api/bookings/{$b->id}", ['Accept' => 'application/json'])->assertStatus(404);

        // staff of the booking's own centre: yes
        $insider = $this->makeUser('admin', ['center_id' => $home->id]);
        Sanctum::actingAs($insider);
        $this->get("/api/admin/bookings/{$b->id}/proof", ['Accept' => 'application/json'])->assertOk();
    }
}
