import { getDb } from "../database/connection";
import { TAG_RULES, tagFromInput, type TagRule } from "../ranking/tagRules";

let cache: TagRule[] | null = null;

export function clearTagRuleCache(): void {
  cache = null;
}

export function listTagRules(): TagRule[] {
  if (!cache) cache = readTagRules();
  return cache;
}

export function createTagRule(input: string): { ok: true; rule: TagRule } | { ok: false; status: 400 | 409; error: string } {
  const rule = tagFromInput(input);
  if (!rule) return { ok: false, status: 400, error: "Informe um nome de tag com até 40 caracteres." };
  ensureTagRules();
  const existing = getDb().prepare("SELECT tag FROM tag_rules WHERE tag = ?").get(rule.tag);
  if (existing) return { ok: false, status: 409, error: "Essa tag já existe." };
  getDb().prepare("INSERT INTO tag_rules (tag, keywords) VALUES (?, ?)").run(rule.tag, JSON.stringify(rule.keywords));
  cache = null;
  return { ok: true, rule };
}

export function deleteTagRule(tag: string): boolean {
  ensureTagRules();
  const result = getDb().prepare("DELETE FROM tag_rules WHERE tag = ?").run(tag);
  cache = null;
  return result.changes > 0;
}

function readTagRules(): TagRule[] {
  ensureTagRules();
  const rows = getDb().prepare("SELECT tag, keywords FROM tag_rules ORDER BY tag").all() as Array<{ tag: string; keywords: string }>;
  return rows.map((row) => ({ tag: row.tag, keywords: JSON.parse(row.keywords) as string[] }));
}

function ensureTagRules(): void {
  const db = getDb();
  const seeded = db.prepare("SELECT value FROM app_meta WHERE key = 'tags_seeded'").get();
  if (seeded) return;
  const insert = db.prepare("INSERT OR IGNORE INTO tag_rules (tag, keywords) VALUES (?, ?)");
  db.transaction(() => {
    for (const rule of TAG_RULES) insert.run(rule.tag, JSON.stringify(rule.keywords));
    db.prepare("INSERT INTO app_meta (key, value) VALUES ('tags_seeded', '1')").run();
  })();
}
