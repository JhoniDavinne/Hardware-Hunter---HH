import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { Advertisement } from "@shared/types";
import { Grid2X2, List, Rows3, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { blockNonDigits, displayNumber, numberOrNull, numberOrZero } from "../lib/digits";
import { matchesPriceRange } from "../lib/filterPrice";
import { compareAds, type LocalSort } from "../lib/sortAds";
import { AdCard } from "./AdCard";

type ViewMode = "grid" | "list" | "compact";
const RESULT_PREFERENCES_KEY = "hh-result-preferences-v1";

interface ResultPreferences {
  sort: LocalSort;
  text: string;
  minScore: number;
  minPrice: number | null;
  maxPrice: number | null;
  onlyNew: boolean;
  onlyFavorite: boolean;
  activeTag: string;
}

const defaultResultPreferences: ResultPreferences = {
  sort: "score",
  text: "",
  minScore: 0,
  minPrice: null,
  maxPrice: null,
  onlyNew: false,
  onlyFavorite: false,
  activeTag: "",
};

function readResultPreferences(): ResultPreferences {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RESULT_PREFERENCES_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return defaultResultPreferences;
    const stored = parsed as Partial<ResultPreferences>;
    const sorts: LocalSort[] = ["score", "recent", "price_asc", "price_desc", "newest", "oldest"];
    return {
      sort: sorts.includes(stored.sort as LocalSort) ? stored.sort as LocalSort : "score",
      text: typeof stored.text === "string" ? stored.text : "",
      minScore: typeof stored.minScore === "number" && Number.isFinite(stored.minScore) ? stored.minScore : 0,
      minPrice: typeof stored.minPrice === "number" && Number.isFinite(stored.minPrice) ? stored.minPrice : null,
      maxPrice: typeof stored.maxPrice === "number" && Number.isFinite(stored.maxPrice) ? stored.maxPrice : null,
      onlyNew: typeof stored.onlyNew === "boolean" ? stored.onlyNew : false,
      onlyFavorite: typeof stored.onlyFavorite === "boolean" ? stored.onlyFavorite : false,
      activeTag: typeof stored.activeTag === "string" ? stored.activeTag : "",
    };
  } catch {
    return defaultResultPreferences;
  }
}

interface ResultsPaneProps {
  ads: Advertisement[];
  onFavorite: (ad: Advertisement) => void;
}

