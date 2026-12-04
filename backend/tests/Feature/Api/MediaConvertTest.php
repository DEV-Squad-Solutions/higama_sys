<?php

namespace Tests\Feature\Api;

use Illuminate\Support\Facades\Storage;

class MediaConvertTest extends ApiTestCase
{
    public function test_dry_run_changes_nothing_and_apply_keeps_the_original(): void
    {
        Storage::fake('public');
        $u = $this->makeUser('customer');
        $im = imagecreatetruecolor(1600, 1200); ob_start(); imagejpeg($im); $jpg = ob_get_clean();
        Storage::disk('public')->put('avatars/old.jpg', $jpg);
        $u->forceFill(['avatar_path' => 'avatars/old.jpg'])->save();

        $this->artisan('media:convert')->assertSuccessful();
        $this->assertSame('avatars/old.jpg', $u->fresh()->avatar_path);

        $this->artisan('media:convert --apply')->assertSuccessful();
        $this->assertStringEndsWith('-c.webp', $u->fresh()->avatar_path);
        Storage::disk('public')->assertExists('avatars/old.jpg');
        Storage::disk('public')->assertExists($u->fresh()->avatar_path);
    }
}
