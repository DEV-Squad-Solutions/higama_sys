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

    public function test_stats_cards_are_editable(): void
    {
        Sanctum::actingAs($this->admin());
        $items = [['t' => '٢٠٠+', 'd' => 'جلسة'], ['t' => '', 'd' => 'أخصائي'], ['t' => '', 'd' => ''], ['t' => '', 'd' => '']];
        $this->putJson('/api/admin/center', ['content' => ['home' => ['stats' => ['items' => $items]]]])->assertOk()->assertJsonPath('content.home.stats.items.0.t', '٢٠٠+');
    }
}
