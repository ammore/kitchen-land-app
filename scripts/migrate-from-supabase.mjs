#!/usr/bin/env node
/**
 * One-time migration from Supabase (Postgres + Auth + Storage) to plain Postgres (Neon / Mac mini) + AWS S3.
 *
 * Usage:
 *   SOURCE_SUPABASE_DB_URL="postgresql://..." \
 *   SOURCE_SUPABASE_URL="https://<ref>.supabase.co" \
 *   SOURCE_SUPABASE_SERVICE_ROLE_KEY="..." \
 *   TARGET_DATABASE_URL="postgresql://..." \
 *   S3_REGION="us-east-2" \
 *   S3_BUCKET_NAME="ammore-kitchen-land-files-473320741315" \
 *   S3_ACCESS_KEY_ID="..." \
 *   S3_SECRET_ACCESS_KEY="..." \
 *   node scripts/migrate-from-supabase.mjs
 *
 * Safe to re-run (uses ON CONFLICT DO NOTHING).
 */

import fs from 'fs';
import path from 'path';
import pg from 'pg';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) process.env[key] = val;
  }
}

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
loadEnvFile(path.join(repoRoot, '.env.migration'));
loadEnvFile(path.join(repoRoot, 'apps/web/.env.local'));

const { Client } = pg;

const sourceDbUrl = process.env.SOURCE_SUPABASE_DB_URL;
const targetDbUrl = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL;
const supabaseUrl = process.env.SOURCE_SUPABASE_URL;
const supabaseServiceKey = process.env.SOURCE_SUPABASE_SERVICE_ROLE_KEY;
const s3Bucket = process.env.S3_BUCKET_NAME;
const s3Region = process.env.S3_REGION || 'us-east-2';

if (!sourceDbUrl || !targetDbUrl) {
  console.error('Missing SOURCE_SUPABASE_DB_URL or TARGET_DATABASE_URL.');
  process.exit(1);
}

const source = new Client({ connectionString: sourceDbUrl, ssl: { rejectUnauthorized: false } });
const target = new Client({ connectionString: targetDbUrl, ssl: { rejectUnauthorized: false } });

await source.connect();
await target.connect();

