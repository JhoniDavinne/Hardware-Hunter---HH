import { z } from "zod";

const keyword = z.string().trim().min(1).max(80);

export const searchRequestSchema = z.object({
  query: z.string().trim().max(120).default(""),
  categories: z.array(z.string().trim().min(1)).max(12).default([]),
  location: z.string().trim().min(1),
  olxFilters: z.object({
    benefit: z.number().int().min(1).max(4).nullable().optional(),
    benefits: z.array(z.number().int().min(1).max(4)).max(4).optional(),
    advertiser: z.enum(["both", "private", "professional"]).default("both"),
    sort: z.enum(["relevant", "recent", "price_asc", "price_desc"]).default("relevant"),
    minPrice: z.number().nonnegative().nullable().optional(),
    maxPrice: z.number().nonnegative().nullable().optional(),
  }),
  resultLimit: z.number().int().min(1).default(50),
  filters: z
    .object({
      keywords: z.array(keyword).default([]),
      requiredKeywords: z.array(keyword).default([]),
      requiredMode: z.enum(["ANY", "ALL"]).default("ANY"),
      excludedKeywords: z.array(keyword).default([]),
      exclusionMode: z.enum(["hide", "penalize"]).default("hide"),
      minimumScore: z.number().int().default(0),
    })
    .default({
      keywords: [],
      requiredKeywords: [],
      requiredMode: "ANY",
      excludedKeywords: [],
      exclusionMode: "hide",
      minimumScore: 0,
    }),
});

export const savedSearchSchema = z.object({
  name: z.string().trim().min(1).max(80),
  request: searchRequestSchema,
});
