<?php

namespace Tests\Feature\Api;

class SetupTest extends ApiTestCase
{
    private function payload(array $o = []): array
    {
        return array_merge(['name' => 'First Admin', 'email' => 'first@example.test', 'password' => 'Str0ngPass1', 'password_confirmation' => 'Str0ngPass1'], $o);
    }

    public function test_first_run_creates_one_admin_then_locks(): void
    {
        $this->getJson('/api/setup/status')->assertOk()->assertJson(['installed' => false]);

        $res = $this->postJson('/api/setup', $this->payload())->assertCreated();
        $this->assertSame('admin', $res->json('user.role'));
        $this->assertArrayHasKey('token', $res->json());
        $this->assertArrayNotHasKey('password', $res->json('user'));
        $this->assertNotSame('Str0ngPass1', \App\Models\User::first()->getRawOriginal('password'));

        $this->getJson('/api/setup/status')->assertJson(['installed' => true]);
        $this->postJson('/api/setup', $this->payload(['email' => 'second@example.test']))->assertStatus(409);
        $this->assertSame(1, \App\Models\User::where('role', 'admin')->count());
    }

    public function test_weak_or_mismatched_password_is_rejected(): void
    {
        $this->postJson('/api/setup', $this->payload(['password' => 'weakpass', 'password_confirmation' => 'weakpass']))->assertStatus(422);
        $this->postJson('/api/setup', $this->payload(['password_confirmation' => 'Different1']))->assertStatus(422);
        $this->assertSame(0, \App\Models\User::count());
    }
}
