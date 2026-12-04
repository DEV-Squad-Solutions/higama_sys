<?php

namespace Tests\Feature\Api;

use App\Models\Center;
use App\Models\Consultation;
use Laravel\Sanctum\Sanctum;

/** A client's consultation request: own list, admin reply and delete, and the centre's on/off switch for the section. */
class ConsultationTest extends ApiTestCase
{
    private function ask(\App\Models\User $u, string $msg = 'سؤال خاص'): Consultation
    {
        Sanctum::actingAs($u);
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => $u->name, 'message' => $msg])->assertOk();
        return Consultation::latest('id')->firstOrFail();
    }

    public function test_a_client_sees_only_his_own_consultations(): void
    {
        $a = $this->makeUser('customer'); $b = $this->makeUser('customer');
        $mine = $this->ask($a, 'سؤال أ');
        $this->ask($b, 'سؤال ب');
        Sanctum::actingAs($a);
        $rows = $this->getJson('/api/consultations/my')->assertOk()->json();
        $this->assertCount(1, $rows);
        $this->assertSame($mine->id, $rows[0]['id']);
        $this->assertArrayNotHasKey('user_id', $rows[0]);
    }

    public function test_only_the_desk_lists_every_consultation(): void
    {
        $c = $this->makeUser('customer');
        $this->ask($c);
        Sanctum::actingAs($c);
        $this->getJson('/api/consultations')->assertForbidden();
        Sanctum::actingAs($this->admin());
        $this->getJson('/api/consultations')->assertOk()->assertJsonCount(1);
    }

    public function test_the_desk_replies_then_deletes_and_it_disappears_for_the_client(): void
    {
        $c = $this->makeUser('customer');
        $k = $this->ask($c);
        Sanctum::actingAs($this->admin());
        $this->putJson("/api/consultations/{$k->id}", ['doctor_reply' => 'اشرب مياه كفاية.'])->assertOk();
        Sanctum::actingAs($c);
        $this->getJson('/api/consultations/my')->assertOk()->assertJsonPath('0.doctor_reply', 'اشرب مياه كفاية.');
        Sanctum::actingAs($this->admin());
        $this->deleteJson("/api/consultations/{$k->id}")->assertOk();
        Sanctum::actingAs($c);
        $this->getJson('/api/consultations/my')->assertOk()->assertJsonCount(0);
    }

    /** The centre's switch hides the section from client accounts and the API refuses them, while the desk keeps working. */
    public function test_the_centre_can_switch_the_client_section_off(): void
    {
        $c = $this->makeUser('customer');
        $this->ask($c);
        $center = Center::default();
        $center->forceFill(['content' => ['home' => ['hidden' => ['consults']]]])->save();

        Sanctum::actingAs($c);
        $this->getJson('/api/consultations/my')->assertForbidden();
        $this->postJson('/api/consultations', ['type' => 'chat', 'name' => 'x', 'message' => 'y'])->assertForbidden();

        Sanctum::actingAs($this->admin());
        $this->getJson('/api/consultations')->assertOk()->assertJsonCount(1);

        $center->forceFill(['content' => ['home' => ['hidden' => []]]])->save();
        Sanctum::actingAs($c);
        $this->getJson('/api/consultations/my')->assertOk()->assertJsonCount(1);
    }
}
