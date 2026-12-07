<?php

namespace App\Mail;

use App\Models\Center;
use Illuminate\Mail\Mailable;

/** Internal notification to the centre's own inbox: a new booking or consultation needs a look. */
class CenterActivityMail extends Mailable
{
    /**
     * @param array<string, string> $rows label => value, printed in order
     */
    public function __construct(
        public Center $center,
        public string $title,
        public array $rows = [],
        public ?string $intro = null,
        public ?string $actionUrl = null,
        public ?string $actionLabel = null,
    ) {}

    public function build()
    {
        $name = $this->center->name_ar ?: $this->center->name ?: config('mail.from.name');
        return $this->from(config('mail.from.address'), $name)
            ->subject($name . ': ' . $this->title)
            ->view('emails.center-activity')
            ->with([
                'center' => $name,
                'title' => $this->title,
                'rows' => $this->rows,
                'intro' => $this->intro,
                'actionUrl' => $this->actionUrl,
                'actionLabel' => $this->actionLabel,
            ]);
    }
}
