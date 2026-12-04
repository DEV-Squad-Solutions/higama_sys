<?php

namespace App\Media;

/**
 * Looks at the real bytes (not the file name or the browser's MIME), re-draws the picture with GD
 * (which drops EXIF, GPS and anything hidden after the image data), resizes it and encodes WebP when possible.
 */
class ImageProcessor
{
    public const ALLOWED = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    private const MAX_PIXELS = 40_000_000;   // refuse decompression bombs before GD allocates memory

    public static function canWebp(): bool
    {
        return (bool) config('media.webp', true) && function_exists('imagewebp');
    }

    /** @return array{mime:string,ext:string,width:int,height:int,data:string} */
    public function inspect(string $bytes): array
    {
        $info = @getimagesizefromstring($bytes);
        if (! $info) throw new MediaException('الملف مش صورة سليمة.');
        $mime = $info['mime'] ?? '';
        if (! isset(self::ALLOWED[$mime])) throw new MediaException('الصورة لازم تكون JPG أو PNG أو WebP.');
        [$w, $h] = $info;
        if ($w < 1 || $h < 1 || $w * $h > self::MAX_PIXELS) throw new MediaException('أبعاد الصورة كبيرة قوي.');
        $real = (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
        if ($real !== $mime) throw new MediaException('الملف مش صورة سليمة.');
        return ['mime' => $mime, 'ext' => self::ALLOWED[$mime], 'width' => $w, 'height' => $h, 'data' => $bytes];
    }

    /**
     * @return array{data:string,mime:string,ext:string,width:int,height:int}
     */
    public function process(string $bytes, int $maxPx, ?int $forceSquare = null): array
    {
        $i = $this->inspect($bytes);
        $im = @imagecreatefromstring($bytes);
        if (! $im) throw new MediaException('الملف مش صورة سليمة.');
        if ($i['mime'] === 'image/jpeg' && function_exists('exif_read_data')) {
            $o = (int) (@exif_read_data('data://image/jpeg;base64,' . base64_encode($bytes))['Orientation'] ?? 1);
            $im = match ($o) { 3 => imagerotate($im, 180, 0) ?: $im, 6 => imagerotate($im, -90, 0) ?: $im, 8 => imagerotate($im, 90, 0) ?: $im, default => $im };
        }
        $w = imagesx($im); $h = imagesy($im);
        $scale = min(1, $maxPx / max($w, $h));
        if ($scale < 1) {
            $nw = max(1, (int) round($w * $scale)); $nh = max(1, (int) round($h * $scale));
            $res = imagescale($im, $nw, $nh, IMG_BICUBIC);
            if ($res) { $im = $res; $w = $nw; $h = $nh; }
        }
        imagealphablending($im, false); imagesavealpha($im, true);
        $hasAlpha = $this->hasAlpha($im, $i['mime']);
        [$data, $mime, $ext] = $this->encode($im, $hasAlpha, $i['mime']);
        return ['data' => $data, 'mime' => $mime, 'ext' => $ext, 'width' => $w, 'height' => $h];
    }

    public function thumbnail(string $bytes, int $maxPx): array
    {
        return $this->process($bytes, $maxPx);
    }

    private function hasAlpha($im, string $srcMime): bool
    {
        if ($srcMime === 'image/jpeg') return false;
        $w = imagesx($im); $h = imagesy($im);
        $stepx = max(1, intdiv($w, 64)); $stepy = max(1, intdiv($h, 64));
        for ($y = 0; $y < $h; $y += $stepy) for ($x = 0; $x < $w; $x += $stepx) if (((imagecolorat($im, $x, $y) >> 24) & 0x7F) > 0) return true;
        return false;
    }

    private function encode($im, bool $alpha, string $srcMime): array
    {
        ob_start();
        if (self::canWebp()) {
            imagewebp($im, null, (int) config('media.webp_quality', 82));
            return [ob_get_clean(), 'image/webp', 'webp'];
        }
        if ($alpha || $srcMime === 'image/png') { imagepng($im, null, 8); return [ob_get_clean(), 'image/png', 'png']; }
        imagejpeg($im, null, (int) config('media.jpeg_quality', 85));
        return [ob_get_clean(), 'image/jpeg', 'jpg'];
    }
}
