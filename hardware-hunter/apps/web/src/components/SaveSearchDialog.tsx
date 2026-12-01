import type { SavedSearch } from "@shared/types";
import { useState } from "react";

type SaveChoice = { kind: "overwrite"; id: number } | { kind: "create"; name: string };

interface SaveSearchDialogProps {
  items: SavedSearch[];
  preferredId: number | null;
  suggestedName: string;
  onSave: (choice: SaveChoice) => void;
  onCancel: () => void;
}

export function SaveSearchDialog({ items, preferredId, suggestedName, onSave, onCancel }: SaveSearchDialogProps) {
  const canOverwrite = items.length > 0;
  const initialId = items.some((item) => item.id === preferredId) ? preferredId : (items[0]?.id ?? null);
  const [mode, setMode] = useState<"overwrite" | "create">(canOverwrite && preferredId != null ? "overwrite" : "create");
  const [overwriteId, setOverwriteId] = useState<number | null>(initialId);
  const [name, setName] = useState(suggestedName);

  const overwriteReady = mode === "overwrite" && overwriteId != null;
  const createReady = mode === "create" && name.trim().length > 0;
  const save = (): void => {
    if (overwriteReady && overwriteId != null) onSave({ kind: "overwrite", id: overwriteId });
    else if (createReady) onSave({ kind: "create", name: name.trim() });
  };

  return (
    <div role="group" aria-label="Salvar pesquisa" className="space-y-2 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-2">
      <p className="font-medium">Salvar pesquisa</p>
      <label className="flex items-center gap-2">
        <input
          type="radio"
          name="save-mode"
          checked={mode === "overwrite"}
          disabled={!canOverwrite}
          onChange={() => setMode("overwrite")}
        />
        Sobrescrever
      </label>
      <select
        className="field"
        aria-label="Pesquisa para sobrescrever"
        value={overwriteId ?? ""}
        disabled={mode !== "overwrite" || !canOverwrite}
        onChange={(event) => setOverwriteId(Number(event.target.value))}
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2">
        <input type="radio" name="save-mode" checked={mode === "create"} onChange={() => setMode("create")} />
        Salvar como nova
      </label>
      <input
        className="field"
        aria-label="Nome da nova pesquisa"
        placeholder="Nome da pesquisa"
        value={name}
        disabled={mode !== "create"}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            save();
          }
        }}
      />
      <div className="flex gap-1.5">
        <button type="button" className="hh-button-primary flex-1 justify-center" disabled={!overwriteReady && !createReady} onClick={save}>
          Salvar
        </button>
        <button type="button" className="hh-button flex-1 justify-center" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
