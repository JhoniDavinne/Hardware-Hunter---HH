import type { SearchRequest, UrlPreview } from "@shared/types";
import { OlxSearchUnavailableError } from "../olx/client/errors.ts";

export class SearchService {
  async start(request: SearchRequest, savedSearchId: number | null = null): Promise<{ id: number; preview: UrlPreview }> {
    void request;
    void savedSearchId;
    throw new OlxSearchUnavailableError();
  }
}

export const searchService = new SearchService();
