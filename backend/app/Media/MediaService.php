<?php

namespace App\Media;

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * The single door for uploads. Validates the real bytes, re-draws and resizes images, stores on a Laravel disk
 * (public or private by kind) and records the file in the `media` table so nothing is left orphaned.
 */
class MediaService
{
    public function __construct(private ImageProcessor $images) {}

    /** @return array{path:string,url:?string,thumb_path:?string,thumb_url:?string,mime:string,size:int,width:int,height:int,media_id:int,hero_warn:?string} */
    public function storeImage(UploadedFile $file, string $kind, string $dir, ?int $centerId = null, ?int $userId = null): array
    {
        $rule = config("media.kinds.$kind") ?? throw new MediaException('نوع الملف غير معروف.');
        if (! $file->isValid()) throw new MediaException('الملف ما اترفعش. جرّب تاني.');
        if ($file->getSize() > $rule['max_kb'] * 1024) throw new MediaException('الصورة أكبر من ' . intdiv($rule['max_kb'], 1024) . ' ميجا. صغّرها وجرّب تاني.');
        $bytes = (string) file_get_contents($file->getRealPath());
        $out = $this->images->process($bytes, (int) $rule['max_px']);
        // صورة الشخص في الهيرو: تتحوّل لإطار القوس 3:4 وتتشال منها الخلفية الفاتحة/الشطرنج تلقائيًا.
        $heroWarn = null;
        if ($kind === 'hero') {
            $out = $this->images->heroPortrait($out['data'], min(1200, (int) $rule['max_px']));
            $heroWarn = $out['warn'] ?? null;
        }
        $disk = config($rule['private'] ? 'media.private_disk' : 'media.public_disk');
        $base = trim($dir, '/') . '/' . Str::random(40);
        $path = $base . '.' . $out['ext'];
        $st = Storage::disk($disk);
        if (! $st->put($path, $out['data'])) throw new MediaException('تعذر حفظ الصورة.');
        $thumb = null;
        if (($rule['thumb'] ?? 0) > 0) {
            $t = $this->images->thumbnail($out['data'], (int) $rule['thumb']);
            $thumb = $base . '_t.' . $t['ext'];
            $st->put($thumb, $t['data']);
        }
        $m = Media::create(['center_id' => $centerId, 'user_id' => $userId, 'kind' => $kind, 'disk' => $disk, 'path' => $path, 'thumb_path' => $thumb,
            'mime' => $out['mime'], 'size' => strlen($out['data']), 'width' => $out['width'], 'height' => $out['height']]);
        return ['path' => $path, 'url' => $rule['private'] ? null : $st->url($path), 'thumb_path' => $thumb, 'thumb_url' => ($thumb && ! $rule['private']) ? $st->url($thumb) : null,
            'mime' => $out['mime'], 'size' => $m->size, 'width' => $out['width'], 'height' => $out['height'], 'media_id' => $m->id,
            'hero_warn' => $heroWarn];
    }

    /** HEIC/HEIF (iPhone) cannot be re-drawn by GD here. Kept working as before: checked by real type and size, then stored untouched. */
    public function storeHeic(UploadedFile $file, string $dir, ?int $centerId = null, ?int $userId = null): ?array
    {
        $real = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        if (! in_array($real, ['image/heic', 'image/heif'], true)) return null;
        if ($file->getSize() > config('media.kinds.image.max_kb') * 1024) throw new MediaException('الصورة أكبر من 12 ميجا.');
        $disk = config('media.public_disk');
        $path = trim($dir, '/') . '/' . Str::random(40) . '.heic';
        if (! Storage::disk($disk)->putFileAs(dirname($path), $file, basename($path))) throw new MediaException('تعذر حفظ الصورة.');
        $m = Media::create(['center_id' => $centerId, 'user_id' => $userId, 'kind' => 'image', 'disk' => $disk, 'path' => $path, 'mime' => $real, 'size' => $file->getSize()]);
        return ['path' => $path, 'url' => Storage::disk($disk)->url($path), 'thumb_path' => null, 'thumb_url' => null, 'mime' => $real, 'size' => $m->size, 'width' => 0, 'height' => 0, 'media_id' => $m->id];
    }

    /** Video is stored as it came (no transcoding). Only the real type and size are checked. */
    public function storeVideo(UploadedFile $file, string $dir, ?int $centerId = null, ?int $userId = null): array
    {
        $rule = config('media.video');
        if (! $file->isValid()) throw new MediaException('الملف ما اترفعش. جرّب تاني.');
        if ($file->getSize() > $rule['max_kb'] * 1024) throw new MediaException('الفيديو أكبر من ' . intdiv($rule['max_kb'], 1024) . ' ميجا.');
        $real = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        if (! in_array($real, $rule['mimes'], true)) throw new MediaException('نوع الفيديو غير مدعوم (MP4 أو WebM أو MOV).');
        $ext = ['video/mp4' => 'mp4', 'video/webm' => 'webm', 'video/quicktime' => 'mov'][$real];
        $disk = config('media.public_disk');
        $path = trim($dir, '/') . '/' . Str::random(40) . '.' . $ext;
        if (! Storage::disk($disk)->putFileAs(dirname($path), $file, basename($path))) throw new MediaException('تعذر حفظ الفيديو.');
        $m = Media::create(['center_id' => $centerId, 'user_id' => $userId, 'kind' => 'video', 'disk' => $disk, 'path' => $path, 'mime' => $real, 'size' => $file->getSize()]);
        return ['path' => $path, 'url' => Storage::disk($disk)->url($path), 'thumb_path' => null, 'thumb_url' => null, 'mime' => $real, 'size' => $m->size, 'width' => 0, 'height' => 0, 'media_id' => $m->id];
    }

    /** Removes the file, its thumbnail and its record. Missing files are fine. */
    public function delete(?string $path, ?string $disk = null): void
    {
        if (! $path) return;
        $rows = Media::where('path', $path)->get();
        foreach ($rows as $m) { Storage::disk($m->disk)->delete(array_filter([$m->path, $m->thumb_path])); $m->delete(); }
        if ($rows->isEmpty() && $disk) Storage::disk($disk)->delete($path);
    }
}
