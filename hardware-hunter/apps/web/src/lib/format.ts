export function formatPrice(value: number | null): string {
  if (value == null) return "Preço não informado";
  const cents = Math.round(value * 100) % 100;
  const amount = value.toLocaleString("pt-BR", {
    minimumFractionDigits: cents === 0 ? 0 : 2,
    maximumFractionDigits: cents === 0 ? 0 : 2,
  });
  return `R$\u00a0${amount}`;
}

export function formatOlxPosted(value: string | null | undefined, now = new Date()): string {
  if (!value) return "";
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return value;
  const date = new Date(time);
  const clock = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const start = (item: Date): number => new Date(item.getFullYear(), item.getMonth(), item.getDate()).getTime();
  const dayDiff = Math.round((start(now) - start(date)) / 86_400_000);
  if (dayDiff === 0) return `Hoje, ${clock}`;
  if (dayDiff === 1) return `Ontem, ${clock}`;
  const day = date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "");
  return `${day}, ${clock}`;
}

const OLX_MONTHS: Record<string, number> = {
  jan: 0,
  fev: 1,
  mar: 2,
  abr: 3,
  mai: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  set: 8,
  out: 9,
  nov: 10,
  dez: 11,
};

export function postedTimestamp(value: string | null | undefined, now = new Date()): number | null {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  const parsed = Date.parse(trimmed);
  if (Number.isFinite(parsed)) return parsed;

  const relative = /^(hoje|ontem), (\d{2}):(\d{2})$/i.exec(trimmed);
  if (relative) {
    const date = new Date(now);
    if (relative[1]?.toLowerCase() === "ontem") date.setDate(date.getDate() - 1);
    date.setHours(Number(relative[2]), Number(relative[3]), 0, 0);
    return date.getTime();
  }

  const calendar = /^(\d{1,2}) de (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez), (\d{2}):(\d{2})$/i.exec(trimmed);
  const monthName = calendar?.[2]?.toLowerCase();
  const month = monthName ? OLX_MONTHS[monthName] : undefined;
  if (!calendar || month === undefined) return null;
  const candidate = new Date(now.getFullYear(), month, Number(calendar[1]), Number(calendar[3]), Number(calendar[4]), 0, 0);
  if (candidate.getTime() - now.getTime() > 86_400_000) candidate.setFullYear(candidate.getFullYear() - 1);
  return candidate.getTime();
}

export function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
}
