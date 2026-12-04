<?php

/**
 * One place for every upload rule. A "kind" is what the picture is for.
 * max_kb = largest file accepted. max_px = longest side after resize. thumb = thumbnail longest side (0 = none).
 * Storage is a normal Laravel disk, so moving to another disk later is a config change, not a code change.
 */
return [
    'public_disk' => env('MEDIA_PUBLIC_DISK', 'public'),
    'private_disk' => env('MEDIA_PRIVATE_DISK', 'local'),
    // WebP is used when this PHP can encode it; otherwise images keep their own format (resized, metadata removed).
    'webp' => env('MEDIA_WEBP', true),
    'webp_quality' => 82,
    'jpeg_quality' => 85,
    'kinds' => [
        'image'  => ['max_kb' => 12288, 'max_px' => 2048, 'thumb' => 480, 'private' => false],
        'hero'   => ['max_kb' => 12288, 'max_px' => 1600, 'thumb' => 480, 'private' => false],
        'logo'   => ['max_kb' => 4096,  'max_px' => 1024, 'thumb' => 256, 'private' => false],
        'avatar' => ['max_kb' => 6144,  'max_px' => 768,  'thumb' => 160, 'private' => false],
        'icon'   => ['max_kb' => 4096,  'max_px' => 512,  'thumb' => 0,   'private' => false],
        'proof'  => ['max_kb' => 6144,  'max_px' => 1800, 'thumb' => 0,   'private' => true],
    ],
    // Video is passed through untouched (no transcoding here), only type and size are checked.
    'video' => ['mimes' => ['video/mp4', 'video/webm', 'video/quicktime'], 'max_kb' => 51200],
];