export function ResultsPane({ ads, onFavorite }: ResultsPaneProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewMode>("grid");
  const [preferences, setPreferences] = useState(readResultPreferences);
  const { sort, text, minScore, minPrice, maxPrice, onlyNew, onlyFavorite, activeTag } = preferences;
  const updatePreference = <K extends keyof ResultPreferences,>(key: K, value: ResultPreferences[K]): void => {
    setPreferences((current) => ({ ...current, [key]: value }));
  };
  const [draftTag, setDraftTag] = useState("");
  const [tagError, setTagError] = useState("");
  const [deletingTags, setDeletingTags] = useState(false);
  const [columns, setColumns] = useState(5);
  const queryClient = useQueryClient();

  useEffect(() => {
    try {
      localStorage.setItem(RESULT_PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Keep the current session usable if browser storage is unavailable.
    }
  }, [preferences]);
  const tagCatalog = useQuery({ queryKey: ["tags"], queryFn: () => api.tags() });
  const addTag = useMutation({
    mutationFn: (tag: string) => api.createTag(tag),
    onSuccess: async (rule) => {
      setDraftTag("");
      setTagError("");
      updatePreference("activeTag", rule.tag);
      await queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
    onError: (error: Error) => setTagError(error.message),
  });
  const removeTag = useMutation({
    mutationFn: (tag: string) => api.deleteTag(tag),
    onSuccess: async (_result, tag) => {
      setPreferences((current) => current.activeTag === tag ? { ...current, activeTag: "" } : current);
      setTagError("");
      await queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
    onError: (error: Error) => setTagError(error.message),
  });

  useEffect(() => {
    const element = parentRef.current;
    if (!element) return;

    const update = (): void => {
      const width = element.clientWidth;
      setColumns(width < 460 ? 2 : width < 720 ? 3 : width < 980 ? 4 : width < 1240 ? 5 : 6);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ads.length, view]);

  const tags = useMemo(() => {
    const catalog = tagCatalog.data ?? [...new Set(ads.flatMap((ad) => ad.tags))].sort().map((tag) => ({ tag, keywords: [] as string[] }));
    return catalog.filter((rule) => ads.some((ad) => adMatchesTag(ad, rule)));
  }, [ads, tagCatalog.data]);

  useEffect(() => {
    if (activeTag && !tags.some((rule) => rule.tag === activeTag)) {
      setPreferences((current) => current.activeTag === activeTag ? { ...current, activeTag: "" } : current);
    }
  }, [activeTag, tags]);
  const visible = useMemo(() => {
    const query = text.trim().toLocaleLowerCase("pt-BR");
    const selected = tags.find((rule) => rule.tag === activeTag);
    const filtered = ads.filter((ad) => {
      if (ad.score < minScore) return false;
      if (!matchesPriceRange(ad.price, minPrice, maxPrice)) return false;
      if (onlyNew && ad.seenStatus !== "new" && ad.seenStatus !== "again") return false;
      if (onlyFavorite && !ad.favorite) return false;
      if (activeTag && !adMatchesTag(ad, selected)) return false;
      if (query && !`${ad.title} ${ad.city ?? ""} ${ad.neighbourhood ?? ""} ${ad.state ?? ""}`.toLocaleLowerCase("pt-BR").includes(query)) return false;
      return true;
    });
    return [...filtered].sort((left, right) => compareAds(left, right, sort));
  }, [ads, minScore, minPrice, maxPrice, onlyNew, onlyFavorite, activeTag, tags, text, sort]);

  const rowSize = view === "grid" ? Math.max(1, columns) : 1;
  const rows = useMemo(() => {
    const grouped: Advertisement[][] = [];
    for (let index = 0; index < visible.length; index += rowSize) {
      grouped.push(visible.slice(index, index + rowSize));
    }
    return grouped;
  }, [visible, rowSize]);

  const estimate = view === "compact" ? 76 : view === "list" ? 148 : 380;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimate,
    overscan: 4,
    measureElement:
      typeof window !== "undefined" && "ResizeObserver" in window
        ? (element) => element.getBoundingClientRect().height
        : undefined,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [view, rowSize, virtualizer]);

  useEffect(() => {
    parentRef.current?.scrollTo({ top: 0 });
  }, [sort]);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-1.5">
        <label className="relative min-w-40 flex-1 sm:max-w-56">
          <Search className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[var(--hh-muted)]" size={13} />
          <input className="control w-full pl-7!" aria-label="Filtrar por palavra" placeholder="Filtrar resultados…" value={text} onChange={(event) => updatePreference("text", event.target.value)} />
          {text && (
            <button type="button" className="absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center text-[var(--hh-muted)]" aria-label="Limpar filtro" onClick={() => updatePreference("text", "")}>
              <X size={12} />
            </button>
          )}
        </label>
        <label>
          <span className="sr-only">Ordenação local</span>
          <select className="control" value={sort} onChange={(event) => updatePreference("sort", event.target.value as LocalSort)}>
            <option value="score">Maior score</option>
            <option value="recent">Mais recente</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
            <option value="newest">Mais novo no Hardware Hunter</option>
            <option value="oldest">Mais antigo</option>
          </select>
        </label>
        <label className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[10px] text-[var(--hh-muted)]">Score</span>
          <input
            className="control w-20 pl-9!"
            aria-label="Score mínimo"
            inputMode="numeric"
            pattern="[0-9]*"
            value={displayNumber(minScore)}
            onKeyDown={blockNonDigits}
            onChange={(event) => updatePreference("minScore", numberOrZero(event.target.value))}
          />
        </label>
        <label className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[10px] text-[var(--hh-muted)]">R$</span>
          <input
            className="control w-24 pl-7!"
            aria-label="Preço mínimo"
            placeholder="Mín"
            inputMode="numeric"
            pattern="[0-9]*"
            value={displayNumber(minPrice)}
            onKeyDown={blockNonDigits}
            onChange={(event) => updatePreference("minPrice", numberOrNull(event.target.value))}
          />
        </label>
        <label className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[10px] text-[var(--hh-muted)]">R$</span>
          <input
            className="control w-24 pl-7!"
            aria-label="Preço máximo"
            placeholder="Máx"
            inputMode="numeric"
            pattern="[0-9]*"
            value={displayNumber(maxPrice)}
            onKeyDown={blockNonDigits}
            onChange={(event) => updatePreference("maxPrice", numberOrNull(event.target.value))}
          />
        </label>
        <label className={cn("hh-button cursor-pointer", onlyNew && "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300")}>
          <input type="checkbox" checked={onlyNew} onChange={(event) => updatePreference("onlyNew", event.target.checked)} />
          Novos
        </label>
        <label className={cn("hh-button cursor-pointer", onlyFavorite && "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300")}>
          <input type="checkbox" checked={onlyFavorite} onChange={(event) => updatePreference("onlyFavorite", event.target.checked)} />
          <Star size={12} /> Favoritos
        </label>
        <div className="ml-auto flex shrink-0 rounded-md border border-[var(--hh-border)] bg-[var(--hh-bg)] p-0.5">
          {([
            ["grid", "Grade", Grid2X2],
            ["list", "Lista", List],
            ["compact", "Compacto", Rows3],
          ] as const).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              className={cn("grid size-7 place-items-center rounded text-[var(--hh-muted)] hover:text-[var(--hh-text)]", view === mode && "bg-[var(--hh-elevated)] text-[var(--hh-text)]")}
              title={label}
              aria-label={`Visualização em ${label.toLocaleLowerCase("pt-BR")}`}
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
            >
              <Icon size={13} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 shrink-0 items-center gap-1 overflow-x-auto pb-0.5">
        <SlidersHorizontal className="mr-1 shrink-0 text-[var(--hh-muted)]" size={20} />
        <form
          className="flex shrink-0 items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            setTagError("");
            addTag.mutate(draftTag);
          }}
        >
          <input
            className="control h-7 w-28"
            aria-label="Nova tag"
            placeholder="Nova tag"
            maxLength={40}
            value={draftTag}
            onChange={(event) => setDraftTag(event.target.value)}
          />
          <button
            type="submit"
            className="hh-button !grid !size-8 !p-0 place-items-center text-sm"
            aria-label="Adicionar tag"
            disabled={!draftTag.trim() || addTag.isPending}
          >
            +
          </button>
          <button
            type="button"
            className={cn(
              "hh-button !grid !size-8 !p-0 place-items-center text-sm",
              deletingTags && "!border-amber-500 !bg-amber-500 !text-slate-950",
            )}
            aria-label="Excluir tags"
            aria-pressed={deletingTags}
            onClick={() => setDeletingTags((current) => !current)}
          >
            <X className="shrink-0" size={12} strokeWidth={2} />
          </button>
        </form>
        <button
          type="button"
          className={tagButtonClass(activeTag === "")}
          onClick={() => updatePreference("activeTag", "")}
        >
          Todas as tags
        </button>
        {tags.map((rule) => (
          <button
            key={rule.tag}
            type="button"
            className={tagButtonClass(activeTag === rule.tag)}
            aria-label={deletingTags ? `Excluir tag ${rule.tag}` : rule.tag}
            disabled={deletingTags && (tagCatalog.data == null || (removeTag.isPending && removeTag.variables === rule.tag))}
            onClick={() => {
              if (deletingTags) {
                removeTag.mutate(rule.tag);
                return;
              }
              updatePreference("activeTag", rule.tag);
            }}
          >
            {rule.tag}
          </button>
        ))}
      </div>
      {tagError ? <p className="shrink-0 text-[10px] text-red-500">{tagError}</p> : null}

      <p className="shrink-0 text-[10px] text-[var(--hh-muted)]">{visible.length} de {ads.length} anúncios visíveis</p>

      {visible.length === 0 ? (
        <div className="grid min-h-48 flex-1 place-items-center rounded-lg border border-dashed border-[var(--hh-border)]">
          <div className="text-center">
            <Search className="mx-auto mb-2 text-[var(--hh-muted)]" size={20} strokeWidth={1.5} />
            <p className="text-xs font-medium">Nenhum anúncio encontrado</p>
            <p className="mt-1 text-[10px] text-[var(--hh-muted)]">Ajuste os filtros locais para ampliar os resultados.</p>
          </div>
        </div>
      ) : (
        <div
          ref={parentRef}
          className="results-scroll min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto pr-1"
        >
          <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="absolute top-0 left-0 w-full pb-3"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <div
                  className="grid gap-2"
                  style={{ gridTemplateColumns: `repeat(${rowSize}, minmax(0, 1fr))` }}
                >
                  {(rows[item.index] ?? []).map((ad) => (
                    <AdCard key={ad.externalId} ad={ad} mode={view} onFavorite={onFavorite} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function adMatchesTag(ad: Advertisement, rule: { tag: string; keywords: string[] } | undefined): boolean {
  if (!rule) return false;
  if (ad.tags.includes(rule.tag)) return true;
  const haystack = normalizeTagText(`${ad.title}\n${ad.rawText ?? ""}`);
  return rule.keywords.some((keyword) => haystack.includes(normalizeTagText(keyword)));
}

function normalizeTagText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tagButtonClass(active: boolean): string {
  return cn(
    "shrink-0 rounded border px-2 py-1 text-[11px] leading-4 transition-colors",
    active
      ? "border-amber-500 bg-amber-500 text-slate-950"
      : "border-[var(--hh-border)] bg-[var(--hh-surface)] text-[var(--hh-muted)] hover:text-[var(--hh-text)]",
  );
}
