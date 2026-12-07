import { textContainsKeyword } from "../olx/normalizers/matchKeyword.ts";
import { TAG_RULES, type TagRule } from "./tagRules.ts";

export function buildTags(title: string, rawText = "", rules: TagRule[] = TAG_RULES): string[] {
  const text = `${title}\n${rawText}`;
  const tags: string[] = [];
  for (const rule of rules) {
    if (rule.keywords.some((keyword) => textContainsKeyword(text, keyword))) tags.push(rule.tag);
  }
  return tags;
}
