<?php

namespace Tests\Feature\Api;

use App\Models\Booking;
use App\Models\Center;
use App\Models\GalleryItem;
use App\Models\TherapySession;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

class ContentAndGuestTest extends ApiTestCase
{
    private function payload(TherapySession $s, array $extra = []): array
    {
        return $extra + [
            'therapy_session_id' => $s->id, 'appointment_date' => now()->addDays(2)->toDateString(), 'appointment_start' => '10:00',
            'conditions' => ['none'], 'goals' => ['relax'], 'gender' => 'male', 'blood_thinner' => false,
        ];
    }

    private function adminOf(Center $c): User
    {
        return $this->makeUser('admin', ['center_id' => $c->id]);
    }

    public function test_a_cancelled_slot_can_be_booked_again_but_a_live_one_cannot(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $a = $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Mona', 'guest_phone' => '01001112222']))->assertCreated();
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Sara', 'guest_phone' => '01001112223']))->assertStatus(422);
        $this->deleteJson('/api/guest/bookings/' . $a->json('id'), [], ['X-Guest-Token' => $a->json('guest_token')])->assertOk();
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Sara', 'guest_phone' => '01001112223']))->assertCreated();
    }

    public function test_an_unverified_phone_number_alone_reveals_no_guest_bookings(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $res = $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Mona', 'guest_phone' => '+20 100 111 2222']))->assertCreated();
        $id = $res->json('id');
        // someone types Mona's number into their own profile: still no records, no access, in any format
        foreach (['01001112222', '+201001112222', '00201001112222'] as $ph) {
            $stranger = $this->makeUser('customer', ['phone' => $ph]);
            Sanctum::actingAs($stranger);
            $this->getJson('/api/my-bookings')->assertOk()->assertJsonCount(0);
            $this->getJson('/api/bookings')->assertOk()->assertJsonCount(0, 'data');
            $this->getJson("/api/my-bookings/$id")->assertNotFound();
            $this->deleteJson("/api/bookings/$id")->assertForbidden();
        }
        $this->assertSame('pending', \App\Models\Booking::withoutGlobalScopes()->find($id)->status);
    }

    public function test_account_owned_bookings_stay_visible_and_never_cross_centers(): void
    {
        $this->openWeek();
        $u = $this->makeUser('customer', ['phone' => '01001112222']);
        $b = $this->booking($u);
        Sanctum::actingAs($u);
        $this->getJson('/api/my-bookings')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', $b->id);
        // the same person's account in another center sees nothing of this center's bookings
        $other = Center::create(['name' => 'Other', 'slug' => 'other-bk']);
        $twin = $this->makeUser('customer', ['phone' => '01001112222', 'center_id' => $other->id]);
        Sanctum::actingAs($twin);
        $this->getJson('/api/my-bookings')->assertOk()->assertJsonCount(0);
        $this->getJson("/api/my-bookings/{$b->id}")->assertNotFound();
    }

    public function test_guest_books_with_name_and_phone_and_manages_only_with_token(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $res = $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Mona', 'guest_phone' => '+20 100 111 2222']))->assertCreated();
        $token = $res->json('guest_token');
        $this->assertNotEmpty($token);
        $this->assertArrayNotHasKey('guest_token_hash', $res->json());
        $b = Booking::first();
        $this->assertNull($b->user_id);
        $this->assertSame('01001112222', $b->guest_phone);
        $this->assertNotSame($token, $b->guest_token_hash);

        $this->getJson('/api/guest/bookings')->assertStatus(401);
        $this->getJson('/api/guest/bookings', ['X-Guest-Token' => 'x'])->assertStatus(401);
        $this->getJson('/api/guest/bookings', ['X-Guest-Token' => str_repeat('a', 40)])->assertOk()->assertJsonCount(0);
        $this->getJson('/api/guest/bookings', ['X-Guest-Token' => $token])->assertOk()->assertJsonCount(1);
        $this->deleteJson('/api/guest/bookings/' . $b->id, [], ['X-Guest-Token' => str_repeat('b', 40)])->assertNotFound();
        $this->deleteJson('/api/guest/bookings/' . $b->id, [], ['X-Guest-Token' => $token])->assertOk();
        $this->assertSame('cancelled', $b->fresh()->status);
    }

    public function test_guest_needs_name_and_phone_and_user_cannot_send_guest_fields(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $this->postJson('/api/bookings/guest', $this->payload($s))->assertStatus(422)->assertJsonValidationErrors(['guest_name', 'guest_phone']);
        Sanctum::actingAs($this->makeUser());
        $this->postJson('/api/bookings', $this->payload($s, ['guest_name' => 'x', 'guest_phone' => '01000000000']))->assertStatus(422);
        $this->postJson('/api/bookings', $this->payload($s))->assertCreated();
    }

