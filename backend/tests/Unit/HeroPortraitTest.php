<?php

namespace Tests\Unit;

use App\Media\ImageProcessor;
use Tests\TestCase;

class HeroPortraitTest extends TestCase
{
    /** صورة بورتريه بخلفية بيضا وشخص بحواف دايرية (زي صورة مرفوعة عادية). */
    private function whiteBgPortrait(int $w = 600, int $h = 900): string
    {
        $im = imagecreatetruecolor($w, $h);
        imagefilledrectangle($im, 0, 0, $w, $h, imagecolorallocate($im, 255, 255, 255));
        imagefilledellipse($im, (int) ($w / 2), (int) ($h * 0.28), (int) ($w * 0.26), (int) ($h * 0.24), imagecolorallocate($im, 198, 154, 118));
        $body = imagecolorallocate($im, 20, 24, 34);
        imagefilledrectangle($im, (int) ($w * 0.3), (int) ($h * 0.42), (int) ($w * 0.7), $h, $body);
        imagefilledellipse($im, (int) ($w / 2), (int) ($h * 0.42), (int) ($w * 0.4), (int) ($h * 0.2), $body);
        ob_start(); imagepng($im); return ob_get_clean();
    }

    public function test_white_background_is_removed_and_frame_is_3_by_4(): void
    {
        $proc = new ImageProcessor();
        $t = microtime(true);
        $out = $proc->heroPortrait($this->whiteBgPortrait());
        $ms = (microtime(true) - $t) * 1000;

        $this->assertTrue($out['cutout'], 'expected the light backdrop to be stripped');
        $this->assertSame(600, $out['width']);
        $this->assertSame(800, $out['height']);
        $this->assertLessThan(8000, $ms, 'upload processing should stay under 8s');

        $im = imagecreatefromstring($out['data']);
        $corner = imagecolorat($im, 2, 2);
        $this->assertSame(127, ($corner >> 24) & 0x7F, 'corners should be fully transparent');
        $centre = imagecolorat($im, 300, 300);
        $this->assertSame(0, ($centre >> 24) & 0x7F, 'the figure should stay opaque');

        file_put_contents('/tmp/hero-white.png', $out['data']);
    }

    /** شطرنج رمادي محروق جوه الصورة (زي اللي بيطلع من أدوات التصميم) لازم يتشال كله. */
    public function test_baked_checkerboard_is_stripped(): void
    {
        $w = 600; $h = 900; $sq = 30;
        $im = imagecreatetruecolor($w, $h);
        $a = imagecolorallocate($im, 255, 255, 255);
        $b = imagecolorallocate($im, 188, 188, 188);
        for ($y = 0; $y < $h; $y += $sq) for ($x = 0; $x < $w; $x += $sq) {
            imagefilledrectangle($im, $x, $y, $x + $sq - 1, $y + $sq - 1, ((intdiv($x, $sq) + intdiv($y, $sq)) % 2) ? $b : $a);
        }
        imagefilledellipse($im, 300, 250, 150, 210, imagecolorallocate($im, 198, 154, 118));
        imagefilledrectangle($im, 180, 360, 420, 900, imagecolorallocate($im, 20, 24, 34));
        ob_start(); imagepng($im); $bytes = ob_get_clean();

        $out = (new ImageProcessor())->heroPortrait($bytes);
        $this->assertTrue($out['cutout'], 'a baked checkerboard should be stripped');
        $this->assertNull($out['warn'], 'a clean cut-out needs no warning');

        $o = imagecreatefromstring($out['data']);
        $this->assertSame(127, (imagecolorat($o, 5, 5) >> 24) & 0x7F, 'the checkerboard corner should be transparent');
        $this->assertSame(0, (imagecolorat($o, 300, 400) >> 24) & 0x7F, 'the figure should stay opaque');
    }

    /** صورة بخلفية مليانة تفاصيل (مش فاتحة) مبتتشالش، فلازم تطلع تحذير للمسؤول بدل ما تظهر مليانة لخبطة. */
    public function test_busy_background_asks_the_admin_to_re_upload(): void
    {
        $im = imagecreatetruecolor(600, 900);
        for ($y = 0; $y < 900; $y++) {
            imagefilledrectangle($im, 0, $y, 600, $y, imagecolorallocate($im, 40, 90 + (int) ($y / 12), 160));
        }
        imagefilledellipse($im, 300, 250, 150, 210, imagecolorallocate($im, 198, 154, 118));
        ob_start(); imagepng($im); $bytes = ob_get_clean();

        $out = (new ImageProcessor())->heroPortrait($bytes);
        $this->assertFalse($out['cutout']);
        $this->assertNotNull($out['warn'], 'the admin should be told the background could not be removed');
        $this->assertStringContainsString('PNG', $out['warn']);
    }

    public function test_transparent_png_is_left_alone(): void
    {
        $im = imagecreatetruecolor(700, 1000);
        imagealphablending($im, false);
        imagesavealpha($im, true);
        imagefilledrectangle($im, 0, 0, 700, 1000, imagecolorallocatealpha($im, 0, 0, 0, 127));
        imagefilledellipse($im, 350, 300, 200, 200, imagecolorallocatealpha($im, 200, 150, 110, 0));

        ob_start(); imagepng($im); $bytes = ob_get_clean();
        $out = (new ImageProcessor())->heroPortrait($bytes);

        $this->assertFalse($out['cutout'], 'a real cutout needs no backdrop removal');
        $this->assertSame(700, $out['width']);
        $this->assertSame(933, $out['height']);
    }

    public function test_wide_image_is_centre_cropped_without_letterboxing(): void
    {
        $im = imagecreatetruecolor(1600, 600);
        imagefilledrectangle($im, 0, 0, 1600, 600, imagecolorallocate($im, 10, 47, 92));
        ob_start(); imagepng($im); $bytes = ob_get_clean();

        $out = (new ImageProcessor())->heroPortrait($bytes);

        $this->assertSame(338, $out['width']);
        $this->assertSame(450, $out['height']);
        $this->assertFalse($out['cutout'], 'a solid dark banner has no light backdrop to strip');
    }
}
