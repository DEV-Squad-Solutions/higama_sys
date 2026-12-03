<?php

return [
    // Minutes a new booking holds its slot while the client has not pressed the link in the confirmation email.
    'email_hold_minutes' => (int) env('BOOKING_EMAIL_HOLD_MINUTES', 60),
];
