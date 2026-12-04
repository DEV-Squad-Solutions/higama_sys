<?php

namespace Tests\Feature\Api;

use App\Support\MailSettings;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

class PlatformMailTest extends ApiTestCase
{
    private function payload(array $x = []): array
    {
        return array_merge(['host' => 'smtp.example.test', 'port' => 587, 'encryption' => 'tls', 'username' => 'info@example.test', 'password' => 'S3cret-Pass', 'from_address' => 'info@example.test', 'from_name' => 'المنصة'], $x);
    }

    public function test_only_super_admin_can_use_mail_settings(): void
    {
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/platform/mail')->assertForbidden();
        $this->putJson('/api/platform/mail', $this->payload())->assertForbidden();
        $this->postJson('/api/platform/mail/test', ['to' => 'a@b.test'])->assertForbidden();
    }

    public function test_password_is_encrypted_and_never_returned(): void
    {
        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $r = $this->putJson('/api/platform/mail', $this->payload())->assertOk()->assertJsonPath('has_password', true)->assertJsonPath('configured', true);
        $this->assertStringNotContainsString('S3cret-Pass', $r->getContent());
        $this->assertStringNotContainsString('S3cret-Pass', $this->getJson('/api/platform/mail')->getContent());
        $this->assertStringNotContainsString('S3cret-Pass', (string) DB::table('platform_settings')->value('value'));
        // leaving the password blank keeps the saved one
        $this->putJson('/api/platform/mail', $this->payload(['password' => '', 'host' => 'smtp2.example.test']))->assertOk()->assertJsonPath('has_password', true)->assertJsonPath('host', 'smtp2.example.test');
        MailSettings::apply();
        $this->assertSame('S3cret-Pass', config('mail.mailers.smtp.password'));
        $this->assertSame('smtp2.example.test', config('mail.mailers.smtp.host'));
        $this->assertSame('info@example.test', config('mail.from.address'));
        $this->assertSame('smtp', config('mail.default'));
    }

    public function test_validation_and_custom_template(): void
    {
        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $this->putJson('/api/platform/mail', $this->payload(['host' => 'bad host;x']))->assertStatus(422);
        $this->putJson('/api/platform/mail', $this->payload(['from_address' => 'nope']))->assertStatus(422);
        $this->putJson('/api/platform/mail', $this->payload(['templates' => ['otp' => ['subject' => 'كودك {code}', 'intro' => 'أهلاً {name}']]]))->assertOk();
        $t = MailSettings::template('otp', ['code' => '654321', 'name' => 'منى']);
        $this->assertSame('كودك 654321', $t['subject']);
        $this->assertSame('أهلاً منى', $t['intro']);
        $d = MailSettings::template('reset', ['center' => 'الشراوي']);
        $this->assertSame('الشراوي: إعادة تعيين كلمة المرور', $d['subject']);
    }

    public function test_unconfigured_leaves_env_mail_alone(): void
    {
        config(['mail.default' => 'log']);
        MailSettings::apply();
        $this->assertSame('log', config('mail.default'));
        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $this->postJson('/api/platform/mail/test', ['to' => 'a@b.test'])->assertStatus(422);
    }
}
