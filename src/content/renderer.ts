import type { ScoreResult } from "../domain/ScoreResult";

export interface CardPresentation {
  score: ScoreResult;
  hide: boolean;
  isNew: boolean;
  showScore: boolean;
  showReasons: boolean;
}

export function renderAdCard(card: HTMLElement, presentation: CardPresentation): void {
  card.classList.toggle("olx-hunter-hidden", presentation.hide);

  if (!presentation.showScore) {
    card.querySelector(":scope > .olx-hunter-badge")?.remove();
    return;
  }

  const badge = ensureBadge(card);
  const summaryParts = [];
  if (presentation.isNew) summaryParts.push("NOVO");
  summaryParts.push(`Score ${presentation.score.score}`);
  summaryParts.push(presentation.score.shortLabel);

  badge.replaceChildren();
  badge.dataset.olxHunterReasons = presentation.showReasons ? "true" : "false";
  badge.setAttribute(
    "aria-label",
    `OLX Hunter. ${summaryParts.join(". ")}. ${presentation.score.label}`,
  );

  const brand = document.createElement("span");
  brand.className = "olx-hunter-brand";
  brand.textContent = "OLX Hunter";

  const summary = document.createElement("span");
  summary.className = "olx-hunter-summary";
  summary.textContent = summaryParts.join(" • ");

  badge.append(brand, summary);

  if (!presentation.showReasons) return;

  const reasons = document.createElement("div");
  reasons.className = "olx-hunter-reasons";

  const heading = document.createElement("p");
  heading.className = "olx-hunter-reason-title";
  heading.textContent = `Score: ${presentation.score.score}`;

  const classification = document.createElement("p");
  classification.className = "olx-hunter-reason-label";
  classification.textContent = presentation.score.label;

  reasons.append(heading, classification);
  appendReasons(reasons, presentation.score.positiveReasons, "olx-hunter-reason-positive");
  appendReasons(reasons, presentation.score.negativeReasons, "olx-hunter-reason-negative");

  if (presentation.score.positiveReasons.length === 0 && presentation.score.negativeReasons.length === 0) {
    const empty = document.createElement("p");
    empty.className = "olx-hunter-reason";
    empty.textContent = "Nenhum critério acionado";
    reasons.append(empty);
  }

  badge.append(reasons);
}

export function clearAdCard(card: HTMLElement): void {
  card.classList.remove("olx-hunter-hidden");
  card.querySelector(":scope > .olx-hunter-badge")?.remove();
}

function ensureBadge(card: HTMLElement): HTMLElement {
  const existing = card.querySelector(":scope > .olx-hunter-badge");
  if (existing instanceof HTMLElement) return existing;

  const badge = document.createElement("div");
  badge.className = "olx-hunter-badge";
  badge.tabIndex = 0;
  badge.addEventListener("click", onBadgeClick);
  badge.addEventListener("keydown", onBadgeKeydown);
  card.prepend(badge);
  return badge;
}

function onBadgeClick(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
  toggleBadge(event.currentTarget);
}

function onBadgeKeydown(event: KeyboardEvent): void {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  event.stopPropagation();
  toggleBadge(event.currentTarget);
}

function toggleBadge(target: EventTarget | null): void {
  if (!(target instanceof HTMLElement)) return;
  if (target.dataset.olxHunterReasons !== "true") return;
  target.classList.toggle("olx-hunter-open");
}

function appendReasons(container: HTMLElement, reasons: string[], className: string): void {
  for (const reason of reasons) {
    const line = document.createElement("p");
    line.className = `olx-hunter-reason ${className}`;
    line.textContent = reason;
    container.append(line);
  }
}
