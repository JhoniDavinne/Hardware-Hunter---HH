import type { Advertisement, CategoryOption, DashboardStats, LocationOption, SavedSearch, SearchRequest, SearchRunResponse, UrlPreview } from "@shared/types";
import { OLX_CATEGORIES, selectedCategorySlugs } from "../../../server/src/olx/config/categories";
import { OLX_LOCATIONS } from "../../../server/src/olx/config/locations";
import { buildSearchUrls } from "../../../server/src/olx/url-builder/buildSearchUrls";
import {
  cancelRun,
  clearHistory,
  createRun,
  createSavedSearch,
  createTagRule,
  dashboardStats,
  deleteSavedSearch,
  deleteTagRule,
  finishRun,
  getSavedSearch,
  latestRunId,
  listAdvertisements,
  listSavedSearches,
  listTagRules,
  removeFavorite,
  runResponse,
  setFavorite,
  updateSavedSearch,
} from "../db/store";
import { executeSearch } from "../search/executeSearch";

function start(body: SearchRequest, savedSearchId: number | null): { id: Promise<number>; preview: UrlPreview } {
  selectedCategorySlugs(body.categories);
  const preview = buildSearchUrls(body, 1);
  const id = createRun(savedSearchId, body.resultLimit).then((runId) => {
    void executeSearch(runId, body).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Erro ao ler uma página.";
      void finishRun(runId, "failed", null, message);
    });
    return runId;
  });
  return { id, preview };
}

export const api = {
  categories: (): Promise<CategoryOption[]> => Promise.resolve(OLX_CATEGORIES.map(({ id, slug, label }) => ({ id, slug, label }))),
  locations: (): Promise<LocationOption[]> => Promise.resolve(OLX_LOCATIONS),
  dashboard: (): Promise<DashboardStats> => dashboardStats(),
  tags: () => listTagRules(),
  createTag: async (tag: string) => {
    const created = await createTagRule(tag);
    if (!created.ok) throw new Error(created.error);
    return created.rule;
  },
  deleteTag: async (tag: string) => {
    if (!(await deleteTagRule(tag))) throw new Error("Tag não encontrada.");
  },
  preview: (body: SearchRequest): Promise<UrlPreview> => Promise.resolve(buildSearchUrls(body, 1)),
  search: async (body: SearchRequest): Promise<{ id: number; preview: UrlPreview }> => {
    const started = start(body, null);
    return { id: await started.id, preview: started.preview };
  },
  run: async (id: number): Promise<SearchRunResponse> => {
    const found = await runResponse(id);
    if (!found) throw new Error("Busca não encontrada.");
    return found;
  },
  latestRun: async (): Promise<{ id: number } | undefined> => {
    const id = await latestRunId();
    return id == null ? undefined : { id };
  },
  cancel: async (id: number): Promise<{ ok: boolean }> => ({ ok: await cancelRun(id) }),
  advertisements: (favorite = false): Promise<Advertisement[]> => listAdvertisements(favorite, 200),
  clearHistory: async (): Promise<{ removed: number }> => ({ removed: await clearHistory() }),
  favorite: async (id: number): Promise<Advertisement> => {
    await setFavorite(id);
    const rows = await listAdvertisements(false, 500);
    const found = rows.find((ad) => ad.id === id);
    if (!found) throw new Error("Anúncio não encontrado.");
    return { ...found, favorite: true };
  },
  unfavorite: (id: number): Promise<void> => removeFavorite(id),
  saved: (): Promise<SavedSearch[]> => listSavedSearches(),
  createSaved: (name: string, search: SearchRequest): Promise<SavedSearch> => createSavedSearch(name, search),
  updateSaved: async (id: number, name: string, search: SearchRequest): Promise<SavedSearch> => {
    const updated = await updateSavedSearch(id, name, search);
    if (!updated) throw new Error("Pesquisa não encontrada.");
    return updated;
  },
  deleteSaved: async (id: number): Promise<void> => {
    if (!(await deleteSavedSearch(id))) throw new Error("Pesquisa não encontrada.");
  },
  runSaved: async (id: number): Promise<{ id: number; preview: UrlPreview }> => {
    const saved = await getSavedSearch(id);
    if (!saved) throw new Error("Pesquisa não encontrada.");
    const started = start(saved.request, saved.id);
    return { id: await started.id, preview: started.preview };
  },
};
