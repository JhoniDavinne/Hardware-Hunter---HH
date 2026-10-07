import type { SavedSearch } from "@shared/types";
import { Play, Search, Trash2 } from "lucide-react";

interface SavedSearchesProps {
  items: SavedSearch[];
  onRun: (search: SavedSearch) => void;
  onLoad: (search: SavedSearch) => void;
  onDelete: (id: number) => void;
}

export function SavedSearches({ items, onRun, onLoad, onDelete }: SavedSearchesProps) {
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
          <li key={item.id} className="group rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-2 text-xs">
            <div className="flex items-start gap-2">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onLoad(item)}>
                <span className="block truncate font-medium">{item.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-[var(--hh-muted)]">{item.request.query || "sem termo"} · {item.request.location}</span>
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