try {
  // 1. Migrate auth.users -> Better Auth "user" + "account" (preserving bcrypt password hash!)
  const { rows: users } = await source.query(`
    select
      id::text as id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_user_meta_data->>'full_name' as full_name,
      created_at,
      updated_at
    from auth.users
    where email is not null
  `);

  console.log(`Migrating ${users.length} user(s)...`);
  for (const u of users) {
    const displayName = u.full_name || u.email.split('@')[0];
    await target.query(
      `insert into public."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
       values ($1, $2, $3, $4, coalesce($5, now()), coalesce($6, now()))
       on conflict (id) do nothing`,
      [u.id, displayName, u.email, Boolean(u.email_confirmed_at), u.created_at, u.updated_at]
    );

    if (u.encrypted_password) {
      await target.query(
        `insert into public."account" (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
         values ($1, $2, 'credential', $3, $4, coalesce($5, now()), coalesce($6, now()))
         on conflict (id) do nothing`,
        [
          crypto.createHash('sha256').update(`credential:${u.id}`).digest('hex').slice(0, 32),
          u.id,
          u.id,
          u.encrypted_password,
          u.created_at,
          u.updated_at,
        ]
      );
    }
  }

  // 2. Migrate profiles
  const { rows: profiles } = await source.query(`select user_id::text, display_name, preferences, created_at from public.profiles`);
  console.log(`Migrating ${profiles.length} profile(s)...`);
  for (const p of profiles) {
    await target.query(
      `insert into public.profiles (user_id, display_name, preferences, created_at)
       values ($1, $2, $3::jsonb, $4)
       on conflict (user_id) do nothing`,
      [p.user_id, p.display_name, JSON.stringify(p.preferences ?? {}), p.created_at]
    );
  }

  // 3. Migrate inventory_items
  const { rows: items } = await source.query(`
    select item_id, user_id::text, name, quantity, unit, category, perishability_tier,
           expiration_date, source, added_at, used, notes
    from public.inventory_items
  `);
  console.log(`Migrating ${items.length} inventory item(s)...`);
  for (const i of items) {
    await target.query(
      `insert into public.inventory_items
         (item_id, user_id, name, quantity, unit, category, perishability_tier, expiration_date, source, added_at, used, notes)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (item_id) do nothing`,
      [
        i.item_id, i.user_id, i.name, i.quantity, i.unit, i.category,
        i.perishability_tier, i.expiration_date, i.source, i.added_at, i.used, i.notes,
      ]
    );
  }

  // 4. Migrate recipes
  const { rows: recipes } = await source.query(`
    select recipe_id, user_id::text, title, description, ingredients, instructions,
           prep_complexity, prep_time_minutes, tags, source_notes,
           source_file_path, source_file_type, source_file_name, source_url,
           created_at, times_used, last_used_at
    from public.recipes
  `);
  console.log(`Migrating ${recipes.length} recipe(s)...`);
  for (const r of recipes) {
    await target.query(
      `insert into public.recipes
         (recipe_id, user_id, title, description, ingredients, instructions,
          prep_complexity, prep_time_minutes, tags, source_notes,
          source_file_path, source_file_type, source_file_name, source_url,
          created_at, times_used, last_used_at)
       values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       on conflict (recipe_id) do nothing`,
      [
        r.recipe_id, r.user_id, r.title, r.description, JSON.stringify(r.ingredients ?? []),
        r.instructions, r.prep_complexity, r.prep_time_minutes, r.tags ?? [], r.source_notes,
        r.source_file_path, r.source_file_type, r.source_file_name, r.source_url,
        r.created_at, r.times_used, r.last_used_at,
      ]
    );
  }

  // 5. Migrate meal_plans & meal_plan_days
  const { rows: plans } = await source.query(`
    select plan_id, user_id::text, week_start_date, created_at, status from public.meal_plans
  `);
  console.log(`Migrating ${plans.length} meal plan(s)...`);
  for (const p of plans) {
    await target.query(
      `insert into public.meal_plans (plan_id, user_id, week_start_date, created_at, status)
       values ($1,$2,$3,$4,$5)
       on conflict (plan_id) do nothing`,
      [p.plan_id, p.user_id, p.week_start_date, p.created_at, p.status]
    );
  }

  const { rows: days } = await source.query(`
    select day_id, plan_id, day_of_week, recipe_id, custom_meal_name, notes, position,
           from_library, key_inventory_items_used, ai_note, cooked_at
    from public.meal_plan_days
  `);
  console.log(`Migrating ${days.length} meal plan day(s)...`);
  for (const d of days) {
    await target.query(
      `insert into public.meal_plan_days
         (day_id, plan_id, day_of_week, recipe_id, custom_meal_name, notes, position,
          from_library, key_inventory_items_used, ai_note, cooked_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       on conflict (day_id) do nothing`,
      [
        d.day_id, d.plan_id, d.day_of_week, d.recipe_id, d.custom_meal_name, d.notes,
        d.position, d.from_library, d.key_inventory_items_used ?? [], d.ai_note, d.cooked_at,
      ]
    );
  }

  // 6. Migrate shopping_lists & shopping_list_items
  const { rows: lists } = await source.query(`
    select list_id, plan_id, user_id::text, created_at from public.shopping_lists
  `);
  console.log(`Migrating ${lists.length} shopping list(s)...`);
  for (const l of lists) {
    await target.query(
      `insert into public.shopping_lists (list_id, plan_id, user_id, created_at)
       values ($1,$2,$3,$4)
       on conflict (list_id) do nothing`,
      [l.list_id, l.plan_id, l.user_id, l.created_at]
    );
  }

  const { rows: listItems } = await source.query(`
    select list_item_id, list_id, ingredient_name, quantity, unit, meal_plan_day_ids, category, checked
    from public.shopping_list_items
  `);
  console.log(`Migrating ${listItems.length} shopping list item(s)...`);
  for (const li of listItems) {
    await target.query(
      `insert into public.shopping_list_items
         (list_item_id, list_id, ingredient_name, quantity, unit, meal_plan_day_ids, category, checked)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (list_item_id) do nothing`,
      [
        li.list_item_id, li.list_id, li.ingredient_name, li.quantity, li.unit,
        li.meal_plan_day_ids ?? [], li.category, li.checked,
      ]
    );
  }

  // 7. Copy recipe-files from Supabase Storage to AWS S3
  const filesToCopy = recipes.filter((r) => r.source_file_path);
  if (filesToCopy.length > 0 && supabaseUrl && supabaseServiceKey && s3Bucket) {
    const s3 = new S3Client({
      region: s3Region,
      ...(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
        ? {
            credentials: {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
            },
          }
        : {}),
    });

    console.log(`Copying ${filesToCopy.length} recipe source file(s) to S3 (${s3Bucket})...`);
    for (const r of filesToCopy) {
      const key = r.source_file_path;
      try {
        await s3.send(new HeadObjectCommand({ Bucket: s3Bucket, Key: key }));
        console.log(`  skip (exists): ${key}`);
        continue;
      } catch {
        // Object does not exist yet — download and upload
      }

      const encodedPath = key.split('/').map(encodeURIComponent).join('/');
      const url = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/recipe-files/${encodedPath}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${supabaseServiceKey}`,
          apikey: supabaseServiceKey,
        },
      });
      if (!res.ok) {
        console.warn(`  WARN: failed to download ${key} from Supabase (${res.status})`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      await s3.send(
        new PutObjectCommand({
          Bucket: s3Bucket,
          Key: key,
          Body: buf,
          ContentType: r.source_file_type || res.headers.get('content-type') || 'application/octet-stream',
        })
      );
      console.log(`  copied: ${key} (${buf.length} bytes)`);
    }
  } else if (filesToCopy.length > 0) {
    console.log(
      `Note: ${filesToCopy.length} recipe(s) have source_file_path. Set SOURCE_SUPABASE_URL, SOURCE_SUPABASE_SERVICE_ROLE_KEY, and S3_BUCKET_NAME to copy those files to S3.`
    );
  }

  console.log('Migration complete!');
} finally {
  await source.end();
  await target.end();
}
