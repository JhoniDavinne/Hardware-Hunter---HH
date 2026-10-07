import type { Advertisement } from "@shared/types";
import { postedTimestamp } from "./format";

export type LocalSort = "score" | "recent" | "price_asc" | "price_desc" | "newest" | "oldest";

export function compareAds(left: Advertisement, right: Advertisement, sort: LocalSort, now = new Date()): number {
  switch (sort) {
    case "score":
      return right.score - left.score;
    case "recent":
      return compareTimestamp(postedTimestamp(left.publishedAt, now), postedTimestamp(right.publishedAt, now), true) || right.score - left.score;
    case "price_asc":
      return comparePrice(left, right, false);
    case "price_desc":
      return comparePrice(left, right, true);
    case "newest":
      return compareTimestamp(postedTimestamp(left.firstSeenAt, now), postedTimestamp(right.firstSeenAt, now), true);
    case "oldest":
      return compareTimestamp(postedTimestamp(left.firstSeenAt, now), postedTimestamp(right.firstSeenAt, now), false);
    default: {
      const exhaustive: never = sort;
      return exhaustive;
    }
  }
}

function comparePrice(left: Advertisement, right: Advertisement, highestFirst: boolean): number {
  const a = finitePrice(left.price);
  const b = finitePrice(right.price);
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return highestFirst ? b - a : a - b;
}

function finitePrice(value: number | null): number | null {
  return value == null || !Number.isFinite(value) ? null : value;
}

function compareTimestamp(left: number | null, right: number | null, newestFirst: boolean): number {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  return newestFirst ? right - left : left - right;
}
