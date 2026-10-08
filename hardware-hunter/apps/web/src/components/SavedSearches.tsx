import type { SavedSearch, SearchRequest } from "@shared/types";
import { Pencil, Play, Search, Trash2 } from "lucide-react";
import { cn } from "../lib/cn";

export function savedSearchSummary(request: SearchRequest): string {
  const term = request.query.trim() || "sem termo";
  const location = request.location.trim() || "sem localidade";
  return `${term} - ${location} - ${request.resultLimit}`;
}

interface SavedSearchesProps {
  items: SavedSearch[];
  activeId: number | null;
  onRun: (search: SavedSearch) => void;
  onEdit: (search: SavedSearch) => void;
  onDelete: (id: number) => void;
}

export function SavedSearches({ items, activeId, onRun, onEdit, onDelete }: SavedSearchesProps) {
  return (
    <section className="space-y-2 border-t border-[var(--hh-border)] pt-3">
      <div className="flex items-center gap-1.5">
        <Search size={12} className="text-[var(--hh-muted)]" />
        <h2 className="text-[10px] font-semibold tracking-[0.08em] text-[var(--hh-muted)] uppercase">Pesquisas salvas</h2>
        <span className="ml-auto font-mono text-[10px] text-[var(--hh-muted)]">{items.length}</span>
      </div>
      {items.length === 0 && <p className="rounded border border-dashed border-[var(--hh-border)] px-2 py-3 text-center text-[10px] text-[var(--hh-muted)]">Nenhuma pesquisa salva.</p>}
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className={cn("group rounded-md border bg-[var(--hh-surface)] p-2 text-xs", activeId === item.id ? "border-amber-500/50" : "border-[var(--hh-border)]")}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1 text-left">
                <span className="block truncate font-medium">{item.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-[var(--hh-muted)]">{savedSearchSummary(item.request)}</span>
              </div>
              <button type="button" className="hh-icon-button size-7! h-7!" title="Editar pesquisa" aria-label={`Editar ${item.name}`} onClick={() => onEdit(item)}>
                <Pencil size={11} />
              </button>
              <button type="button" className="hh-icon-button size-7! h-7!" title="Executar pesquisa" aria-label={`Executar ${item.name}`} onClick={() => onRun(item)}>
                <Play size={11} fill="currentColor" />
              </button>
              <button type="button" className="hh-icon-button size-7! h-7! opacity-60 group-hover:opacity-100" title="Excluir pesquisa" aria-label={`Excluir ${item.name}`} onClick={() => onDelete(item.id)}>
                <Trash2 size={11} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
