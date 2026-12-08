import type { CategoryOption, LocationOption, SearchRequest, UrlPreview } from "@shared/types";
import { ChevronDown, ExternalLink, Link2, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { lines, unlines } from "../defaults";
import { blockNonDigits, displayNumber, numberOrNull, numberOrZero } from "../lib/digits";
import { cn } from "../lib/cn";

interface SearchFormProps {
  request: SearchRequest;
  categories: CategoryOption[];
  locations: LocationOption[];
  preview?: UrlPreview;
  running: boolean;
  orientation: "vertical" | "horizontal";
  compact?: boolean;
  actionsInToolbar?: boolean;
  trackingControls?: ReactNode;
  savedSearches?: ReactNode;
  onChange: (request: SearchRequest) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export function SearchForm({
  request,
  categories,
  locations,
  preview,
  running,
  orientation,
  compact = false,
  actionsInToolbar = false,
  trackingControls,
  savedSearches,
  onChange,
  onSubmit,
  onCancel,
}: SearchFormProps) {
  const patch = (partial: Partial<SearchRequest>): void => onChange({ ...request, ...partial });
  const selectedBenefits = new Set(request.olxFilters.benefits ?? []);
  const [desiredText, setDesiredText] = useKeywordDraft(request.filters.keywords, (keywords) =>
    patch({ filters: { ...request.filters, keywords } }),
  );
  const [requiredText, setRequiredText] = useKeywordDraft(request.filters.requiredKeywords, (keywords) =>
    patch({ filters: { ...request.filters, requiredKeywords: keywords } }),
  );
  const [excludedText, setExcludedText] = useKeywordDraft(request.filters.excludedKeywords, (keywords) =>
    patch({ filters: { ...request.filters, excludedKeywords: keywords } }),
  );
  const [limitText, setLimitText] = useState(String(request.resultLimit));
  const [criteriaExpanded, setCriteriaExpanded] = useState(true);
  useEffect(() => setLimitText(String(request.resultLimit)), [request.resultLimit]);
  const compactActions = (
    <div className={cn("flex min-w-0 items-center gap-1.5", orientation === "vertical" && "w-full")}>
      <label className="flex shrink-0 items-center gap-1 text-[10px] text-[var(--hh-muted)]">
        Resultados
        <input
          className="control w-16"
          aria-label="Quantidade de resultados"
          inputMode="numeric"
          pattern="[0-9]*"
          list="hh-result-limits"
          value={limitText}
          onKeyDown={blockNonDigits}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            setLimitText(digits);
            const next = numberOrNull(digits);
            if (next != null && next >= 1) patch({ resultLimit: next });
          }}
          onBlur={() => {
            if (numberOrNull(limitText) == null) setLimitText(String(request.resultLimit));
          }}
        />
        <datalist id="hh-result-limits">
          {[50, 100, 250, 500, 1000].map((limit) => <option key={limit} value={limit} />)}
        </datalist>
      </label>
      <button type="submit" className={cn("hh-button-primary", orientation === "vertical" && "min-w-0 flex-1 justify-center")} disabled={running}>
        <Search size={13} /> Pesquisar
      </button>
      <button type="button" className="hh-icon-button" title="Cancelar busca" aria-label="Cancelar busca" onClick={onCancel} disabled={!running}>
        <X size={13} />
      </button>
    </div>
  );
  const actionBar = (
    <section className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-2.5">
      <label className="mr-auto flex items-center gap-1.5 text-[var(--hh-muted)]">
        Resultados
        <input
          className="control w-20"
          aria-label="Quantidade de resultados"
          inputMode="numeric"
          pattern="[0-9]*"
          list="hh-result-limits"
          value={limitText}
          onKeyDown={blockNonDigits}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            setLimitText(digits);
            const next = numberOrNull(digits);
            if (next != null && next >= 1) patch({ resultLimit: next });
          }}
          onBlur={() => {
            if (numberOrNull(limitText) == null) setLimitText(String(request.resultLimit));
          }}
        />
        <datalist id="hh-result-limits">
          {[50, 100, 250, 500, 1000].map((limit) => <option key={limit} value={limit} />)}
        </datalist>
      </label>
      <button type="submit" className="hh-button-primary" disabled={running}>
        <Search size={13} /> Pesquisar
      </button>
      <button type="button" className="hh-icon-button" title="Cancelar busca" aria-label="Cancelar busca" onClick={onCancel} disabled={!running}>
        <X size={13} />
      </button>
    </section>
  );

  if (compact) {
    return (
      <form
        className={cn(
          "ml-auto flex min-w-0 items-center gap-1 text-xs",
          orientation === "vertical" ? "w-full justify-between" : "w-auto justify-end",
        )}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {compactActions}
      </form>
    );
  }

  return (
    <form
      className={cn(
        "min-w-0 text-xs",
        orientation === "horizontal" ? "grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3" : "flex flex-col gap-3",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className={cn("contents", orientation === "horizontal" && "lg:order-1 lg:col-span-1 lg:flex lg:flex-col lg:gap-3 2xl:contents")}>
      <details
        open={criteriaExpanded}
        onToggle={(event) => setCriteriaExpanded(event.currentTarget.open)}
        className="group order-1 min-w-0 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)]"
      >
        <summary className="flex h-8 cursor-pointer list-none items-center gap-2 px-2.5 text-xs font-medium">
          Termo de busca
          <ChevronDown className="hh-accordion-chevron ml-auto text-[var(--hh-muted)]" size={13} />
        </summary>
        <div className="hh-accordion-panel">
          <div className="hh-accordion-panel-inner space-y-3 border-t border-[var(--hh-border)] p-2.5">
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--hh-muted)]" size={13} />
            <input
              className="field pl-8!"
              aria-label="Pesquisar"
              placeholder="Ex.: defeito, não liga"
              value={request.query}
              onChange={(event) => patch({ query: event.target.value })}
            />
          </label>
        <div className="flex items-center justify-between">
          <SectionLabel>Categorias</SectionLabel>
          <div className="flex gap-2">
            <button
              type="button"
              className="hh-link"
              onClick={() => patch({ categories: categories.map((category) => category.slug) })}
            >
              Todas
            </button>
            <button type="button" className="hh-link" onClick={() => patch({ categories: [] })}>
              Nenhuma
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {categories.map((category) => (
            <button
              key={category.slug}
              type="button"
              aria-pressed={request.categories.includes(category.slug)}
              className={cn(
                "max-w-full rounded border px-2 py-1 text-left text-[11px] leading-4 whitespace-normal transition-colors",
                request.categories.includes(category.slug)
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-[var(--hh-border)] bg-[var(--hh-surface)] text-[var(--hh-muted)] hover:text-[var(--hh-text)]",
              )}
              onClick={() => {
                const selected = request.categories.includes(category.slug);
                patch({
                  categories: selected
                    ? request.categories.filter((slug) => slug !== category.slug)
                    : [...request.categories, category.slug],
                });
              }}
            >
              {category.label}
            </button>
          ))}
        </div>
        {request.categories.length === 0 && (
          <p className="text-[11px] text-[var(--hh-muted)]">Busca ampla em /informatica.</p>
        )}
          </div>
        </div>
      </details>

      {savedSearches && <div className="order-3 min-w-0">{savedSearches}</div>}
      </div>

      <div className={cn("contents", orientation === "horizontal" && "lg:order-2 lg:col-span-1 lg:block 2xl:contents")}>
      <details open className="group order-2 min-w-0 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)]">
        <summary className="flex h-8 cursor-pointer list-none items-center gap-2 px-2.5 text-xs font-medium">
          Filtros e acompanhamento
          <ChevronDown className="hh-accordion-chevron ml-auto" size={13} />
        </summary>
        <div className="hh-accordion-panel">
          <div className={cn("hh-accordion-panel-inner min-w-0 border-t border-[var(--hh-border)] p-2.5", orientation === "horizontal" ? "grid items-start gap-3 md:grid-cols-2" : "space-y-3")}>
      <section className="min-w-0 space-y-2">
        <SectionLabel>Local e preço</SectionLabel>
        <label className="block">
          <span className="sr-only">Região</span>
          <select className="field" value={request.location} onChange={(event) => patch({ location: event.target.value })}>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.label}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(["minPrice", "maxPrice"] as const).map((key) => (
            <label key={key} className="relative">
              <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[10px] text-[var(--hh-muted)]">R$</span>
              <input
                className="field pl-7!"
                aria-label={key === "minPrice" ? "Preço mínimo" : "Preço máximo"}
                placeholder={key === "minPrice" ? "Mínimo" : "Máximo"}
                inputMode="numeric"
                pattern="[0-9]*"
                value={displayNumber(request.olxFilters[key])}
                onKeyDown={blockNonDigits}
                onChange={(event) =>
                  patch({ olxFilters: { ...request.olxFilters, [key]: numberOrNull(event.target.value) } })
                }
              />
            </label>
          ))}
        </div>
      </section>

      <section className="min-w-0 space-y-2">
        <SectionLabel>Publicação</SectionLabel>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            className="field"
            aria-label="Tipo de anunciante"
            value={request.olxFilters.advertiser}
            onChange={(event) =>
              patch({ olxFilters: { ...request.olxFilters, advertiser: event.target.value as SearchRequest["olxFilters"]["advertiser"] } })
            }
          >
            <option value="both">Todos anunciantes</option>
            <option value="private">Particular</option>
            <option value="professional">Profissional</option>
          </select>
          <select
            className="field"
            aria-label="Ordenação OLX"
            value={request.olxFilters.sort}
            onChange={(event) =>
              patch({ olxFilters: { ...request.olxFilters, sort: event.target.value as SearchRequest["olxFilters"]["sort"] } })
            }
          >
            <option value="relevant">Relevantes</option>
            <option value="recent">Recentes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {[
            [1, "Pague online"],
            [2, "Entrega"],
            [3, "Frete grátis"],
            [4, "Sem juros"],
          ].map(([id, label]) => (
            <label key={id} className="flex items-center gap-1.5 text-[11px] text-[var(--hh-muted)]">
              <input
                type="checkbox"
                checked={selectedBenefits.has(Number(id))}
                onChange={(event) => {
                  const next = new Set(selectedBenefits);
                  if (event.target.checked) next.add(Number(id));
                  else next.delete(Number(id));
                  patch({ olxFilters: { ...request.olxFilters, benefit: null, benefits: [...next] } });
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <details className="@container group min-w-0 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)]">
        <summary className="flex h-8 cursor-pointer list-none items-center gap-2 px-2.5 font-medium">
          <SlidersHorizontal size={13} />
          Filtros avançados
          <span className="rounded bg-[var(--hh-elevated)] px-1.5 font-mono text-[10px] text-[var(--hh-muted)]">
            {request.filters.keywords.length + request.filters.requiredKeywords.length + request.filters.excludedKeywords.length}
          </span>
          <ChevronDown className="hh-accordion-chevron ml-auto" size={13} />
        </summary>
        <div className="hh-accordion-panel">
          <div className="hh-accordion-panel-inner grid grid-cols-1 gap-2 border-t border-[var(--hh-border)] p-2.5 [&>*]:min-w-0 @min-[28rem]:grid-cols-2">
          <label className="@container block min-w-0">
            <span className="hidden whitespace-nowrap @min-[9rem]:inline">Palavras desejadas</span>
            <span className="whitespace-nowrap @min-[9rem]:hidden" title="Palavras desejadas">Palavras desej.</span>
            <textarea
              className="field mt-1 min-h-14 resize-y"
              placeholder="defeito, não liga, sem vídeo"
              value={desiredText}
              onChange={(event) => setDesiredText(event.target.value)}
            />
          </label>
          <label className="@container block min-w-0">
            <span className="hidden whitespace-nowrap @min-[9rem]:inline">Palavras obrigatórias</span>
            <span className="whitespace-nowrap @min-[9rem]:hidden" title="Palavras obrigatórias">Palavras obrig.</span>
            <textarea
              className="field mt-1 min-h-14 resize-y"
              placeholder="placa mãe, b550"
              value={requiredText}
              onChange={(event) => setRequiredText(event.target.value)}
            />
          </label>
          <div className="col-span-full flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[var(--hh-muted)]">Obrigatórias:</span>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="required-mode" checked={request.filters.requiredMode === "ANY"} onChange={() => patch({ filters: { ...request.filters, requiredMode: "ANY" } })} />
              ANY
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" name="required-mode" checked={request.filters.requiredMode === "ALL"} onChange={() => patch({ filters: { ...request.filters, requiredMode: "ALL" } })} />
              ALL
            </label>
          </div>
          <label className="block">
            Excluir
            <textarea
              className="field mt-1 min-h-14 resize-y"
              placeholder="notebook, monitor"
              value={excludedText}
              onChange={(event) => setExcludedText(event.target.value)}
            />
          </label>
          <label className="block">
            Com exclusão
            <select
              className="field mt-1"
              value={request.filters.exclusionMode}
              onChange={(event) =>
                patch({ filters: { ...request.filters, exclusionMode: event.target.value as SearchRequest["filters"]["exclusionMode"] } })
              }
            >
              <option value="hide">Ocultar</option>
              <option value="penalize">Penalizar o score</option>
            </select>
          </label>
          <label className="block">
            Score mínimo
            <input
              className="field mt-1"
              inputMode="numeric"
              pattern="[0-9]*"
              value={displayNumber(request.filters.minimumScore)}
              onKeyDown={blockNonDigits}
              onChange={(event) => patch({ filters: { ...request.filters, minimumScore: numberOrZero(event.target.value) } })}
            />
          </label>
          </div>
        </div>
      </details>

      {preview && preview.urls.length > 0 && (
        <details className="group min-w-0 rounded-md border border-[var(--hh-border)]">
          <summary className="flex h-8 cursor-pointer list-none items-center gap-2 px-2.5 font-medium">
            <Link2 size={13} /> URLs geradas <span className="font-mono text-[10px] text-[var(--hh-muted)]">{preview.urls.length}</span>
            <ChevronDown className="hh-accordion-chevron ml-auto" size={13} />
          </summary>
          <div className="hh-accordion-panel">
            <div className="hh-accordion-panel-inner space-y-2 border-t border-[var(--hh-border)] p-2.5">
          {preview.notice && <p className="text-amber-700 dark:text-amber-300">{preview.notice}</p>}
          {preview.urls.map((url) => (
            <div key={url} className="flex min-w-0 items-center gap-2 rounded bg-[var(--hh-bg)] px-2 py-1.5">
              <p className="min-w-0 flex-1 truncate font-mono text-[10px] text-[var(--hh-muted)]">{url}</p>
              <div className="flex shrink-0 gap-1">
                <button type="button" className="hh-icon-button" title="Copiar URL" aria-label="Copiar URL" onClick={() => void navigator.clipboard.writeText(url)}>
                  <Link2 size={12} />
                </button>
                <a className="hh-icon-button" title="Abrir URL na OLX" aria-label="Abrir URL na OLX" href={url} target="_blank" rel="noreferrer">
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>
          ))}
            </div>
          </div>
        </details>
      )}

          {trackingControls}
        </div>
        </div>
      </details>
      </div>

      {!actionsInToolbar && <div className={cn("order-4 min-w-0", orientation === "horizontal" && "lg:col-span-2 2xl:col-span-3")}>{actionBar}</div>}

    </form>
  );
}

function sameKeywords(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

function useKeywordDraft(values: string[], onChange: (keywords: string[]) => void): [string, (value: string) => void] {
  const [text, setText] = useState(() => unlines(values));
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const key = values.join("\u0000");

  useEffect(() => {
    const current = valuesRef.current;
    setText((draft) => (sameKeywords(lines(draft), current) ? draft : unlines(current)));
  }, [key]);

  return [
    text,
    (value: string) => {
      setText(value);
      onChange(lines(value));
    },
  ];
}

function SectionLabel({ children }: { children: string }) {
  return <h2 className="text-[10px] font-semibold tracking-[0.08em] text-[var(--hh-muted)] uppercase">{children}</h2>;
}
