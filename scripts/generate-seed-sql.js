'use strict';
/**
 * generate-seed-sql.js
 * Reads supabase/seed/exercises.json and writes supabase/migrations/004_seed_exercises.sql
 * Contains full INSERT statements for all exercises + HNSW index at the end.
 *
 * Usage: node scripts/generate-seed-sql.js
 * Regenerate after editing exercises.json.
 */

const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// SQL escaping helpers
// ---------------------------------------------------------------------------
function escapeStr(v) {
  if (v === null || v === undefined) return 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function escapeSQL(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return "'{}'";
    return `ARRAY[${v.map(e => escapeStr(String(e))).join(',')}]`;
  }
  if (typeof v === 'object') {
    return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  }
  return escapeStr(v);
}

// ---------------------------------------------------------------------------
// Load exercises.json
// ---------------------------------------------------------------------------
const seedPath = path.join(__dirname, '..', 'supabase', 'seed', 'exercises.json');
const data = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
const exercises = data.exercises;

console.log(`Loaded ${exercises.length} exercises from ${seedPath}`);

// ---------------------------------------------------------------------------
// Generate INSERT rows
// Fields order must match column list in SQL header
// ---------------------------------------------------------------------------
const columns = [
  'name', 'name_slug', 'aliases', 'category', 'movement_pattern',
  'muscle_group_primary', 'muscle_groups_secondary',
  'equipment_required', 'equipment_optional',
  'difficulty', 'form_cues', 'common_mistakes',
  'breathing_pattern', 'video_url', 'description', 'metadata'
];

// Batch into chunks to avoid single huge VALUES clause (optional — all in one is fine for Supabase migrations)
const BATCH_SIZE = 500;
const batches = [];
for (let i = 0; i < exercises.length; i += BATCH_SIZE) {
  batches.push(exercises.slice(i, i + BATCH_SIZE));
}

function buildInsert(batch) {
  const rows = batch.map(e => {
    const vals = [
      escapeSQL(e.name),
      escapeSQL(e.name_slug),
      escapeSQL(e.aliases),
      escapeSQL(e.category),
      escapeSQL(e.movement_pattern),
      escapeSQL(e.muscle_group_primary),
      escapeSQL(e.muscle_groups_secondary),
      escapeSQL(e.equipment_required),
      escapeSQL(e.equipment_optional),
      escapeSQL(e.difficulty),
      escapeSQL(e.form_cues),
      escapeSQL(e.common_mistakes),
      escapeSQL(e.breathing_pattern),
      escapeSQL(e.video_url),
      escapeSQL(e.description),
      escapeSQL(e.metadata),
    ];
    return `  (${vals.join(', ')})`;
  });

  return (
    `INSERT INTO public.exercises\n` +
    `  (${columns.join(', ')})\nVALUES\n` +
    rows.join(',\n') +
    `\nON CONFLICT (name_slug) DO NOTHING;`
  );
}

// ---------------------------------------------------------------------------
// Build full SQL file
// ---------------------------------------------------------------------------
const header = `-- =============================================================================
-- Migration 004: Seed Exercises + HNSW Index
-- Auto-generated from supabase/seed/exercises.json
-- DO NOT EDIT MANUALLY — regenerate with: node scripts/generate-seed-sql.js
-- =============================================================================
-- Inserts ${exercises.length} exercises.
-- IMPORTANT: HNSW index is created AFTER all INSERTs (end of this file).
--            Creating index before data degrades index quality.
-- embedding column is NULL for all rows — n8n plan 06 will populate them.
-- =============================================================================

SET statement_timeout = '0';
SET lock_timeout = '0';

`;

const insertBlocks = batches.map((batch, i) => {
  return `-- Batch ${i + 1} of ${batches.length} (rows ${i * BATCH_SIZE + 1}–${Math.min((i + 1) * BATCH_SIZE, exercises.length)})\n` +
    buildInsert(batch);
}).join('\n\n');

const footer = `

-- =============================================================================
-- HNSW Index
-- MUST be created AFTER all INSERT statements — index quality depends on
-- having the full dataset present. m=16, ef_construction=64 for 1536-dim vectors.
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_exercises_embedding_hnsw ON public.exercises
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);
`;

const fullSQL = header + insertBlocks + footer;

// ---------------------------------------------------------------------------
// Write output
// ---------------------------------------------------------------------------
const outPath = path.join(__dirname, '..', 'supabase', 'migrations', '004_seed_exercises.sql');
fs.writeFileSync(outPath, fullSQL, 'utf8');

const lines = fullSQL.split('\n').length;
const sizeMB = (Buffer.byteLength(fullSQL, 'utf8') / 1024 / 1024).toFixed(2);
console.log(`Written ${lines} lines (${sizeMB} MB) to ${outPath}`);
console.log(`Batches: ${batches.length} x ${BATCH_SIZE}`);

// Quick sanity check
const insertCount = (fullSQL.match(/ON CONFLICT \(name_slug\) DO NOTHING/g) || []).length;
console.log(`INSERT blocks: ${insertCount} (expected ${batches.length})`);
const hasHnsw = fullSQL.includes('USING hnsw');
console.log(`HNSW index present: ${hasHnsw}`);
const hnswAfterInserts = fullSQL.lastIndexOf('ON CONFLICT (name_slug) DO NOTHING') < fullSQL.lastIndexOf('USING hnsw');
console.log(`HNSW after all INSERTs: ${hnswAfterInserts}`);
