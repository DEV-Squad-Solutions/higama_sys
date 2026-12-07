<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\GalleryItem;
use App\Models\Testimonial;
use App\Models\Work;
use App\Support\CurrentCenter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/** Branches, past work, gallery and file uploads of the current center. */
class ContentController extends Controller
{
    // ---- uploads -----------------------------------------------------
    public function upload(Request $request)
    {
        abort_if($request->user()->role === 'customer', 403, 'غير مصرح');
        $c = app(CurrentCenter::class)->get();
        abort_if(! $c, 400, 'Pick a center with the X-Center header.');
        $request->validate([
            'file' => 'required|file|max:51200', // the real type is checked from the bytes by MediaService
        ]);
        $f = $request->file('file');
        $svc = app(\App\Media\MediaService::class);
        $dir = "centers/{$c->id}";
        try {
            if (str_starts_with((string) (new \finfo(FILEINFO_MIME_TYPE))->file($f->getRealPath()), 'video/')) $r = $svc->storeVideo($f, $dir, $c->id, $request->user()->id);
            elseif ($r = $svc->storeHeic($f, $dir, $c->id, $request->user()->id)) { /* iPhone HEIC kept as before */ }
            else $r = $svc->storeImage($f, in_array($request->input('kind'), ['image', 'hero', 'logo', 'icon'], true) ? $request->input('kind') : 'image', $dir, $c->id, $request->user()->id);
        } catch (\App\Media\MediaException $e) {
            abort(422, $e->getMessage());
        }
        return response()->json(['path' => $r['path'], 'url' => $r['url'], 'thumb_url' => $r['thumb_url'], 'mime' => $r['mime'], 'width' => $r['width'], 'height' => $r['height'], 'size' => $r['size'], 'warn' => $r['hero_warn'] ?? null], 201);
    }

    /** An uploaded path may only point inside this center's own folder. */
    private function pathRule(): array
    {
        $id = app(CurrentCenter::class)->id();
        return ['nullable', 'string', 'max:255', 'regex:#^centers/' . (int) $id . '/[A-Za-z0-9._-]+$#'];
    }

    // ---- branches ----------------------------------------------------
    public function branches() { return response()->json(Branch::orderByDesc('is_primary')->orderBy('id')->get()); }

    private function branchRules(): array
    {
        return ['name' => 'required|string|max:255', 'address' => 'nullable|string|max:255',
            'lat' => 'nullable|numeric|between:-90,90', 'lng' => 'nullable|numeric|between:-180,180',
            'maps_url' => 'nullable|url|max:500', 'is_primary' => 'sometimes|boolean'];
    }

    public function branchStore(Request $r)
    {
        $d = $r->validate($this->branchRules());
        if (! empty($d['is_primary'])) Branch::query()->update(['is_primary' => false]);
        return response()->json(Branch::create($d), 201);
    }

    public function branchUpdate(Request $r, Branch $branch)
    {
        $d = $r->validate(array_map(fn ($v) => is_string($v) ? str_replace('required|', 'sometimes|', $v) : $v, $this->branchRules()));
        if (! empty($d['is_primary'])) Branch::where('id', '!=', $branch->id)->update(['is_primary' => false]);
        $branch->update($d);
        return response()->json($branch);
    }

    public function branchDestroy(Branch $branch) { $branch->delete(); return response()->json(['message' => 'ok']); }

    // ---- works -------------------------------------------------------
    public function works(Request $r)
    {
        return response()->json(Work::where('is_published', true)->orderByDesc('work_date')->orderByDesc('id')->paginate(min((int) $r->query('per_page', 6), 24)));
    }

    public function worksAll() { return response()->json(Work::orderByDesc('work_date')->orderByDesc('id')->get()); }

    private function workRules(bool $new): array
    {
        $req = $new ? 'required' : 'sometimes';
        return ['title' => "$req|string|max:255", 'client' => 'nullable|string|max:255', 'work_date' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'category' => 'sometimes|in:team,event,corp,case,course', 'description' => 'nullable|string|max:3000', 'result' => 'nullable|string|max:255',
            'image_path' => $this->pathRule(), 'video_path' => $this->pathRule(), 'is_published' => 'sometimes|boolean'];
    }

