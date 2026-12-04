<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * SEPARATE cleanup, parked outside migrations/ so deploy.sh does not run it. To apply: move it into database/migrations and migrate.
 * Wipes the stored Kashier credentials. The table and the historical payment columns stay (dormant).
 */
return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('center_payment_settings')) {
            DB::table('center_payment_settings')->update(['api_key' => null, 'secret_key' => null]);
        }
    }

    public function down(): void
    {
        // Wiped keys cannot be restored.
    }
};
