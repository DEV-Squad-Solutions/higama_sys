<?php

namespace Tests\Feature\Api;

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

/** Every picture goes through MediaService: real bytes checked, resized, metadata dropped, recorded in the media table. */
class MediaUploadTest extends ApiTestCase
{
    public function test_image_is_resized_reencoded_and_recorded_with_old_response_shape(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->makeUser('admin'));
        $r = $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->image('big.jpg', 3000, 1500)])->assertCreated();
        $r->assertJsonStructure(['path', 'url']);
        $this->assertLessThanOrEqual(2048, $r->json('width'));
        $this->assertStringStartsWith('centers/', $r->json('path'));
        Storage::disk('public')->assertExists($r->json('path'));
        $m = Media::where('path', $r->json('path'))->first();
        $this->assertNotNull($m);
        $this->assertSame('image', $m->kind);
        $this->assertGreaterThan(0, $m->size);
    }

    public function test_a_fake_image_with_image_name_is_rejected(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->makeUser('admin'));
        $f = UploadedFile::fake()->createWithContent('evil.png', '<?php echo 1; ?>');
        $this->postJson('/api/admin/upload', ['file' => $f])->assertStatus(422);
        $this->assertSame(0, Media::count());
    }

    public function test_png_with_transparency_keeps_it(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->makeUser('admin'));
        $im = imagecreatetruecolor(40, 40); imagesavealpha($im, true); imagealphablending($im, false);
        imagefill($im, 0, 0, imagecolorallocatealpha($im, 0, 0, 0, 127));
        ob_start(); imagepng($im); $png = ob_get_clean();
        $r = $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->createWithContent('t.png', $png)])->assertCreated();
        $bytes = Storage::disk('public')->get($r->json('path'));
        $out = imagecreatefromstring($bytes);
        $this->assertGreaterThan(0, (imagecolorat($out, 5, 5) >> 24) & 0x7F, 'corner stays transparent');
    }

    public function test_delete_removes_file_thumb_and_row(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->makeUser('admin'));
        $r = $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->image('a.png', 900, 900)])->assertCreated();
        $row = Media::first();
        $this->assertNotNull($row->thumb_path);
        app(\App\Media\MediaService::class)->delete($row->path);
        Storage::disk('public')->assertMissing($row->path);
        Storage::disk('public')->assertMissing($row->thumb_path);
        $this->assertSame(0, Media::count());
    }

    public function test_iphone_heic_is_still_accepted_and_stored(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->makeUser('admin'));
        $heic = "\0\0\0\x18ftypheic\0\0\0\0mif1heic\0\0\0\x08free";
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($heic);
        if (! in_array($mime, ['image/heic', 'image/heif'], true)) $this->markTestSkipped("this libmagic reports $mime for the sample");
        $r = $this->postJson('/api/admin/upload', ['file' => UploadedFile::fake()->createWithContent('i.heic', $heic)])->assertCreated();
        $this->assertStringEndsWith('.heic', $r->json('path'));
        Storage::disk('public')->assertExists($r->json('path'));
    }
}
