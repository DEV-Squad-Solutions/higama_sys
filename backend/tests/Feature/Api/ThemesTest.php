<?php

namespace Tests\Feature\Api;

use App\Models\Center;
use Laravel\Sanctum\Sanctum;

class ThemesTest extends ApiTestCase
{
    private function center(): Center
    {
        return Center::create(['name' => 'A', 'slug' => Center::makeSlug('A')]);
    }

    public function test_super_admin_lists_and_picks_a_preset(): void
    {
        $c = $this->center();
        Sanctum::actingAs($this->makeUser('super_admin', ['center_id' => null]));
        $this->getJson('/api/platform/themes')->assertOk()->assertJsonCount(9);
        $this->putJson('/api/platform/centers/' . $c->id, ['theme_preset' => 'rose'])->assertOk();
        $this->getJson('/api/centers/' . $c->slug)->assertOk()->assertJsonPath('theme.preset', 'rose')->assertJsonPath('theme.color', '#B23A64');
        $this->putJson('/api/platform/centers/' . $c->id, ['theme_preset' => 'neon'])->assertStatus(422);
    }

    public function test_center_admin_cannot_change_the_theme(): void
    {
        $c = $this->center();
        $c->update(['theme' => ['preset' => 'ocean', 'color' => '#1D5FA8']]);
        Sanctum::actingAs($this->makeUser('admin', ['center_id' => $c->id]));
        $this->putJson('/api/admin/center', ['name' => 'Renamed', 'theme' => ['color' => '#00ff00']], ['X-Center' => $c->slug])->assertOk();
        $c->refresh();
        $this->assertSame('Renamed', $c->name);
        $this->assertSame('#1D5FA8', $c->theme['color']);
    }

    public function test_themes_list_is_super_admin_only(): void
    {
        $c = $this->center();
        Sanctum::actingAs($this->makeUser('admin', ['center_id' => $c->id]));
        $this->getJson('/api/platform/themes', ['X-Center' => $c->slug])->assertStatus(403);
    }
}
