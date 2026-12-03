<?php

return [
    // stub = local test checkout (no real money, no network). http = real Kashier calls.
    'driver' => env('APP_ENV') === 'production' ? 'http' : env('KASHIER_DRIVER', 'http'),
    // Minutes an online-payment booking holds its slot before it is released.
    'hold_minutes' => (int) env('PAYMENT_HOLD_MINUTES', 30),
    'currency' => 'EGP',
];
