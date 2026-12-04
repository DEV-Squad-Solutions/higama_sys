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

    public function test_work_with_video_only_and_customer_cannot_upload(): void
    {
        $a = $this->admin();
        Sanctum::actingAs($a);
        $up = $this->postJson('/api/admin/upload', ['file' => \Illuminate\Http\UploadedFile::fake()->createWithContent('v.mp4', "\0\0\0\x18ftypmp42\0\0\0\0mp42isom\0\0\0\x08free")])->assertCreated()->json();
        $this->postJson('/api/admin/works', ['title' => 'فيديو', 'is_published' => true, 'video_path' => $up['path']])->assertCreated()->assertJsonPath('video_url', fn ($v) => str_contains((string) $v, $up['path']));
        $this->getJson('/api/works')->assertOk()->assertJsonPath('data.0.title', 'فيديو');
        Sanctum::actingAs($this->makeUser('customer'));
        $this->postJson('/api/admin/upload', ['file' => \Illuminate\Http\UploadedFile::fake()->image('a.png', 50, 50)])->assertForbidden();
    }

    public function test_client_feedback_shows_right_away_one_per_client_and_admin_can_hide(): void
    {
        $c = $this->makeUser('customer');
        Sanctum::actingAs($c);
        $this->postJson('/api/my/testimonial', ['text' => 'تجربة ممتازة', 'rating' => 5])->assertCreated()->assertJsonPath('is_published', true);
        $this->postJson('/api/my/testimonial', ['text' => 'تجربة ممتازة جداً', 'rating' => 4])->assertCreated();
        $this->assertSame(1, \App\Models\Testimonial::count());
        $this->getJson('/api/testimonials')->assertOk()->assertJsonCount(1)->assertJsonPath('0.text', 'تجربة ممتازة جداً')->assertJsonPath('0.name', $c->name);
        $this->postJson('/api/my/testimonial', ['text' => 'x', 'rating' => 5])->assertStatus(422);
        $this->postJson('/api/my/testimonial', ['text' => 'تمام', 'rating' => 9])->assertStatus(422);
        $id = \App\Models\Testimonial::first()->id;
        Sanctum::actingAs($this->admin());
        $this->putJson("/api/admin/testimonials/$id", ['is_published' => false])->assertOk();
        Sanctum::actingAs($c);
        $this->postJson('/api/my/testimonial', ['text' => 'تعديل بعد الإخفاء', 'rating' => 5])->assertCreated()->assertJsonPath('is_published', false);
        $this->getJson('/api/testimonials')->assertOk()->assertJsonCount(0);
    }
}
