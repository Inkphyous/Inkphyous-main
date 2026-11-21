/**
 * migrate-categories-to-concept.mjs
 *
 * Migrates Jerseys, Jorts, and Pants categories into subcategories under a
 * single "Concept" parent category. The "Test" category stays with "sub-Test" subcategory.
 *
 * Usage:
 *   node --env-file=.env.local scripts/migrate-categories-to-concept.mjs
 *   node --env-file=.env.local scripts/migrate-categories-to-concept.mjs --dry-run
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env.");
  process.exit(1);
}

const DRY_RUN = process.argv.includes("--dry-run");
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const summary = [];
function log(msg) {
  console.log(msg);
  summary.push(msg);
}

async function upsertCategory(slug, name, position) {
  if (DRY_RUN) {
    log(`[DRY-RUN] Would upsert category slug="${slug}" name="${name}" position=${position}`);
    return null;
  }

  const { data, error } = await supabase
    .from("product_categories")
    .upsert({ slug, name, position }, { onConflict: "slug" })
    .select()
    .single();

  if (error) throw new Error(`Failed to upsert category "${slug}": ${error.message}`);
  log(`✅ Upserted category "${name}" (${data.id})`);
  return data;
}

async function fetchAllCategories() {
  const { data, error } = await supabase
    .from("product_categories")
    .select("*");

  if (error) throw new Error(`Failed to fetch categories: ${error.message}`);
  return data;
}

async function tryUpsertSubcategory(categoryId, slug, name, position) {
  if (DRY_RUN) {
    log(`[DRY-RUN] Would insert subcategory "${name}" (slug: ${slug}) under category ${categoryId}`);
    return;
  }
  try {
    const { error } = await supabase
      .from("product_subcategories")
      .upsert(
        { category_id: categoryId, slug, name, position },
        { onConflict: "category_id,slug" }
      );
    if (error) {
      if (/product_subcategories|schema cache|Could not find the table/i.test(error.message)) {
        log(`ℹ️ Table 'product_subcategories' not yet created in Supabase. Products subcategory field updated in catalog_products.`);
      } else {
        log(`⚠️ Could not insert into product_subcategories: ${error.message}`);
      }
    } else {
      log(`✅ Inserted subcategory "${name}" into product_subcategories`);
    }
  } catch (err) {
    log(`ℹ️ Table 'product_subcategories' not yet created: ${err.message}`);
  }
}

async function main() {
  log(`\n${"=".repeat(60)}`);
  log(`  Category → Concept migration${DRY_RUN ? " (DRY RUN)" : ""}`);
  log(`${"=".repeat(60)}\n`);

  // Step 1: Create / upsert "Concept" category
  log("── Step 1: Create / upsert 'Concept' category ──");
  const conceptCat = await upsertCategory("concept", "Concept", 0);

  // Step 2: Fetch all existing categories
  log("\n── Step 2: Fetch all existing categories ──");
  const allCategories = await fetchAllCategories();
  log(`   Found ${allCategories.length} categories`);
  for (const c of allCategories) {
    log(`   • ${c.name} (${c.slug}) -> ${c.id}`);
  }

  const conceptId = conceptCat?.id || allCategories.find((c) => c.slug === "concept")?.id;
  if (!conceptId && !DRY_RUN) {
    throw new Error("Could not resolve Concept category ID.");
  }

  // Step 3: Identify IDs for Jerseys, Jorts/Shorts, Pants, Test dynamically by slug or name
  log("\n── Step 3: Identify legacy categories ──");
  const jerseysCat = allCategories.find((c) => c.slug === "jerseys" || c.name?.toLowerCase() === "jerseys");
  const jortsCat = allCategories.find((c) => c.slug === "shorts" || c.name?.toLowerCase() === "jorts" || c.name?.toLowerCase() === "shorts");
  const pantsCat = allCategories.find((c) => c.slug === "pants" || c.name?.toLowerCase() === "pants");
  const testCatRow = allCategories.find((c) => c.slug === "test" || c.name?.toLowerCase() === "test");

  const conceptMapping = [];
  if (jerseysCat) conceptMapping.push({ oldId: jerseysCat.id, oldName: jerseysCat.name, subName: "Jerseys", subSlug: "jerseys", position: 0 });
  if (jortsCat) conceptMapping.push({ oldId: jortsCat.id, oldName: jortsCat.name, subName: "Jorts", subSlug: "jorts", position: 1 });
  if (pantsCat) conceptMapping.push({ oldId: pantsCat.id, oldName: pantsCat.name, subName: "Pants", subSlug: "pants", position: 2 });

  for (const m of conceptMapping) {
    log(`   ${m.oldName} (${m.oldId}) → Subcategory "${m.subName}" under Concept`);
  }

  // Step 4: Handle "Test" category and "sub-Test" subcategory
  log("\n── Step 4: Handle 'Test' category ──");
  let testId = testCatRow?.id;
  if (!testId) {
    const newTest = await upsertCategory("test", "Test", 1);
    testId = newTest?.id;
  }
  if (testId) {
    await tryUpsertSubcategory(testId, "sub-test", "sub-Test", 0);

    if (DRY_RUN) {
      const { count } = await supabase
        .from("catalog_products")
        .select("*", { count: "exact", head: true })
        .eq("category_id", testId);
      log(`[DRY-RUN] Would update ${count ?? 0} products under Test category → subcategory 'sub-Test'`);
    } else {
      const { data: updated, error: upErr } = await supabase
        .from("catalog_products")
        .update({ subcategory: "sub-Test" })
        .eq("category_id", testId)
        .select("id");
      if (upErr) throw new Error(`Failed to update Test products: ${upErr.message}`);
      log(`✅ Updated ${updated?.length ?? 0} products under Test → subcategory 'sub-Test'`);
    }
  }

  // Step 5: Reassign products to Concept with their respective subcategories
  log("\n── Step 5: Reassign Concept products ──");
  for (const m of conceptMapping) {
    if (DRY_RUN) {
      const { count } = await supabase
        .from("catalog_products")
        .select("*", { count: "exact", head: true })
        .eq("category_id", m.oldId);
      log(`[DRY-RUN] Would move ${count ?? 0} products from '${m.oldName}' → Concept / '${m.subName}'`);
    } else {
      const { data: moved, error: mvErr } = await supabase
        .from("catalog_products")
        .update({ category_id: conceptId, subcategory: m.subName })
        .eq("category_id", m.oldId)
        .select("id");
      if (mvErr) throw new Error(`Failed to move products for '${m.subName}': ${mvErr.message}`);
      log(`✅ Moved ${moved?.length ?? 0} products from '${m.oldName}' → Concept / '${m.subName}'`);
    }
  }

  // Step 6: Upsert subcategories under Concept
  log("\n── Step 6: Insert subcategories under Concept ──");
  if (conceptId) {
    for (const m of conceptMapping) {
      await tryUpsertSubcategory(conceptId, m.subSlug, m.subName, m.position);
    }
  }

  // Step 7: Delete old categories
  log("\n── Step 7: Delete legacy categories (Jerseys, Jorts, Pants) ──");
  const idsToDelete = conceptMapping.map((m) => m.oldId);
  if (idsToDelete.length > 0) {
    if (DRY_RUN) {
      log(`[DRY-RUN] Would delete ${idsToDelete.length} legacy categories: ${conceptMapping.map(m=>m.oldName).join(", ")}`);
    } else {
      const { error: delErr } = await supabase
        .from("product_categories")
        .delete()
        .in("id", idsToDelete);
      if (delErr) throw new Error(`Failed to delete old categories: ${delErr.message}`);
      log(`✅ Deleted ${idsToDelete.length} legacy categories: ${conceptMapping.map(m=>m.oldName).join(", ")}`);
    }
  }

  // Summary
  log(`\n${"=".repeat(60)}`);
  log("  Summary");
  log(`${"=".repeat(60)}`);
  for (const line of summary) {
    if (line.startsWith("✅") || line.startsWith("[DRY-RUN]") || line.startsWith("ℹ️")) {
      console.log(`  ${line}`);
    }
  }
  log("\n🎉 Migration complete!\n");
}

main().catch((err) => {
  console.error("\n❌ Migration failed:", err.message);
  process.exit(1);
});
