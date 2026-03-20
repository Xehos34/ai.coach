#!/usr/bin/env node
// generate-kb-sql.js
// Generates supabase/migrations/005_seed_knowledge_base.sql from supabase/seed/knowledge_base.json
// Run: node scripts/generate-kb-sql.js

'use strict';

const fs = require('fs');
const path = require('path');

const jsonPath = path.resolve(__dirname, '../supabase/seed/knowledge_base.json');
const sqlPath = path.resolve(__dirname, '../supabase/migrations/005_seed_knowledge_base.sql');

const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

/**
 * Escapes a value for safe inclusion in a SQL VALUES clause.
 * - null/undefined → NULL
 * - objects (JSONB) → 'JSON string'::jsonb
 * - strings → 'escaped string'
 */
const escapeSQL = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'object' && !Array.isArray(v)) {
    return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return "'{}'";
    return `ARRAY[${v.map(e => `'${String(e).replace(/'/g, "''")}'`).join(', ')}]`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
};

const entries = data.knowledge_base;

const lines = entries.map((e, i) => {
  const cols = [
    e.title,
    e.content,
    e.category,
    e.subcategory || null,
    e.source || null,
    e.metadata || {}
  ];
  return `  (${cols.map(escapeSQL).join(', ')})`;
});

const sql = [
  '-- Auto-generated from supabase/seed/knowledge_base.json',
  '-- DO NOT EDIT MANUALLY — regenerate with: node scripts/generate-kb-sql.js',
  `-- Generated: ${new Date().toISOString()}`,
  `-- Entries: ${entries.length}`,
  '',
  'INSERT INTO public.knowledge_base (title, content, category, subcategory, source, metadata)',
  'VALUES',
  lines.join(',\n'),
  'ON CONFLICT DO NOTHING;',
  '',
  '-- HNSW vector index: MUST be created AFTER all INSERT statements',
  '-- Index on embedding column for cosine similarity search (embedding NULL until n8n)',
  'CREATE INDEX IF NOT EXISTS idx_kb_embedding_hnsw ON public.knowledge_base',
  '    USING hnsw (embedding vector_cosine_ops)',
  '    WITH (m = 16, ef_construction = 64);',
  ''
].join('\n');

fs.writeFileSync(sqlPath, sql, 'utf8');
console.log(`Generated SQL for ${entries.length} knowledge base entries → ${sqlPath}`);
