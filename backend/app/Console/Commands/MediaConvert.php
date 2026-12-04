<?php

namespace App\Console\Commands;

use App\Media\ImageProcessor;
use App\Media\MediaException;
use App\Models\Media;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/**
 * Converts old uploaded pictures to resized WebP. Dry run by default: it only prints what it would do.
 * With --apply it writes a NEW file next to each original and points the database column at it. Originals are never deleted.
 */
class MediaConvert extends Command
{
    protected $signature = 'media:convert {--apply : write the converted files and update the columns (default is a dry run)} {--limit=500}';
    protected $description = 'Convert old images to resized WebP (dry run unless --apply). Originals are kept.';

    /** table => columns holding a path on the public disk */
    private const COLUMNS = [
        'users' => ['avatar_path'], 'specialists' => ['photo_path'], 'therapy_sessions' => ['image_path', 'icon'],
        'works' => ['image_path'], 'gallery_items' => ['image_path', 'before_path', 'after_path', 'poster_path'], 'centers' => ['logo_path'],
    ];

    public function handle(ImageProcessor $img): int
    {
        if (! ImageProcessor::canWebp()) { $this->warn('This PHP cannot write WebP. Nothing to do (resize-only fallback is used for new uploads).'); return self::SUCCESS; }
        $apply = (bool) $this->option('apply'); $limit = (int) $this->option('limit');
        $disk = Storage::disk(config('media.public_disk'));
        $done = 0; $saved = 0; $skipped = 0;
        foreach (self::COLUMNS as $table => $cols) {
            if (! Schema::hasTable($table)) continue;
            foreach ($cols as $col) {
                if (! Schema::hasColumn($table, $col)) continue;
                foreach (DB::table($table)->whereNotNull($col)->where($col, '!=', '')->whereRaw("$col NOT LIKE '%.webp'")->limit($limit)->get(['id', $col]) as $row) {
                    $path = $row->$col;
                    if ($done >= $limit) break 3;
                    if (! is_string($path) || ! $disk->exists($path)) { $skipped++; continue; }
                    try { $out = $img->process($disk->get($path), (int) config('media.kinds.image.max_px')); } catch (MediaException $e) { $this->line("skip $table.$col#$row->id $path: {$e->getMessage()}"); $skipped++; continue; }
                    $old = $disk->size($path); $new = strlen($out['data']);
                    $this->line(sprintf('%s %s.%s#%d %s  %s -> %s', $apply ? 'convert' : 'would convert', $table, $col, $row->id, $path, number_format($old / 1024) . 'KB', number_format($new / 1024) . 'KB'));
                    $done++; $saved += max(0, $old - $new);
                    if (! $apply) continue;
                    $np = preg_replace('/\.[A-Za-z0-9]+$/', '', $path) . '-c.webp';
                    $disk->put($np, $out['data']);
                    DB::table($table)->where('id', $row->id)->update([$col => $np]);
                    Media::create(['kind' => 'image', 'disk' => config('media.public_disk'), 'path' => $np, 'mime' => $out['mime'], 'size' => $new, 'width' => $out['width'], 'height' => $out['height']]);
                }
            }
        }
        $this->info(($apply ? 'Converted ' : 'Would convert ') . "$done files, about " . number_format($saved / 1024) . "KB saved, $skipped skipped. Originals kept." . ($apply ? '' : ' Dry run: nothing written. Use --apply.'));
        return self::SUCCESS;
    }
}
