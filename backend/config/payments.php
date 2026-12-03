<?php

return [
    // stub = local test checkout (no real money, no network). http = real Kashier calls.
    'driver' => env('KASHIER_DRIVER', 'http'),
    // In production the fake checkout stays off unless this flag is set on purpose (staging only). Never set it on the real site.
    'stub_in_production' => (bool) env('PAYMENT_STUB_IN_PRODUCTION', false),
    // Minutes an online-payment booking holds its slot before it is released.
    'hold_minutes' => (int) env('PAYMENT_HOLD_MINUTES', 30),
    'currency' => 'EGP',
];
