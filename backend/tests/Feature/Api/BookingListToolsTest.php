<?php

namespace Tests\Feature\Api;

use App\Models\AuditLog;
use App\Models\Booking;
use Laravel\Sanctum\Sanctum;

/** Admin bookings list: day/status/payment/search filters and soft delete. */
class BookingListToolsTest extends ApiTestCase
{
    public function test_filters_by_date_status_payment_and_search(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);

        $today = now()->toDateString();
        $later = now()->addDays(3)->toDateString();

        $a = $this->booking($this->makeUser(), null, ['appointment_date' => $today, 'status' => 'pending', 'payment_method' => 'center', 'payment_status' => 'unpaid']);
        $b = $this->booking($this->makeUser(), null, ['appointment_date' => $later, 'status' => 'confirmed']);
        $b->forceFill(['payment_method' => 'online', 'payment_status' => 'paid', 'payment_amount' => 300])->save();
        $c = $this->booking($this->makeUser(), null, ['appointment_date' => $today, 'status' => 'cancelled', 'guest_name' => 'ضيف مميز', 'guest_phone' => '01099998888', 'user_id' => null]);

        // date filter: only today's two
        $r = $this->getJson('/api/bookings?date=' . $today)->assertOk();
        $ids = collect($r->json('data'))->pluck('id');
        $this->assertTrue($ids->contains($a->id));
        $this->assertTrue($ids->contains($c->id));
        $this->assertFalse($ids->contains($b->id));

        // status filter
        $r = $this->getJson('/api/bookings?status=confirmed')->assertOk();
        $this->assertEquals([$b->id], collect($r->json('data'))->pluck('id')->all());

        // payment filters
        $this->assertEquals([$b->id], collect($this->getJson('/api/bookings?payment=paid')->json('data'))->pluck('id')->all());
        $centerIds = collect($this->getJson('/api/bookings?payment=center')->json('data'))->pluck('id');
        $this->assertTrue($centerIds->contains($a->id));
        $this->assertFalse($centerIds->contains($b->id));
        $unpaidIds = collect($this->getJson('/api/bookings?payment=unpaid')->json('data'))->pluck('id');
        $this->assertTrue($unpaidIds->contains($a->id));
        $this->assertFalse($unpaidIds->contains($b->id));

        // search: guest name, phone and booking ref
        $this->assertEquals([$c->id], collect($this->getJson('/api/bookings?q=' . urlencode('ضيف مميز'))->json('data'))->pluck('id')->all());
        $this->assertEquals([$c->id], collect($this->getJson('/api/bookings?q=01099998888')->json('data'))->pluck('id')->all());
        $this->assertEquals([$a->id], collect($this->getJson('/api/bookings?q=' . urlencode($a->booking_ref))->json('data'))->pluck('id')->all());

        // search by registered user name
        $name = $a->user->name;
        $this->assertTrue(collect($this->getJson('/api/bookings?q=' . urlencode($name))->json('data'))->pluck('id')->contains($a->id));
    }

    public function test_admin_soft_delete_hides_booking_and_audits(): void
    {
        $admin = $this->admin();
        Sanctum::actingAs($admin);
        $b = $this->booking($this->makeUser());

        $this->deleteJson('/api/bookings/' . $b->id)->assertOk();

        $this->assertSoftDeleted('bookings', ['id' => $b->id]);   // still in the DB, recoverable
        $ids = collect($this->getJson('/api/bookings')->json('data'))->pluck('id');
        $this->assertFalse($ids->contains($b->id));               // hidden from the list
        $this->assertNull(Booking::find($b->id));
        $this->assertNotNull(Booking::withTrashed()->find($b->id));

        $log = AuditLog::where('target_id', $b->id)->latest('id')->first();
        $this->assertNotNull($log);
        $this->assertStringContainsString('DELETE', $log->action);
    }

    public function test_specialist_cannot_delete_and_customer_only_cancels(): void
    {
        $sp = \App\Models\Specialist::create(['name' => 'د. تجربة', 'is_active' => true]);
        $specUser = $this->makeUser('specialist');
        $sp->user_id = $specUser->id;
        $sp->save();
        $b = $this->booking($this->makeUser(), null, ['specialist_id' => $sp->id]);

        Sanctum::actingAs($specUser);
        $this->deleteJson('/api/bookings/' . $b->id)->assertStatus(403);
        $this->assertNotNull(Booking::find($b->id));   // nothing deleted

        $owner = $this->makeUser();
        $b2 = $this->booking($owner);
        Sanctum::actingAs($owner);
        $this->deleteJson('/api/bookings/' . $b2->id)->assertOk();
        $this->assertNotNull(Booking::find($b2->id));  // cancelled, not deleted
        $this->assertEquals('cancelled', $b2->fresh()->status);
    }
}
