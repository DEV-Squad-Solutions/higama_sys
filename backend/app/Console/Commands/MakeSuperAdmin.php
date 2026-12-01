<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/** php artisan platform:super-admin you@example.com "Name"  -> prints a one-time password. */
class MakeSuperAdmin extends Command
{
    protected $signature = 'platform:super-admin {email} {name=Super Admin} {--password=}';
    protected $description = 'Create (or reset) the platform super admin, who manages every center';

    public function handle(): int
    {
        $email = $this->argument('email');
        $pw = $this->option('password') ?: Str::password(14, symbols: false) . 'a1A';
        $u = User::withoutGlobalScopes()->where('email', $email)->where('role', 'super_admin')->first() ?? new User(['email' => $email]);
        $u->fill(['name' => $this->argument('name'), 'password' => $pw]);
        $u->forceFill(['role' => 'super_admin', 'center_id' => null])->save();
        $this->info("Super admin ready: $email");
        if (! $this->option('password')) $this->line("One-time password: $pw  (change it after the first sign-in)");
        return 0;
    }
}
