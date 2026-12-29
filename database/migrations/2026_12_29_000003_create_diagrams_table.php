<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('diagrams', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->index()->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('diagram_type');
            $table->unsignedInteger('schema_version');
            // Cijeli dokument je jedan agregat (ADR-0004). GIN indeks namjerno
            // izostavljen dok ne postoji pretraga po sadržaju.
            $table->jsonb('document_json');
            // Optimistic locking (Etapa 9).
            $table->unsignedInteger('version')->default(1);
            $table->timestamps();
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('diagrams');
    }
};
