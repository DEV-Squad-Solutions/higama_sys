<?php

namespace Tests\Feature\Api;

use App\Models\Center;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

class ValidationTest extends ApiTestCase
{
    private function super(): void
    {
        $u = new User(['name' => 'S', 'email' => 's@x.test', 'password' => 'Passw0rd!x']);
        $u->forceFill(['role' => 'super_admin', 'center_id' => null])->save();
        Sanctum::actingAs($u);
    }

    private function payload(array $o = []): array
    {
        return $o + ['name' => 'Alpha Center', 'name_ar' => 'مركز ألفا', 'admin_name' => 'Adm', 'admin_email' => 'a@alpha.test', 'admin_password' => 'Passw0rd!x'];
    }

    public function test_center_names_are_unique_ignoring_case_spaces_and_language(): void
    {
        $this->super();
        $this->postJson('/api/platform/centers', $this->payload())->assertCreated();
        foreach ([
            ['name' => '  alpha   CENTER '],            // case + spaces
            ['name' => 'ALPHACENTER'],
            ['name' => 'Beta', 'name_ar' => 'مركز  الفا'],  // arabic: hamza + spaces
            ['name' => 'مركز ألفا'],                    // arabic name used as the english name
        ] as $i => $o) {
            $r = $this->postJson('/api/platform/centers', $this->payload($o + ['admin_email' => "z$i@x.test"]));
            $r->assertStatus(422);
            $this->assertStringContainsString('بنفس الاسم', json_encode($r->json('errors'), JSON_UNESCAPED_UNICODE));
        }
        $this->assertSame(2, Center::count());   // the seeded default + Alpha
    }

    public function test_renaming_cannot_take_another_centers_name_but_can_keep_its_own(): void
    {
        $this->super();
        $a = $this->postJson('/api/platform/centers', $this->payload())->json('id');
        $b = $this->postJson('/api/platform/centers', $this->payload(['name' => 'Beta', 'name_ar' => 'بيتا', 'admin_email' => 'b@x.test']))->json('id');
        $this->putJson("/api/platform/centers/$b", ['name' => 'alpha center'])->assertStatus(422)->assertJsonValidationErrors('name');
        $this->putJson("/api/platform/centers/$b", ['name_ar' => 'مركز ألفا'])->assertStatus(422)->assertJsonValidationErrors('name_ar');
        $this->putJson("/api/platform/centers/$b", ['name' => 'BETA'])->assertOk();          // own name, new case
        $this->putJson("/api/platform/centers/$a", ['name' => 'Alpha Center'])->assertOk();
    }

    public function test_slug_is_safe_unique_and_case_insensitive(): void
    {
        $this->super();
        $this->postJson('/api/platform/centers', $this->payload(['slug' => 'Alpha']))->assertCreated();
        $this->assertSame('alpha', Center::where('name', 'Alpha Center')->value('slug'));
        foreach (['ALPHA', 'bad slug', 'a/b', 'x_y', '-x', 'platform', 'api'] as $i => $s) {
            $this->postJson('/api/platform/centers', $this->payload(['name' => "N$i", 'name_ar' => null, 'slug' => $s, 'admin_email' => "q$i@x.test"]))
                ->assertStatus(422)->assertJsonValidationErrors('slug');
        }
    }

    public function test_egyptian_phone_rule_and_arabic_messages(): void
    {
        $this->super();
        foreach (['123', '0123456789', '01912345678', 'abc'] as $p) {
            $r = $this->postJson('/api/platform/centers', $this->payload(['admin_phone' => $p, 'admin_email' => null]));
            $r->assertStatus(422)->assertJsonValidationErrors('admin_phone');
            $this->assertMatchesRegularExpression('/[\x{0600}-\x{06FF}]/u', $r->json('errors.admin_phone.0'));   // Arabic message
        }
        $this->postJson('/api/platform/centers', $this->payload(['admin_phone' => '+20 101 234 5678', 'admin_email' => null]))->assertCreated();
        $this->assertTrue(User::withoutGlobalScopes()->where('phone', '01012345678')->exists());

        $this->flushHeaders();
        $r = $this->postJson('/api/auth/register', ['name' => 'x']);
        $r->assertStatus(422);
        $this->assertStringNotContainsString('field is required', json_encode($r->json()));   // no English text
        $this->postJson('/api/auth/register', ['name' => 'Ali', 'phone' => '12345', 'password' => 'Passw0rd1', 'password_confirmation' => 'Passw0rd1'])->assertJsonValidationErrors('phone');
        $this->postJson('/api/auth/register', ['name' => 'Ali', 'email' => 'ali@x.test', 'phone' => '01112345678', 'password' => 'Passw0rd1', 'password_confirmation' => 'Passw0rd1'])->assertStatus(201);
        $this->postJson('/api/auth/register', ['name' => 'Ali2', 'email' => 'ali2@x.test', 'phone' => '+201112345678', 'password' => 'Passw0rd1', 'password_confirmation' => 'Passw0rd1'])->assertJsonValidationErrors('phone');   // duplicate after normalizing
    }
}
