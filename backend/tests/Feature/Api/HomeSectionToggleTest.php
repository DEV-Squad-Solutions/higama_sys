<?php

namespace Tests\Feature\Api;

use Laravel\Sanctum\Sanctum;

/** Hiding a home section and showing it again (an empty hidden list must be stored). */
class HomeSectionToggleTest extends ApiTestCase
{
    public function test_hide_then_show_again(): void
    {
        Sanctum::actingAs($this->admin());
        $this->putJson('/api/admin/center', ['content' => ['home' => ['hidden' => ['gallery']]]])->assertOk()->assertJsonPath('content.home.hidden', ['gallery']);
        $this->putJson('/api/admin/center', ['content' => ['home' => ['hidden' => []]]])->assertOk()->assertJsonPath('content.home.hidden', []);
    }
}