    public function workStore(Request $r)
    {
        $d = $r->validate($this->workRules(true));
        $d['work_date'] = $d['work_date'] ?? now()->format('Y-m'); // undated works count as this month so they show up with the recent ones
        return response()->json(Work::create($d), 201);
    }
    public function workUpdate(Request $r, Work $work) { $work->update($r->validate($this->workRules(false))); return response()->json($work); }
    public function workDestroy(Work $work) { $work->delete(); return response()->json(['message' => 'ok']); }

    // ---- testimonials (آراء العملاء) ---------------------------------
    public function testimonials() { return response()->json(Testimonial::where('is_published', true)->orderByDesc('id')->limit(30)->get()); }
    public function testimonialsAll() { return response()->json(Testimonial::orderByDesc('id')->get()); }

    private function testimonialRules(bool $new): array
    {
        $req = $new ? 'required' : 'sometimes';
        return ['name' => "$req|string|max:120", 'role' => 'nullable|string|max:120', 'text' => "$req|string|min:3|max:1000",
            'rating' => "$req|integer|min:1|max:5", 'is_published' => 'sometimes|boolean'];
    }

    /** A logged-in client's own feedback: one per client, shown right away. An admin who hid it keeps it hidden. */
    public function testimonialMineShow(Request $r)
    {
        return response()->json(Testimonial::where('user_id', $r->user()->id)->first(['id', 'text', 'rating', 'is_published']));
    }

    public function testimonialMineSave(Request $r)
    {
        $u = $r->user();
        abort_unless($u->role === 'customer', 403, 'للعملاء فقط');
        $d = $r->validate(['text' => 'required|string|min:3|max:600', 'rating' => 'required|integer|min:1|max:5']);
        $t = Testimonial::where('user_id', $u->id)->first();
        if ($t) $t->update(['text' => trim($d['text']), 'rating' => $d['rating'], 'name' => $u->name]);
        else $t = Testimonial::create(['user_id' => $u->id, 'name' => $u->name, 'text' => trim($d['text']), 'rating' => $d['rating'], 'is_published' => true]);
        return response()->json($t->only(['id', 'text', 'rating', 'is_published']), 201);
    }

    public function testimonialStore(Request $r) { return response()->json(Testimonial::create($r->validate($this->testimonialRules(true))), 201); }
    public function testimonialUpdate(Request $r, Testimonial $testimonial) { $testimonial->update($r->validate($this->testimonialRules(false))); return response()->json($testimonial); }
    public function testimonialDestroy(Testimonial $testimonial) { $testimonial->delete(); return response()->json(['message' => 'ok']); }

    // ---- gallery -----------------------------------------------------
    public function gallery() { return response()->json(GalleryItem::where('is_published', true)->orderByDesc('id')->get()); }
    public function galleryAll() { return response()->json(GalleryItem::orderByDesc('id')->get()); }

    private function galleryRules(bool $new): array
    {
        return ['type' => ($new ? 'required' : 'sometimes') . '|in:one,ba,video',
            'image_path' => $this->pathRule(), 'before_path' => $this->pathRule(), 'after_path' => $this->pathRule(),
            'video_path' => $this->pathRule(), 'poster_path' => $this->pathRule(), 'duration' => 'nullable|integer|min:1|max:600',
            'caption' => 'nullable|string|max:255', 'category' => 'nullable|string|max:40', 'description' => 'nullable|string|max:2000',
            'consent' => 'sometimes|boolean', 'is_published' => 'sometimes|boolean'];
    }

    public function galleryStore(Request $r)
    {
        $d = $r->validate($this->galleryRules(true));
        return response()->json(GalleryItem::create($d), 201);
    }

    public function galleryUpdate(Request $r, GalleryItem $item)
    {
        $d = $r->validate($this->galleryRules(false));
        $item->update($d);
        return response()->json($item);
    }

    public function galleryDestroy(GalleryItem $item) { $item->delete(); return response()->json(['message' => 'ok']); }
}