    public function test_cannot_book_a_service_of_another_center(): void
    {
        $this->openWeek();
        $other = Center::create(['name' => 'Other', 'slug' => 'other']);
        $s = TherapySession::withoutGlobalScopes()->forceCreate(['name' => 'X', 'name_ar' => 'س', 'duration_minutes' => 60, 'price' => 1, 'is_active' => true, 'center_id' => $other->id]);
        $this->postJson('/api/bookings/guest', $this->payload($s, ['guest_name' => 'Mona', 'guest_phone' => '01001112222']))->assertStatus(422);
    }

    public function test_feedback_only_after_the_session_one_per_booking_1_to_5(): void
    {
        $this->openWeek();
        $s = $this->therapy();
        $u = $this->makeUser();
        $past = $this->booking($u, $s, ['appointment_date' => now()->subDays(3)->toDateString(), 'appointment_start' => '10:00', 'appointment_end' => '11:00', 'appointment_time' => '10:00']);
        $future = $this->booking($u, $s, ['appointment_date' => now()->addDays(3)->toDateString(), 'appointment_start' => '12:00', 'appointment_end' => '13:00', 'appointment_time' => '12:00']);
        Sanctum::actingAs($u);
        $this->postJson("/api/bookings/{$past->id}/feedback", ['rating' => 6])->assertStatus(422);
        $this->postJson("/api/bookings/{$past->id}/feedback", ['rating' => 0])->assertStatus(422);
        $this->postJson("/api/bookings/{$future->id}/feedback", ['rating' => 5])->assertStatus(422);
        $this->postJson("/api/bookings/{$past->id}/feedback", ['rating' => 4, 'comment' => 'good'])->assertOk();
        $this->postJson("/api/bookings/{$past->id}/feedback", ['rating' => 5])->assertOk();
        $this->assertDatabaseCount('booking_feedback', 1);
        $mine = collect($this->getJson('/api/my-bookings')->assertOk()->json())->firstWhere('id', $past->id);
        $this->assertSame(5, $mine['feedback']['rating']);
        // somebody else cannot rate it
        Sanctum::actingAs($this->makeUser());
        $this->postJson("/api/bookings/{$past->id}/feedback", ['rating' => 1])->assertForbidden();
    }

    public function test_works_public_shows_only_published_and_admin_manages(): void
    {
        $c = Center::default();
        Sanctum::actingAs($this->adminOf($c));
        $this->postJson('/api/admin/works', ['title' => 'Team camp', 'work_date' => '2026-10', 'is_published' => true])->assertCreated();
        $this->postJson('/api/admin/works', ['title' => 'Draft'])->assertCreated();
        $this->postJson('/api/admin/works', ['title' => 'Bad', 'work_date' => '2026-13'])->assertStatus(422);
        $this->getJson('/api/works')->assertOk()->assertJsonCount(1, 'data');
        Sanctum::actingAs($this->makeUser());
        $this->postJson('/api/admin/works', ['title' => 'x'])->assertForbidden();
    }

    public function test_testimonials_public_shows_published_and_admin_manages(): void
    {
        Sanctum::actingAs($this->adminOf(Center::default()));
        $id = $this->postJson('/api/admin/testimonials', ['name' => 'منى', 'text' => 'خدمة ممتازة', 'rating' => 4, 'role' => 'عميلة'])->assertCreated()->json('id');
        $this->postJson('/api/admin/testimonials', ['name' => 'مخفي', 'text' => 'مسودة', 'rating' => 5, 'is_published' => false])->assertCreated();
        $this->postJson('/api/admin/testimonials', ['name' => 'x', 'text' => 'ok text', 'rating' => 6])->assertStatus(422);
        $this->getJson('/api/testimonials')->assertOk()->assertJsonCount(1)->assertJsonPath('0.rating', 4);
        $this->putJson("/api/admin/testimonials/$id", ['text' => 'تعديل', 'rating' => 5])->assertOk();
        $this->getJson('/api/testimonials')->assertJsonPath('0.text', 'تعديل');
        $this->deleteJson("/api/admin/testimonials/$id")->assertOk();
        $this->getJson('/api/testimonials')->assertJsonCount(0);
        Sanctum::actingAs($this->makeUser());
        $this->postJson('/api/admin/testimonials', ['name' => 'x', 'text' => 'abc', 'rating' => 5])->assertForbidden();
    }

