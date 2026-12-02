<?php

namespace Tests\Feature\Api;

use App\Models\Center;
use App\Models\Specialist;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

class ProfileEditTest extends ApiTestCase
{
    private function ctr(string $n): Center { return Center::create(['name' => $n, 'slug' => Center::makeSlug($n)]); }

    public function test_every_role_edits_own_name_phone_bio(): void
    {
        $a = $this->ctr('Prof A');
        foreach (['customer', 'staff', 'admin', 'specialist', 'super_admin'] as $role) {
            $u = $this->makeUser($role, $role === 'super_admin' ? [] : ['center_id' => $a->id]);
            Sanctum::actingAs($u);
            $this->putJson('/api/me', ['name' => 'New ' . $role, 'phone' => '0101' . random_int(1000000, 9999999), 'bio' => 'bio ' . $role])->assertOk()->assertJsonPath('user.name', 'New ' . $role)->assertJsonPath('user.bio', 'bio ' . $role);
            $this->assertSame($role, $u->fresh()->role);
        }
    }

    public function test_role_and_center_cannot_be_changed_from_profile(): void
    {
        $a = $this->ctr('Prof B'); $b = $this->ctr('Prof C');
        $u = $this->makeUser('customer', ['center_id' => $a->id]);
        Sanctum::actingAs($u);
        $this->putJson('/api/me', ['name' => 'Zed', 'role' => 'super_admin', 'center_id' => $b->id])->assertOk();
        $this->assertSame('customer', $u->fresh()->role);
        $this->assertSame($a->id, $u->fresh()->center_id);
    }

    public function test_phone_must_be_unique_inside_the_center_only(): void
    {
        $a = $this->ctr('Prof D'); $b = $this->ctr('Prof E');
        $one = $this->makeUser('customer', ['center_id' => $a->id, 'phone' => '01011111111']);
        $two = $this->makeUser('customer', ['center_id' => $a->id, 'phone' => '01022222222']);
        $other = $this->makeUser('customer', ['center_id' => $b->id, 'phone' => '01033333333']);
        Sanctum::actingAs($two);
        $this->putJson('/api/me', ['phone' => '01011111111'])->assertStatus(422);
        $this->putJson('/api/me', ['phone' => '01022222222'])->assertOk();            // own number again is fine
        Sanctum::actingAs($other);
        $this->putJson('/api/me', ['phone' => '01011111111'])->assertOk();            // same number in another center is fine
    }

    public function test_email_change_needs_current_password_and_is_unique_per_center(): void
    {
        $a = $this->ctr('Prof F');
        $x = $this->makeUser('customer', ['center_id' => $a->id, 'email' => 'x@p.test']);
        $y = $this->makeUser('customer', ['center_id' => $a->id, 'email' => 'y@p.test']);
        Sanctum::actingAs($y);
        $this->putJson('/api/me', ['email' => 'new@p.test'])->assertStatus(422);
        $this->putJson('/api/me', ['email' => 'new@p.test', 'current_password' => 'wrong-pass-1'])->assertStatus(422);
        $this->putJson('/api/me', ['email' => 'x@p.test', 'current_password' => 'Password123!'])->assertStatus(422);
        $this->putJson('/api/me', ['email' => 'new@p.test', 'current_password' => 'Password123!'])->assertOk()->assertJsonPath('user.email', 'new@p.test');
        $this->assertNull($y->fresh()->email_verified_at);
    }

    public function test_change_password_needs_current_one_and_keeps_response_clean(): void
    {
        $u = $this->makeUser('admin');
        Sanctum::actingAs($u);
        $this->postJson('/api/me/password', ['current_password' => 'nope-nope-1', 'password' => 'Brand-New-1x', 'password_confirmation' => 'Brand-New-1x'])->assertStatus(422);
        $this->postJson('/api/me/password', ['current_password' => 'Password123!', 'password' => 'Brand-New-1x', 'password_confirmation' => 'Brand-New-1x'])->assertOk();
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('Brand-New-1x', $u->fresh()->password));
    }

    public function test_doctor_edits_own_card_and_photo_only(): void
    {
        Storage::fake('public');
        $a = $this->ctr('Prof G');
        $d1 = $this->makeUser('specialist', ['center_id' => $a->id]); $d2 = $this->makeUser('specialist', ['center_id' => $a->id]);
        $s1 = Specialist::withoutGlobalScopes()->forceCreate(['center_id' => $a->id, 'name' => 'Dr One', 'is_active' => true, 'user_id' => $d1->id]);
        $s2 = Specialist::withoutGlobalScopes()->forceCreate(['center_id' => $a->id, 'name' => 'Dr Two', 'is_active' => true, 'user_id' => $d2->id]);
        Sanctum::actingAs($d1);
        $this->putJson('/api/specialist/me', ['name' => 'Dr One Edited', 'title' => 'استشاري', 'bio' => 'خبرة ١٠ سنين'])->assertOk()->assertJsonPath('bio', 'خبرة ١٠ سنين');
        $r = $this->postJson('/api/specialist/me/photo', ['photo' => UploadedFile::fake()->image('p.jpg', 200, 200)])->assertOk();
        $this->assertNotNull($r->json('photo_url'));
        $this->postJson('/api/specialist/me/photo', ['photo' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])->assertStatus(422);
        $this->assertSame('Dr Two', $s2->fresh()->name);
        $this->assertSame('Dr One Edited', $s1->fresh()->name);
        Sanctum::actingAs($this->makeUser('customer', ['center_id' => $a->id]));
        $this->postJson('/api/specialist/me/photo', ['photo' => UploadedFile::fake()->image('p.jpg')])->assertNotFound();
    }
}
