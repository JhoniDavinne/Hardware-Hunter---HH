import { textContainsKeyword } from "../olx/normalizers/matchKeyword";
import { TAG_RULES } from "./tagRules";

export function buildTags(title: string, rawText = ""): string[] {
  const text = `${title}\n${rawText}`;
  const tags: string[] = [];
  for (const rule of TAG_RULES) {
    if (rule.keywords.some((keyword) => textContainsKeyword(text, keyword))) tags.push(rule.tag);
  }
  return tags;
}