    public function test_home_section_texts_are_editable_and_validated(): void
    {
        Sanctum::actingAs($this->adminOf(Center::default()));
        $home = ['reviews' => ['title' => 'قالوا عننا', 'sub' => null], 'faq' => ['items' => [['q' => 'سؤال جديد؟', 'a' => 'إجابة']]], 'hidden' => ['cta']];
        $this->putJson('/api/admin/center', ['content' => ['home' => $home]])->assertOk()->assertJsonPath('content.home.reviews.title', 'قالوا عننا')->assertJsonPath('content.home.hidden.0', 'cta');
        $this->getJson('/api/center')->assertJsonPath('content.home.faq.items.0.q', 'سؤال جديد؟');
        $this->putJson('/api/admin/center', ['content' => ['home' => ['hidden' => ['nope']]]])->assertStatus(422);
        $this->putJson('/api/admin/center', ['content' => ['home' => ['why' => ['items' => [['i' => 'x y']]]]]])->assertStatus(422);
        Sanctum::actingAs($this->makeUser());
        $this->putJson('/api/admin/center', ['content' => ['home' => $home]])->assertForbidden();
    }

    public function test_gallery_publishes_directly_and_uploads_stay_in_the_center_folder(): void
    {
        Storage::fake('public');
        $c = Center::default();
        Sanctum::actingAs($this->adminOf($c));
        $up = $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->image('a.png', 100, 100)])->assertCreated()->json();
        $this->assertStringStartsWith("centers/{$c->id}/", $up['path']);
        $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->create('x.php', 10, 'application/x-php')])->assertStatus(422);
        $this->postJson('/api/admin/gallery', ['type' => 'one', 'image_path' => $up['path'], 'is_published' => true])->assertCreated();
        $this->postJson('/api/admin/gallery', ['type' => 'one', 'image_path' => 'centers/999/other.png'])->assertStatus(422);
        $this->postJson('/api/admin/gallery', ['type' => 'one', 'image_path' => '../../.env'])->assertStatus(422);
        $this->getJson('/api/gallery')->assertOk()->assertJsonCount(1);
    }

    public function test_content_is_isolated_between_centers(): void
    {
        $a = Center::default();
        $b = Center::create(['name' => 'B', 'slug' => 'b']);
        GalleryItem::withoutGlobalScopes()->forceCreate(['center_id' => $b->id, 'type' => 'one', 'is_published' => true, 'consent' => true]);
        $this->getJson('/api/gallery', ['X-Center' => $a->slug])->assertOk()->assertJsonCount(0);
        $this->getJson('/api/gallery', ['X-Center' => $b->slug])->assertOk()->assertJsonCount(1);
        Sanctum::actingAs($this->adminOf($a));
        $this->getJson('/api/admin/gallery', ['X-Center' => $b->slug])->assertOk()->assertJsonCount(0);
    }

    public function test_staff_only_reach_what_they_were_granted(): void
    {
        $c = Center::default();
        Sanctum::actingAs($this->adminOf($c));
        $r = $this->postJson('/api/admin/staff', ['name' => 'Sara', 'email' => 'sara@x.test', 'password' => 'Str0ngPass1', 'perms' => ['services']])->assertCreated();
        $this->postJson('/api/admin/staff', ['name' => 'Bad', 'email' => 'b@x.test', 'password' => 'Str0ngPass1', 'perms' => ['everything']])->assertStatus(422);
        $staff = User::find($r->json('id'));
        $this->assertSame('staff', $staff->role);
        Sanctum::actingAs($staff);
        $this->postJson('/api/sessions', ['name' => 'Cup', 'name_ar' => 'ح', 'duration_minutes' => 60, 'price' => 100])->assertCreated();
        $this->postJson('/api/admin/works', ['title' => 'x'])->assertForbidden();
        $this->getJson('/api/users')->assertForbidden();
        $this->postJson('/api/admin/staff', ['name' => 'x', 'email' => 'y@x.test', 'password' => 'Str0ngPass1', 'perms' => ['users']])->assertForbidden();
        $this->getJson('/api/platform/centers')->assertForbidden();
    }

    public function test_branches_single_primary(): void
    {
        Sanctum::actingAs($this->adminOf(Center::default()));
        $this->postJson('/api/admin/branches', ['name' => 'Main', 'is_primary' => true])->assertCreated();
        $this->postJson('/api/admin/branches', ['name' => 'Second', 'is_primary' => true, 'lat' => 30.1, 'lng' => 31.2])->assertCreated();
        $rows = $this->getJson('/api/branches')->assertOk()->json();
        $this->assertSame(1, collect($rows)->where('is_primary', true)->count());
        $this->assertSame('Second', $rows[0]['name']);
    }
}
