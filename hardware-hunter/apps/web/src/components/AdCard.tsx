import type { Advertisement, ScoreComponent } from "@shared/types";
import { ImageOff, MapPin, Star } from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/cn";
import { formatOlxPosted, formatPrice } from "../lib/format";

interface AdCardProps {
  ad: Advertisement;
  mode: "grid" | "list" | "compact";
  onFavorite: (ad: Advertisement) => void;
}

export function AdCard({ ad, mode, onFavorite }: AdCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const place = [ad.city, ad.neighbourhood].filter(Boolean).join(", ");
  const posted = formatOlxPosted(ad.publishedAt);
  const locationLine = [place, posted].filter(Boolean).join(" · ");
  const imageSrc = normalizeImageUrl(ad.imageUrl);
  const compact = mode === "compact";

  return (
    <article
      className={cn(
        "group relative min-w-0 overflow-visible rounded-lg border border-[var(--hh-border)] bg-[var(--hh-surface)] transition-colors hover:border-[var(--hh-border-strong)]",
        mode === "grid" && "flex h-full flex-col rounded-xl",
        mode === "list" && "grid min-h-32 grid-cols-[132px_minmax(0,1fr)]",
        compact && "flex min-h-16 items-center gap-2 p-2",
      )}
    >
      <div
        className={cn(
          "relative shrink-0",
          mode === "grid" && "aspect-square w-full",
          mode === "list" && "h-full min-h-32",
          compact && "size-12",
        )}
      >
        <a
          href={ad.url}
          target="_blank"
          rel="noreferrer"
          tabIndex={compact ? -1 : 0}
          aria-hidden={compact}
          className={cn(
            "relative block h-full overflow-hidden bg-[var(--hh-elevated)]",
            mode === "grid" && "aspect-square rounded-t-xl",
            mode === "list" && "rounded-l-lg",
            compact && "rounded-md",
          )}
        >
          {imageSrc && !imageFailed ? (
            <img
              src={imageSrc}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span className="flex h-full items-center justify-center text-[var(--hh-muted)]">
              <ImageOff size={compact ? 14 : 20} strokeWidth={1.5} />
            </span>
          )}
        </a>
        {!compact && <ScoreBadge score={ad.score} ad={ad} floating />}
        {!compact && ad.seenStatus === "new" && (
          <span className="absolute bottom-1.5 left-1.5 z-10 inline-flex h-6 items-center rounded bg-amber-500 px-1.5 text-[11px] font-semibold tracking-wide text-slate-950 shadow-sm">
            NOVO
          </span>
        )}
        {!compact && ad.seenStatus === "again" && (
          <span className="absolute bottom-1.5 left-1.5 z-10 inline-flex h-6 items-center rounded bg-emerald-500 px-1.5 text-[11px] font-semibold tracking-wide text-slate-950 shadow-sm">
            DENOVO
          </span>
        )}
        {!compact && (
          <div className="absolute top-1.5 right-1.5 z-10 flex gap-1">
            <button
              type="button"
              className={cn("grid size-7 place-items-center rounded-md bg-black/60 text-white backdrop-blur-sm hover:bg-black/80", ad.favorite && "text-amber-300")}
              title={ad.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              aria-label={ad.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              aria-pressed={ad.favorite === true}
              onClick={() => onFavorite(ad)}
            >
              <Star size={13} fill={ad.favorite ? "currentColor" : "none"} />
            </button>
          </div>
        )}
      </div>
      <div className={cn("min-w-0", compact ? "grid flex-1 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3" : "flex flex-1 flex-col gap-1.5 p-2.5")}>
        <div className={cn("flex min-w-0 items-center gap-1.5", compact && "contents")}>
          {!compact && ad.seenStatus !== "new" && ad.seenStatus !== "again" && (
            <span className="rounded bg-[var(--hh-elevated)] px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[var(--hh-muted)]">
              VISTO
            </span>
          )}
          <a href={ad.url} target="_blank" rel="noreferrer" className={cn("min-w-0 font-medium hover:text-amber-600 dark:hover:text-amber-300", compact ? "truncate text-xs" : "line-clamp-2 text-[13px] leading-[18px]")} title={ad.title}>
            {ad.title}
          </a>
          {compact && locationLine && <p className="truncate text-[10px] text-[var(--hh-muted)]">{locationLine}</p>}
          {compact && <p className="text-sm leading-none font-bold tracking-tight">{formatPrice(ad.price)}</p>}
          {compact && <ScoreBadge score={ad.score} />}
        </div>
        {!compact && (
          <div className="mt-auto flex min-w-0 flex-col gap-1">
            {locationLine && (
              <p className="flex min-w-0 items-center gap-1 text-[11px] leading-4 text-[var(--hh-muted)]">
                <MapPin className="shrink-0" size={12} />
                <span className="truncate">{locationLine}</span>
              </p>
            )}
            <p className="text-xl leading-none font-bold tracking-tight text-[var(--hh-text)]">{formatPrice(ad.price)}</p>
          </div>
        )}
      </div>
    </article>
  );
}

function ScoreBadge({ score, ad, floating = false }: { score: number; ad?: Advertisement; floating?: boolean }) {
  return (
    <div className={cn("group/score", floating && "absolute top-1.5 left-1.5 z-10")} tabIndex={floating ? 0 : undefined}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded font-mono font-semibold tabular-nums",
          floating ? "h-6 min-w-8 px-1.5 text-[11px] shadow-sm" : "h-6 min-w-8 px-1 text-[10px]",
          score >= 80
            ? "bg-emerald-600 text-white"
            : score >= 50
              ? "bg-amber-500 text-slate-950"
              : floating
                ? "bg-black/60 text-white backdrop-blur-sm"
                : "bg-[var(--hh-elevated)] text-[var(--hh-muted)]",
        )}
        title={`Score ${score}`}
      >
        {score}
      </span>
      {floating && ad && <ScoreDetails ad={ad} />}
    </div>
  );
}
function ScoreDetails({ ad }: { ad: Advertisement }) {
  const components = ad.scoreBreakdown?.components ?? [];
  const total = ad.scoreBreakdown?.total ?? ad.score;

  return (
    <div className="invisible absolute top-full left-0 z-30 w-72 pt-1 group-hover/score:visible group-focus-within/score:visible">
      <div className="rounded-md border border-[var(--hh-border)] bg-[var(--hh-panel)] p-2 text-[10px] leading-4 shadow-xl">
        <p className="mb-1.5 font-medium text-[var(--hh-text)]">Como o score foi somado</p>
        {components.length === 0 ? (
          <p>Nenhum critério entrou nesta soma.</p>
        ) : (
          <ul className="space-y-1.5">
            {components.map((component) => {
              const described = describeScore(component);
              return (
                <li key={`${component.rule}-${component.reason}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2">
                  <span className="font-medium text-[var(--hh-text)]">{described.label}</span>
                  <span className="font-mono tabular-nums">{formatPoints(component.points)}</span>
                  <span className="col-span-2 text-[var(--hh-muted)]">{described.detail}</span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-1.5 flex justify-between border-t border-[var(--hh-border)] pt-1.5 font-medium text-[var(--hh-text)]">
          Total
          <span className="font-mono tabular-nums">{total}</span>
        </p>
        {ad.tags.length > 0 && (
          <div className="mt-1.5 border-t border-[var(--hh-border)] pt-1.5">
            <p className="mb-1 font-medium text-[var(--hh-text)]">Tags</p>
            <div className="flex flex-wrap gap-1">
              {ad.tags.map((tag) => (
                <span key={tag} className="rounded bg-[var(--hh-elevated)] px-1.5 py-0.5 text-[9px] text-[var(--hh-muted)]">{tag}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatPoints(points: number): string {
  return points > 0 ? `+${points}` : String(points);
}

function describeScore(component: ScoreComponent): { label: string; detail: string } {
  if (component.rule === "preco" && component.points >= 12) {
    return { label: "Preço", detail: "Até R$ 300. Preço baixo aumenta a oportunidade." };
  }
  if (component.rule === "preco") {
    return { label: "Preço", detail: "Até R$ 800. Preço moderado soma menos que um preço baixo." };
  }
  if (component.rule === "recente") {
    return { label: "Recência", detail: "Publicado nas últimas 48 horas." };
  }
  if (component.rule.startsWith("categoria:")) {
    return { label: "Categoria", detail: `A categoria “${component.reason}” entra na soma.` };
  }
  if (component.rule.startsWith("keyword:")) {
    return { label: "Palavra desejada", detail: `O anúncio contém “${component.reason}”, um termo que você marcou.` };
  }
  if (component.rule.startsWith("exclusao:")) {
    return { label: "Exclusão", detail: `Penalidade porque o anúncio contém “${component.reason}”.` };
  }

  const known = SCORE_RULE_COPY[component.rule];
  if (known) return known;
  return {
    label: component.reason || "Critério",
    detail: "Este item entrou na soma do score.",
  };
}

const SCORE_RULE_COPY: Record<string, { label: string; detail: string }> = {
  "nao-liga": { label: "Não liga", detail: "O anúncio diz que o aparelho não liga." },
  "sem-video": { label: "Sem vídeo", detail: "O anúncio cita falta de vídeo ou de imagem." },
  artefato: { label: "Artefato", detail: "O anúncio cita artefato na imagem." },
  "pinos-tortos": { label: "Pinos tortos", detail: "O anúncio cita pinos tortos." },
  defeito: { label: "Defeito", detail: "O anúncio marca o item como com defeito." },
  "para-reparo": { label: "Para reparo", detail: "O anúncio oferece o item para reparo." },
  "nao-testado": { label: "Não testado", detail: "O vendedor informa que não testou." },
  "placa-mae": { label: "Placa-mãe", detail: "O anúncio cita placa-mãe." },
  gpu: { label: "Placa de vídeo", detail: "O anúncio cita GPU, RTX, GTX ou Radeon." },
  cpu: { label: "Processador", detail: "O anúncio cita processador ou Ryzen." },
};

function normalizeImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  try {
    return new URL(trimmed, "https://img.olx.com.br").toString();
  } catch {
    return null;
  }
}
