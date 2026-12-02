<?php

namespace Tests\Feature\Api;

use App\Models\Center;
use App\Support\DefaultInstructions;
use Laravel\Sanctum\Sanctum;

class InstructionsTest extends ApiTestCase
{
    public function test_flyer_default_has_the_three_sections_and_all_items(): void
    {
        $i = DefaultInstructions::elsharawy();
        $this->assertCount(3, $i['sections']);
        $count = fn ($s) => collect($s['groups'])->sum(fn ($g) => count($g['items']));
        $this->assertSame([3, 7, 11], array_map($count, $i['sections']));
        $this->assertNotEmpty($i['notice']);
        $this->assertNotEmpty($i['footer']);
    }

    public function test_admin_saves_instructions_and_the_public_center_shows_them(): void
    {
        Sanctum::actingAs($this->admin());
        $body = ['content' => ['instructions' => ['sections' => [['title' => 'عامة', 'groups' => [['title' => null, 'items' => [['text' => 'سطر 1', 'notes' => ['ملاحظة']]]]]]], 'notice' => 'ن', 'footer' => 'ف']]];
        $this->putJson('/api/admin/center', $body)->assertOk();
        $this->getJson('/api/center')->assertOk()->assertJsonPath('content.instructions.sections.0.groups.0.items.0.text', 'سطر 1');
    }

    public function test_instructions_are_validated(): void
    {
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/admin/center', ['content' => ['instructions' => ['sections' => [['title' => '', 'groups' => []]]]]])->assertStatus(422);
        $this->putJson('/api/admin/center', ['content' => ['instructions' => ['sections' => [['title' => 'x', 'groups' => [['items' => [['text' => str_repeat('ا', 701)]]]]]]]]])->assertStatus(422);
    }

    public function test_a_customer_cannot_edit_them(): void
    {
        Sanctum::actingAs($this->makeUser('customer'));
        $this->putJson('/api/admin/center', ['content' => ['instructions' => ['sections' => []]]])->assertStatus(403);
    }
}
