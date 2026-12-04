<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;


use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\ForgotPasswordController;
use App\Http\Controllers\Api\Auth\ResetPasswordController;
use App\Http\Controllers\Api\Auth\GoogleController;
use App\Http\Controllers\Api\Auth\LogoutController;
use App\Http\Controllers\Api\TherapySessionController;
use App\Http\Controllers\Api\SlotController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\ConsultationController;
use App\Http\Controllers\Api\WorkScheduleController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SetupController;
use App\Http\Controllers\Api\CenterController;
use App\Http\Controllers\Api\ContentController;
use App\Http\Controllers\Api\StaffController;


Route::get('/user', function (Request $request) {
    return $request->user()->toSelf();
})->middleware('auth:sanctum');

// Public
Route::get('/setup/status', [SetupController::class, 'status'])->middleware('slide:30,60');
Route::post('/setup', [SetupController::class, 'store'])->middleware('slide:5,60');
Route::get('/centers', [CenterController::class, 'index']);
Route::get('/center', [CenterController::class, 'current']);
Route::get('/centers/{slug}', [CenterController::class, 'show']);
Route::get('/sitemap.xml', [\App\Http\Controllers\Api\SeoController::class, 'sitemap']);
Route::get('/robots.txt', [\App\Http\Controllers\Api\SeoController::class, 'robots']);
Route::get('/seo/{slug}/{path?}', [\App\Http\Controllers\Api\SeoController::class, 'page'])->where('path', '[a-z]*')->middleware('slide:60,60');
Route::get('/branches', [ContentController::class, 'branches']);
Route::get('/works', [ContentController::class, 'works']);
Route::get('/testimonials', [ContentController::class, 'testimonials']);
Route::get('/gallery', [ContentController::class, 'gallery']);
Route::get('/specialists', [\App\Http\Controllers\Api\SpecialistController::class, 'index']);
Route::get('/payments/options', [\App\Http\Controllers\Api\PaymentController::class, 'options']);
Route::post('/payments/kashier/webhook', [\App\Http\Controllers\Api\PaymentController::class, 'webhook'])->middleware('slide:120,60');
Route::post('/payments/stub/{booking}/{result}', [\App\Http\Controllers\Api\PaymentController::class, 'stub'])->withoutScopedBindings()->middleware('slide:20,60');
Route::get('/payments/stub/{booking}', [\App\Http\Controllers\Api\PaymentController::class, 'stubInfo']);
Route::post('/bookings/confirm-email', [BookingController::class, 'confirmEmail'])->middleware('slide:30,60');
Route::post('/bookings/guest', [BookingController::class, 'store'])->middleware('slide:10,60');
Route::get('/guest/bookings', [BookingController::class, 'guestBookings'])->middleware('slide:60,60');
Route::delete('/guest/bookings/{booking}', [BookingController::class, 'guestCancel'])->middleware('slide:20,60');
Route::get('/guest/bookings/{booking}', [BookingController::class, 'guestShow'])->whereNumber('booking')->middleware('slide:60,60');
Route::put('/guest/bookings/{booking}', [BookingController::class, 'guestUpdate'])->whereNumber('booking')->middleware('slide:20,60');
Route::post('/guest/bookings/{booking}/feedback', [BookingController::class, 'guestFeedback'])->middleware('slide:20,60');
Route::post('/guest/bookings/{booking}/proof', [BookingController::class, 'guestProof'])->whereNumber('booking')->middleware('slide:10,60');
Route::post('/guest/bookings/{booking}/confirm', [BookingController::class, 'guestConfirm'])->middleware('slide:10,60');
Route::post('/guest/bookings/{booking}/resend-confirmation', [BookingController::class, 'guestResend'])->middleware('slide:3,60');
Route::get('/sessions',      [TherapySessionController::class, 'index']);
Route::get('/slots',         [SlotController::class, 'index']);
Route::post('/slots/batch',  [SlotController::class, 'batch'])->middleware('slide:30,60');
Route::prefix('auth')->group(function () {

    Route::post('/register', RegisterController::class)->middleware('slide:10,60');

    Route::post('/login', LoginController::class)->middleware('slide:5,60');
    Route::post('/email/otp/send', [\App\Http\Controllers\Api\Auth\EmailOtpController::class, 'send'])->middleware('slide:8,60');
    Route::post('/email/otp/confirm', [\App\Http\Controllers\Api\Auth\EmailOtpController::class, 'confirm'])->middleware('slide:15,60');
    Route::post('/email/verify', [\App\Http\Controllers\Api\Auth\EmailVerificationController::class, 'verify'])->middleware('slide:20,60');

    Route::post('/forgot-password', ForgotPasswordController::class)->middleware('slide:5,60');

    Route::post('/reset-password', ResetPasswordController::class)->middleware('slide:5,60');

    Route::get('/google/redirect', [GoogleController::class,'redirect']);

    Route::get('/google/callback', [GoogleController::class,'callback']);
});

