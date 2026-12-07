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

    /**
     * صورة الشخص في الهيرو: تتحول دايمًا لإطار 3:4 بتقصّة cover من فوق (من غير فراغات ولا تشويه)،
     * ولو الخلفية فاتحة أو شطرنج محروق جوه الصورة بتتشال عشان خلفية القوس هي اللي تبان.
     *
     * @return array{data:string,mime:string,ext:string,width:int,height:int,cutout:bool,warn:?string}
     */
    public function heroPortrait(string $bytes, int $maxPx = 1200): array
    {
        $im = @imagecreatefromstring($bytes);
        if (! $im) throw new MediaException('الملف مش صورة سليمة.');
        imagealphablending($im, false);
        imagesavealpha($im, true);
        $w = imagesx($im); $h = imagesy($im);
        $scale = min(1, $maxPx / max(1, max($w, $h)));
        if ($scale < 1) {
            $nw = max(1, (int) round($w * $scale)); $nh = max(1, (int) round($h * $scale));
            $r = imagescale($im, $nw, $nh, IMG_BICUBIC);
            if ($r) { $im = $r; $w = $nw; $h = $nh; imagealphablending($im, false); imagesavealpha($im, true); }
        }
        $hadAlpha = $this->hasAlpha($im, 'image/png');
        $cutout = false;
        if (! $hadAlpha) $cutout = $this->stripLightBackdrop($im);
        // لو مفيش شفافية ومنقدرناش نشيل الخلفية، بنقولها للمسؤول بدل ما تظهر خلفية مليانة تفاصيل جوه القوس
        $warn = (! $hadAlpha && ! $cutout)
            ? 'الصورة ملهاش خلفية شفافة ومنقدرناش نشيل الخلفية تلقائيًا. ارفع PNG بخلفية شفافة، أو صورة الشخص على خلفية سادة فاتحة، عشان القوس يبان نضيف.'
            : null;
        $im = $this->cropTop($im, 3, 4);
        imagealphablending($im, false); imagesavealpha($im, true);
        $w = imagesx($im); $h = imagesy($im);
        [$data, $mime, $ext] = $this->encode($im, true, 'image/png');
        return ['data' => $data, 'mime' => $mime, 'ext' => $ext, 'width' => $w, 'height' => $h, 'cutout' => $cutout, 'warn' => $warn];
    }

    /** يشيل الخلفية الفاتحة/الشطرنج المتصلة بحواف الصورة بس (مش أي أبيض جوه الصورة زي شعار على تيشيرت). */
    private function stripLightBackdrop($im): bool
    {
        $w = imagesx($im); $h = imagesy($im);
        if ($w < 4 || $h < 4) return false;
        // ماسك بدقة أعلى + تنعيم للحواف، عشان القصّة متطلعش مسننة على الشاشات الكبيرة
        $mw = min($w, 360); $mh = max(4, (int) round($h * $mw / $w));
        $mask = imagecreatetruecolor($mw, $mh);
        imagecopyresampled($mask, $im, 0, 0, 0, 0, $mw, $mh, $w, $h);
        // عتبة الإضاءة بتتظبط من حدود الصورة: خلفية بيضا أو شطرنج رمادي فاتح، من غير ما ناكل هدوم أو شعر غامق
        $lum = function (int $c): float {
            return 0.299 * (($c >> 16) & 255) + 0.587 * (($c >> 8) & 255) + 0.114 * ($c & 255);
        };
        $border = [];
        for ($x = 0; $x < $mw; $x++) { $border[] = $lum(imagecolorat($mask, $x, 0)); $border[] = $lum(imagecolorat($mask, $x, $mh - 1)); }
        for ($y = 1; $y < $mh - 1; $y++) { $border[] = $lum(imagecolorat($mask, 0, $y)); $border[] = $lum(imagecolorat($mask, $mw - 1, $y)); }
        sort($border);
        $lightFrac = count(array_filter($border, fn ($l) => $l >= 200)) / max(1, count($border));
        $floor = 200.0;
        if ($lightFrac >= 0.5) {
            // حدود فاتحة = غالبًا خلفية شطرنج، فبننزل شوية تحت 200 عشان نغطي المربعات الرمادي
            $p10 = $border[(int) floor(count($border) * 0.10)] ?? 200;
            $floor = max(175.0, min(200.0, $p10 - 10));
        }
        $isLight = function (int $c) use ($lum, $floor): bool {
            $r = ($c >> 16) & 255; $g = ($c >> 8) & 255; $b = $c & 255;
            return $lum($c) >= $floor && (max($r, $g, $b) - min($r, $g, $b)) <= 30;
        };
        // visited كسلسلة بايتات وأرقام بكسل على الستاك: أخف بكتير من array من array
        $seen = str_repeat("\0", $mw * $mh);
        $stack = [];
        for ($x = 0; $x < $mw; $x++) { $stack[] = $x; $stack[] = ($mh - 1) * $mw + $x; }
        for ($y = 1; $y < $mh - 1; $y++) { $stack[] = $y * $mw; $stack[] = $y * $mw + $mw - 1; }
        $count = 0;
        while ($stack) {
            $k = array_pop($stack);
            if ($seen[$k] !== "\0") continue;
            $x = $k % $mw; $y = intdiv($k, $mw);
            if (! $isLight(imagecolorat($mask, $x, $y))) continue;
            $seen[$k] = "\1"; $count++;
            if ($x + 1 < $mw) $stack[] = $k + 1;
            if ($x > 0) $stack[] = $k - 1;
            if ($y + 1 < $mh) $stack[] = $k + $mw;
            if ($y > 0) $stack[] = $k - $mw;
        }
        if ($count < (int) round($mw * $mh * 0.06)) return false;
        // ماسك أبيض/أسود بنفس مقاس الصورة، مكبّر بتداخل (مش أقرب جار) + تنعيم = شفافية متدرجة على الحواف
        $bin = imagecreatetruecolor($mw, $mh);
        $black = imagecolorallocate($bin, 0, 0, 0);
        $white = imagecolorallocate($bin, 255, 255, 255);
        imagefilledrectangle($bin, 0, 0, $mw, $mh, $black);
        for ($k = 0, $n = $mw * $mh; $k < $n; $k++) {
            if ($seen[$k] !== "\0") imagesetpixel($bin, $k % $mw, intdiv($k, $mw), $white);
        }
        $soft = imagecreatetruecolor($w, $h);
        imagecopyresampled($soft, $bin, 0, 0, 0, 0, $w, $h, $mw, $mh);
        imagefilter($soft, IMG_FILTER_GAUSSIAN_BLUR);
        unset($seen);
        imagealphablending($im, false);
        imagesavealpha($im, true);
        for ($y = 0; $y < $h; $y++) {
            for ($x = 0; $x < $w; $x++) {
                $g = imagecolorat($soft, $x, $y) & 255;
                if ($g === 0) continue;
                $c = imagecolorat($im, $x, $y);
                imagesetpixel($im, $x, $y, imagecolorallocatealpha($im, ($c >> 16) & 255, ($c >> 8) & 255, $c & 255, min(127, (int) round(127 * $g / 255))));
            }
        }
        return true;
    }

    /** قصّة cover لإطار 3:4 مثبتة من فوق عشان الراس تفضل ظاهرة. */
    private function cropTop($im, int $aw, int $ah)
    {
        $w = imagesx($im); $h = imagesy($im);
        $target = $aw / $ah;
        if ($w / $h > $target) {
            $nw = max(1, (int) round($h * $target));
            $out = imagecrop($im, ['x' => (int) round(($w - $nw) / 2), 'y' => 0, 'width' => $nw, 'height' => $h]);
        } else {
            $nh = max(1, min($h, (int) round($w / $target)));
            $out = imagecrop($im, ['x' => 0, 'y' => 0, 'width' => $w, 'height' => $nh]);
        }
        return $out ?: $im;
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