// Protected
Route::middleware(['auth:sanctum', \App\Http\Middleware\AuditTrail::class])->group(function () {
    Route::post('/logout', LogoutController::class);
    Route::get('/me',      [UserController::class, 'me']);
    Route::put('/me',      [UserController::class, 'update']);
    Route::post('/me/password', [UserController::class, 'changePassword'])->middleware('slide:6,60');
    Route::post('/auth/email/resend', [\App\Http\Controllers\Api\Auth\EmailVerificationController::class, 'resend'])->middleware('slide:3,60');
    Route::post('/me/avatar', [UserController::class, 'avatar'])->middleware('slide:20,60');
    Route::delete('/me/avatar', [UserController::class, 'removeAvatar']);
    Route::get('/my/testimonial', [ContentController::class, 'testimonialMineShow']);
    Route::post('/my/testimonial', [ContentController::class, 'testimonialMineSave'])->middleware('slide:5,60');
    Route::get('/me/next-session', [TherapySessionController::class, 'nextSession']);
    Route::get('/specialist/me', [\App\Http\Controllers\Api\SpecialistSelfController::class, 'show']);   // 404 unless the account is linked to a specialist
    Route::post('/specialist/me/photo', [\App\Http\Controllers\Api\SpecialistSelfController::class, 'photo'])->middleware('slide:20,60');
    Route::put('/specialist/me', [\App\Http\Controllers\Api\SpecialistSelfController::class, 'update']);
    Route::get('/push/key', [\App\Http\Controllers\Api\PushController::class, 'key']);
    Route::post('/push/subscribe', [\App\Http\Controllers\Api\PushController::class, 'subscribe'])->middleware('slide:10,60');
    Route::post('/push/unsubscribe', [\App\Http\Controllers\Api\PushController::class, 'unsubscribe']);
    Route::post('/push/test', [\App\Http\Controllers\Api\PushController::class, 'test'])->middleware('slide:5,60');
    Route::get('/my-bookings',          [BookingController::class, 'myBookings']);
    Route::get('/my-bookings/{booking}', [BookingController::class, 'mineShow'])->whereNumber('booking');
    Route::put('/my-bookings/{booking}', [BookingController::class, 'mineUpdate'])->whereNumber('booking');
    Route::post('/my-bookings/{booking}/proof', [BookingController::class, 'mineProof'])->whereNumber('booking')->middleware('slide:10,60');
    Route::post('/my-bookings/{booking}/confirm', [BookingController::class, 'mineConfirm'])->whereNumber('booking')->middleware('slide:10,60');
    Route::post('/my-bookings/{booking}/resend-confirmation', [BookingController::class, 'mineResend'])->whereNumber('booking')->middleware('slide:3,60');
    Route::apiResource('/bookings',      BookingController::class);
    Route::post('/consultations', [ConsultationController::class, 'store']);
    Route::get('/consultations', [ConsultationController::class, 'index']);
    Route::put('/consultations/{id}', [ConsultationController::class, 'reply']);
    Route::delete('/consultations/{id}', [ConsultationController::class, 'destroy']);
    Route::get('/consultations/my', [ConsultationController::class, 'myConsultations']);
     // ============================================================
    // Admin-only routes
    // ============================================================
    Route::post('/admin/upload', [ContentController::class, 'upload'])->middleware('slide:60,60');
    Route::post('/bookings/{booking}/feedback', [BookingController::class, 'feedback']);
    Route::middleware('perm:services')->group(function () {
        Route::get('/all-sessions', [TherapySessionController::class, 'all']);
        Route::post('/sessions', [TherapySessionController::class, 'store']);
        Route::put('/sessions/{therapySession}', [TherapySessionController::class, 'update']);
        Route::delete('/sessions/{therapySession}', [TherapySessionController::class, 'destroy']);
    });
    Route::middleware('perm:settings')->group(function () {
        Route::post('/admin/branches', [ContentController::class, 'branchStore']);
        Route::put('/admin/branches/{branch}', [ContentController::class, 'branchUpdate']);
        Route::delete('/admin/branches/{branch}', [ContentController::class, 'branchDestroy']);
    });
    Route::middleware('perm:works')->group(function () {
        Route::get('/admin/works', [ContentController::class, 'worksAll']);
        Route::post('/admin/works', [ContentController::class, 'workStore']);
        Route::put('/admin/works/{work}', [ContentController::class, 'workUpdate']);
        Route::delete('/admin/works/{work}', [ContentController::class, 'workDestroy']);
        Route::get('/admin/testimonials', [ContentController::class, 'testimonialsAll']);
        Route::post('/admin/testimonials', [ContentController::class, 'testimonialStore']);
        Route::put('/admin/testimonials/{testimonial}', [ContentController::class, 'testimonialUpdate']);
        Route::delete('/admin/testimonials/{testimonial}', [ContentController::class, 'testimonialDestroy']);
    });
    Route::middleware('perm:gallery')->group(function () {
        Route::get('/admin/gallery', [ContentController::class, 'galleryAll']);
        Route::post('/admin/gallery', [ContentController::class, 'galleryStore']);
        Route::put('/admin/gallery/{item}', [ContentController::class, 'galleryUpdate']);
        Route::delete('/admin/gallery/{item}', [ContentController::class, 'galleryDestroy']);
    });
    Route::middleware('can:admin')->group(function () {
        Route::get('/admin/staff', [StaffController::class, 'index']);
        Route::post('/admin/staff', [StaffController::class, 'store']);
        Route::put('/admin/staff/{id}', [StaffController::class, 'update']);
    });

    Route::get('/admin/bookings/{booking}', [BookingController::class, 'show'])->middleware('can:bookings');
    Route::get('/admin/bookings/{booking}/proof', [BookingController::class, 'proof'])->whereNumber('booking')->middleware('can:bookings');

    Route::middleware('can:super')->prefix('platform')->group(function () {
        Route::get('/themes', [CenterController::class, 'themes']);
        Route::get('/centers', [CenterController::class, 'platformIndex']);
        Route::post('/centers', [CenterController::class, 'platformStore']);
        Route::put('/centers/{id}', [CenterController::class, 'platformUpdate']);
        Route::delete('/centers/{id}', [CenterController::class, 'platformDestroy']);
        Route::post('/centers/{id}/admins', [CenterController::class, 'platformAddAdmin']);
        Route::get('/audit', [CenterController::class, 'audit']);
        Route::get('/users', [CenterController::class, 'platformUsers']);
        Route::get('/mail', [\App\Http\Controllers\Api\PlatformMailController::class, 'show']);
        Route::put('/mail', [\App\Http\Controllers\Api\PlatformMailController::class, 'update']);
        Route::delete('/mail', [\App\Http\Controllers\Api\PlatformMailController::class, 'destroy']);
        Route::post('/mail/test', [\App\Http\Controllers\Api\PlatformMailController::class, 'test'])->middleware('slide:5,60');
    });

    Route::middleware('can:admin')->group(function () {
        Route::post('/admin/bookings/{booking}/refund-done', [\App\Http\Controllers\Api\PaymentController::class, 'refundDone']);
        Route::get('/admin/specialists', [\App\Http\Controllers\Api\SpecialistController::class, 'adminIndex']);
        Route::post('/admin/specialists', [\App\Http\Controllers\Api\SpecialistController::class, 'store']);
        Route::put('/admin/specialists/{specialist}', [\App\Http\Controllers\Api\SpecialistController::class, 'update']);
        Route::delete('/admin/specialists/{specialist}', [\App\Http\Controllers\Api\SpecialistController::class, 'destroy']);
        Route::post('/admin/specialists/{specialist}/account', [\App\Http\Controllers\Api\SpecialistController::class, 'account']);
        Route::get('/admin/payments', [\App\Http\Controllers\Api\PaymentController::class, 'show']);
        Route::post('/admin/payments/verify-keys', [\App\Http\Controllers\Api\PaymentController::class, 'verifyKeys'])->middleware('slide:6,60');
        Route::put('/admin/payments', [\App\Http\Controllers\Api\PaymentController::class, 'update']);
        Route::get('/admin/audit', [CenterController::class, 'audit']);
        Route::get('/admin/center', [CenterController::class, 'mine']);
        Route::put('/admin/center', [CenterController::class, 'updateMine']);
        Route::get ('/admin/work-schedule',       [ScheduleController::class, 'getWorkSchedule']);
        Route::put ('/admin/work-schedule',       [ScheduleController::class, 'updateWorkSchedule']);
        Route::get ('admin/slots/stats',         [ScheduleController::class, 'slotsStats']);
        Route::get ('/admin/blocked-slots',       [ScheduleController::class, 'getBlockedSlots']);
        Route::post('/admin/blocked-slots',       [ScheduleController::class, 'blockSlot']);
        Route::delete('/admin/blocked-slots/{blockedSlot}', [ScheduleController::class, 'unblockSlot']);
        Route::get('/stats',        [UserController::class, 'stats']);
        Route::get('/users',        [UserController::class, 'index']);
        Route::get('/users/{user}', [UserController::class, 'show']);
        Route::delete('/users/{user}', [UserController::class, 'deleteUser']);

        // Reports & Analytics (admin only)
        Route::prefix('admin/reports')->group(function () {
            Route::get('/overview',         [ReportController::class, 'overview']);
            Route::get('/bookings',         [ReportController::class, 'bookings']);
            Route::get('/bookings/export',  [ReportController::class, 'bookingsExport']);
        });

        Route::patch('/work-schedules/{id}/toggle', [WorkScheduleController::class, 'toggle']);


    });
});
