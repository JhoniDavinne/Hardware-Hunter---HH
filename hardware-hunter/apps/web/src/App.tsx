import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Advertisement, SavedSearch, SearchRequest } from "@shared/types";
import {
  Bell,
  ChevronLeft,
  ChevronUp,
  Loader2,
  PanelLeft,
  Power,
  SunMoon,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ResultsPane } from "./components/ResultsPane";
import { SaveSearchDialog } from "./components/SaveSearchDialog";
import { SavedSearches } from "./components/SavedSearches";
import { SearchForm } from "./components/SearchForm";
import { categoryOptions, defaultRequest } from "./defaults";
import { useResizable } from "./hooks/useResizable";
import { api, getApiMode, switchApiMode } from "./lib/api";
import { forgetAccess, hasAccess, rememberAccess, verifyAccess, verifyStoredAccess } from "./lib/access";
import { cn } from "./lib/cn";
import { blockNonDigits, displayNumber, numberOrZero } from "./lib/digits";
import { formatCountdown, formatDuration } from "./lib/format";

type ThemeMode = "light" | "dark" | "system";
type Pane = "results" | "favorites" | "history";
type MenuLayout = "vertical" | "horizontal";

export function App() {
  const queryClient = useQueryClient();
  const [request, setRequest] = useState<SearchRequest>(defaultRequest);
  const [runId, setRunId] = useState<number | null>(readStoredRun);
  const [savedId, setSavedId] = useState<number | null>(readStoredSavedId);
  const [saveOpen, setSaveOpen] = useState(false);
  const [pane, setPane] = useState<Pane>("results");
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => readTheme());
  const [menuLayout, setMenuLayout] = useState<MenuLayout>(() => readMenuLayout());
  const [menuOpen, setMenuOpen] = useState(() => readMenuOpen());
  const [refreshMs, setRefreshMs] = useState(0);
  const [nextRefreshAt, setNextRefreshAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [notifyScore, setNotifyScore] = useState(70);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [historyClearNotice, setHistoryClearNotice] = useState<string | null>(null);
  const [exited, setExited] = useState(false);
  const [apiMode, setApiMode] = useState(() => getApiMode());
  const [gate, setGate] = useState<"open" | "locked" | "checking">(() =>
    import.meta.env.DEV ? "open" : hasAccess() ? "checking" : "locked",
  );
  const notifiedRun = useRef<number | null>(null);
  const restoredRun = useRef(false);
  const restoredSavedSearch = useRef(false);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const onDenied = (): void => {
      forgetAccess();
      setGate("locked");
    };
    window.addEventListener("hh-access-denied", onDenied);
    if (!hasAccess()) setGate("locked");
    else {
      void verifyStoredAccess()
        .then(() => setGate("open"))
        .catch(() => {
          forgetAccess();
          setGate("locked");
        });
    }
    return () => window.removeEventListener("hh-access-denied", onDenied);
  }, []);

  useEffect(() => {
    if (restoredRun.current || runId != null) return;
    restoredRun.current = true;
    void api.latestRun().then((found) => {
      if (found?.id) setRunId(found.id);
    }).catch(() => undefined);
  }, [runId]);

  const categories = useQuery({ queryKey: ["categories"], queryFn: api.categories });
  const locations = useQuery({ queryKey: ["locations"], queryFn: api.locations });
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });
  const saved = useQuery({ queryKey: ["saved"], queryFn: api.saved });
  const preview = useQuery({
    queryKey: ["preview", request],
    queryFn: () => api.preview(request),
    enabled: request.location.length > 0,
  });
  const run = useQuery({
    queryKey: ["run", runId],
    queryFn: () => api.run(runId ?? 0),
    enabled: runId != null,
    refetchInterval: (query) => (query.state.data?.run.status === "running" ? 1000 : false),
  });
  const library = useQuery({
    queryKey: ["library", pane],
    queryFn: () => api.advertisements(pane === "favorites"),
    enabled: pane !== "results",
  });

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = (): void => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      localStorage.setItem("hh-theme", theme);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => {
    if (runId == null) localStorage.removeItem("hh-run");
    else localStorage.setItem("hh-run", String(runId));
  }, [runId]);

  useEffect(() => {
    if (savedId == null) localStorage.removeItem("hh-saved-search");
    else localStorage.setItem("hh-saved-search", String(savedId));
  }, [savedId]);

  useEffect(() => {
    if (!saved.data) return;
    if (restoredSavedSearch.current) {
      if (savedId != null && !saved.data.some((item) => item.id === savedId)) setSavedId(null);
      return;
    }
    restoredSavedSearch.current = true;
    if (savedId == null) return;
    const selected = saved.data.find((item) => item.id === savedId);
    if (!selected) {
      setSavedId(null);
      return;
    }
    setRequest(selected.request);
  }, [saved.data, savedId]);

  useEffect(() => {
    localStorage.setItem("hh-menu-layout", menuLayout);
    localStorage.setItem("hh-menu-open", menuOpen ? "1" : "0");
  }, [menuLayout, menuOpen]);

  useEffect(() => {
    if (!run.data || run.data.run.status !== "finished" || notifiedRun.current === run.data.run.id) return;
    notifiedRun.current = run.data.run.id;
    const promising = run.data.advertisements.filter((ad) => (ad.seenStatus === "new" || ad.seenStatus === "again") && ad.score >= notifyScore);
    if (promising.length === 0 || Notification.permission !== "granted") return;
    const body = promising
      .slice(0, 3)
      .map((ad) => `${ad.title} · score ${ad.score}`)
      .join("\n");
    new Notification("Novo anúncio promissor encontrado", { body });
  }, [run.data, notifyScore]);

  const refreshRunning = run.data?.run.status === "running";

  useEffect(() => {
    if (!savedId || refreshMs === 0 || refreshRunning) {
      setNextRefreshAt(null);
      return;
    }
    const due = Date.now() + refreshMs;
    setNextRefreshAt(due);
    setNow(Date.now());
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const timer = window.setTimeout(() => {
      void api.runSaved(savedId).then((started) => {
        setRunId(started.id);
        setPane("results");
      });
    }, refreshMs);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(timer);
    };
  }, [savedId, refreshMs, refreshRunning]);

  const favorite = useMutation({
    mutationFn: async (ad: Advertisement) => {
      if (!ad.id) throw new Error("Anúncio sem id.");
      if (ad.favorite) await api.unfavorite(ad.id);
      else await api.favorite(ad.id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["run"] });
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  async function startSearch(body: SearchRequest = request): Promise<void> {
    setError(null);
    try {
      const started = await api.search(body);
      setRunId(started.id);
      setPane("results");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível buscar.");
    }
  }

  async function confirmSave(choice: { kind: "overwrite"; id: number } | { kind: "create"; name: string }): Promise<void> {
    setError(null);
    try {
      const stored = await storeSavedSearch(choice, saved.data ?? [], request);
      setSavedId(stored.id);
      setSaveOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["saved"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar a pesquisa.");
    }
  }

  function loadSaved(item: SavedSearch): void {
    setRequest(item.request);
    setSavedId(item.id);
  }

  async function clearHistory(): Promise<void> {
    const confirmed = window.confirm("Limpar o histórico? Os anúncios favoritos são mantidos.");
    if (!confirmed) return;
    setError(null);
    setHistoryClearNotice(null);
    setClearingHistory(true);
    try {
      const { removed, kept } = await api.clearHistory();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["library"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      if (removed === 0) {
        setHistoryClearNotice(
          kept > 0
            ? `Nada removido — só há ${kept} favorito(s) no histórico.`
            : "Nada para remover: o histórico já estava vazio.",
        );
      } else {
        setHistoryClearNotice(
          kept > 0
            ? `${removed} anúncio(s) removido(s). ${kept} favorito(s) mantido(s).`
            : `${removed} anúncio(s) removido(s).`,
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível limpar o histórico.");
    } finally {
      setClearingHistory(false);
    }
  }

  async function executeSaved(item: SavedSearch): Promise<void> {
    loadSaved(item);
    const started = await api.runSaved(item.id);
    setRunId(started.id);
    setPane("results");
  }

  const running = run.data?.run.status === "running";
  const ads = pane === "results" ? (run.data?.advertisements ?? []) : (library.data ?? []);
  const historyClearable = pane === "history" ? ads.filter((ad) => !ad.favorite).length : 0;
  const summary = run.data?.summary;
  const metrics = run.data?.run.metrics;

  const vertical = menuLayout === "vertical";
  const toolbarSearchVisible = !menuOpen || !vertical;
  const sidebar = useResizable({ axis: "x", initial: 336, min: 280, max: 520, storageKey: "hh-sidebar-width" });
  const topPanel = useResizable({ axis: "y", initial: 240, min: 120, max: 720, storageKey: "hh-panel-height-v2" });

  function chooseMenu(layout: MenuLayout): void {
    setMenuLayout(layout);
    setMenuOpen(true);
  }

  async function exitApp(): Promise<void> {
    await api.exit();
    setExited(true);
  }

  const asideStyle: CSSProperties | undefined = menuOpen
    ? vertical
      ? ({ "--hh-sidebar-size": `${sidebar.size}px` } as CSSProperties)
      : ({ "--hh-panel-size": `${topPanel.size}px` } as CSSProperties)
    : vertical
      ? ({ "--hh-sidebar-size": "0px" } as CSSProperties)
      : undefined;

  if (gate !== "open") {
    return (
      <AccessGate
        checking={gate === "checking"}
        onUnlock={async (code) => {
          await verifyAccess(code);
          rememberAccess(code);
          setGate("open");
          await queryClient.invalidateQueries();
        }}
      />
    );
  }

  if (exited) {
    return (
      <div className="grid h-screen place-items-center bg-[var(--hh-bg)] px-6 text-center text-[var(--hh-text)]">
        <div>
          <p className="text-lg font-semibold">Hardware Hunter encerrado</p>
          <p className="mt-2 text-sm text-[var(--hh-muted)]">Pode fechar esta aba.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--hh-bg)] text-[var(--hh-text)]">
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--hh-border)] bg-[var(--hh-surface)] px-2">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/icon.png" alt="" width={24} height={24} className="size-6 shrink-0" />
          <div className="min-w-0">
            <h1 className="truncate text-[13px] font-semibold leading-4">Hardware Hunter</h1>
            <p className="hidden truncate text-[10px] leading-3 text-[var(--hh-muted)] sm:block">Radar de hardware OLX</p>
          </div>
        </div>
        {(running || (summary && run.data?.run.status === "finished")) && (
          <div className="hidden min-w-0 flex-1 items-center gap-1.5 overflow-x-auto text-[11px] whitespace-nowrap md:flex" aria-live="polite">
            {running && run.data ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-amber-700 dark:text-amber-300">
                <span className="size-1.5 animate-pulse rounded-full bg-amber-500" />
                Buscando página {run.data.run.progress.currentPage} · {run.data.run.progress.adsCollected}/{run.data.run.progress.targetCount} compatíveis · {run.data.run.progress.newAds} novos · {run.data.run.progress.duplicates} duplicados
              </span>
            ) : (
              summary && (
                <>
                  <span className="font-medium">
                    Busca{metrics ? ` em ${formatDuration(metrics.durationMs)}` : " concluída"}
                  </span>
                  <Chip>{summary.found} anúncios</Chip>
                  <Chip>{summary.newCount} novos</Chip>
                  <Chip>{summary.known} conhecidos</Chip>
                  <Chip>{summary.highScore} score ≥ 80</Chip>
                  {metrics && (
                    <span className="text-[var(--hh-muted)]" title="Páginas, brutos, duplicados, únicos e após filtros">
                      {metrics.pagesCompleted} pág · {metrics.rawAds} brutos · {metrics.duplicates} dup · {metrics.uniqueAds} únicos · {metrics.afterFilters} após filtros
                    </span>
                  )}
                </>
              )
            )}
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <div className="hidden items-center gap-1 xl:flex">
            <Stat label="Hoje" value={dashboard.data?.newToday ?? 0} />
            <Stat label="Score 80+" value={dashboard.data?.highScore ?? 0} />
            <Stat label="Favoritos" value={dashboard.data?.favorites ?? 0} />
            <Stat label="Salvas" value={dashboard.data?.savedSearches ?? 0} />
          </div>
          <div className="mx-1 h-5 w-px bg-[var(--hh-border)]" />
          <div className="flex rounded-md border border-[var(--hh-border)] bg-[var(--hh-bg)] p-0.5" aria-label="Posição do painel de busca">
            <IconButton
              label={vertical ? "Fixar busca no topo" : "Fixar busca à esquerda"}
              onClick={() => chooseMenu(vertical ? "horizontal" : "vertical")}
            >
              <PanelLeft className={cn("transition-transform duration-300", !vertical && "rotate-90")} size={14} />
            </IconButton>
            <IconButton label={menuOpen ? "Recolher busca" : "Expandir busca"} onClick={() => setMenuOpen((open) => !open)}>
              {vertical ? <ChevronLeft className={cn("transition-transform", !menuOpen && "rotate-180")} size={14} /> : <ChevronUp className={cn("transition-transform", !menuOpen && "rotate-180")} size={14} />}
            </IconButton>
          </div>
          <ThemeMenu theme={theme} onChange={setTheme} />
          <button
            type="button"
            className="hh-icon-button px-2 text-[10px]"
            title={apiMode === "local" ? "Conectado ao Docker local. Clique para voltar ao servidor web." : "Conectado ao servidor web. Clique para usar o Docker local."}
            onClick={() => {
              void switchApiMode(apiMode === "local" ? "cloud" : "local").then(() => {
                setApiMode(getApiMode());
              }).catch((cause: unknown) => {
                setError(cause instanceof Error ? cause.message : "Não foi possível trocar a conexão.");
              });
            }}
          >
            {apiMode === "local" ? "Docker local" : "Servidor web"}
          </button>
          <button type="button" className="hh-icon-button" title="Sair" aria-label="Sair" onClick={() => void exitApp()}>
            <Power size={14} />
          </button>
        </div>
      </header>
      <div className={vertical ? "flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row" : "flex min-h-0 min-w-0 flex-1 flex-col"}>
        <aside className={menuAsideClass(menuOpen, vertical)} style={asideStyle}>
          {menuOpen ? (
            <div className="w-full min-w-0 max-w-full p-3">
              <SearchForm
                request={request}
                categories={categories.data?.length ? categories.data : categoryOptions}
                locations={locations.data ?? []}
                preview={preview.data}
                running={running}
                orientation={menuLayout}
                actionsInToolbar={!vertical}
                savedSearches={(
                  <SavedSearches
                    items={saved.data ?? []}
                    activeId={savedId}
                    onRun={(item) => void executeSaved(item)}
                    onEdit={loadSaved}
                    onDelete={(id) => void api.deleteSaved(id).then(() => queryClient.invalidateQueries({ queryKey: ["saved"] }))}
                  />
                )}
                trackingControls={
                  <>
                    <section className="min-w-0 space-y-2 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-2.5 text-xs">
                      <h3 className="text-[10px] font-semibold tracking-[0.08em] text-[var(--hh-muted)] uppercase">Agendamento e alerta</h3>
                    <label className="block min-w-0">
                      Atualização automática
                      <select className="field mt-1" value={refreshMs} onChange={(event) => setRefreshMs(Number(event.target.value))}>
                        <option value={0}>Desativado</option>
                        <option value={300000}>5 minutos</option>
                        <option value={600000}>10 minutos</option>
                        <option value={1800000}>30 minutos</option>
                        <option value={3600000}>1 hora</option>
                      </select>
                      {refreshMs > 0 && (
                        <p className="mt-1 text-[10px] text-[var(--hh-muted)]" aria-live="polite">
                          {savedId == null
                            ? "Carregue uma pesquisa salva para agendar."
                            : refreshRunning
                              ? "Atualizando agora."
                              : `Próxima atualização em ${formatCountdown(nextRefreshAt == null ? refreshMs : Math.max(0, nextRefreshAt - now))}`}
                        </p>
                      )}
                    </label>
                    <label className="block min-w-0">
                      Notificar somente Score ≥
                      <input
                        className="field mt-1"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={displayNumber(notifyScore)}
                        onKeyDown={blockNonDigits}
                        onChange={(event) => setNotifyScore(numberOrZero(event.target.value))}
                      />
                    </label>
                    </section>
                    <section className="min-w-0 space-y-2 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-2.5 text-xs">
                      <h3 className="text-[10px] font-semibold tracking-[0.08em] text-[var(--hh-muted)] uppercase">Ações rápidas</h3>
                    <button
                      type="button"
                      className="hh-button w-full justify-center"
                      onClick={() => void Notification.requestPermission()}
                    >
                      <Bell size={13} />
                      Permitir notificações
                    </button>
                    <button type="button" className="hh-button w-full justify-center" onClick={() => setSaveOpen((open) => !open)}>
                      {saveOpen ? "Fechar salvar pesquisa" : "Salvar pesquisa"}
                    </button>
                    {saveOpen && (
                      <div>
                        <SaveSearchDialog
                          items={saved.data ?? []}
                          preferredId={savedId}
                          suggestedName={request.query.trim() || "Nova pesquisa"}
                          onSave={(choice) => void confirmSave(choice)}
                          onCancel={() => setSaveOpen(false)}
                        />
                      </div>
                    )}
                    </section>
                  </>
                }
                onChange={setRequest}
                onSubmit={() => void startSearch()}
                onCancel={() => {
                  if (runId != null) void api.cancel(runId);
                }}
              />
            </div>
          ) : (
            null
          )}
        </aside>
        <button
          type="button"
          {...(vertical ? sidebar.resizeHandleProps : topPanel.resizeHandleProps)}
          role="separator"
          aria-label="Redimensionar painel de busca"
          aria-orientation={vertical ? "vertical" : "horizontal"}
          aria-valuemin={vertical ? 280 : 120}
          aria-valuemax={vertical ? 520 : 720}
          aria-valuenow={vertical ? sidebar.size : topPanel.size}
          title="Arraste para redimensionar; use as setas pelo teclado; clique duas vezes para recolher"
          className={cn(
            "group relative z-20 hidden shrink-0 touch-none lg:block",
            vertical ? "w-2 cursor-col-resize" : "h-2 cursor-row-resize",
            (vertical ? sidebar.resizing : topPanel.resizing) && "bg-amber-500/40",
          )}
          onDoubleClick={() => setMenuOpen((open) => !open)}
        >
          <span className={cn("absolute rounded-full bg-[var(--hh-muted)]/50 transition-colors group-hover:bg-amber-500", vertical ? "inset-y-1/2 left-1/2 h-8 w-1 -translate-x-1/2 -translate-y-1/2" : "inset-x-1/2 top-1/2 h-1 w-12 -translate-x-1/2 -translate-y-1/2", (vertical ? sidebar.resizing : topPanel.resizing) && "bg-amber-500")} />
        </button>
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden p-3">
          {error && <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">{error}</p>}
          {run.data?.run.message && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">{run.data.run.message}</p>}
          {pane === "history" && historyClearNotice && !clearingHistory && (
            <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
              {historyClearNotice}
            </p>
          )}
          <div className="flex h-10 min-w-0 shrink-0 items-center gap-1 border-b border-[var(--hh-border)] px-1 text-xs">
            {(["results", "favorites", "history"] as const).map((item) => (
              <button key={item} type="button" className={cn("relative h-8 px-2.5 text-[var(--hh-muted)] transition-colors hover:text-[var(--hh-text)]", pane === item && "text-[var(--hh-text)] after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:bg-amber-500")} onClick={() => setPane(item)}>
                {item === "results" ? "Resultados" : item === "favorites" ? "Favoritos" : "Histórico"}
                {item === "results" && ads.length > 0 && <span className="ml-1.5 font-mono text-[10px] text-[var(--hh-muted)]">{ads.length}</span>}
              </button>
            ))}
            {pane === "history" && (
              <div className={cn(toolbarSearchVisible ? "flex items-center gap-2" : "ml-auto flex items-center gap-2")}>
                {clearingHistory && (
                  <span className="flex items-center gap-1 text-[10px] text-[var(--hh-muted)]">
                    <Loader2 size={12} className="animate-spin" />
                    Limpando…
                  </span>
                )}
                {!clearingHistory && historyClearable > 0 && (
                  <span className="text-[10px] text-[var(--hh-muted)]">{historyClearable} fora dos favoritos</span>
                )}
                <button
                  type="button"
                  className="hh-button h-7 text-[11px]"
                  disabled={historyClearable === 0 || clearingHistory}
                  onClick={() => void clearHistory()}
                >
                  {clearingHistory ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                  Limpar histórico
                </button>
              </div>
            )}
            {toolbarSearchVisible && (
              <SearchForm
                compact
                request={request}
                categories={categories.data?.length ? categories.data : categoryOptions}
                locations={locations.data ?? []}
                preview={preview.data}
                running={running}
                orientation="horizontal"
                onChange={setRequest}
                onSubmit={() => void startSearch()}
                onCancel={() => {
                  if (runId != null) void api.cancel(runId);
                }}
              />
            )}
          </div>
          <ResultsPane ads={ads} onFavorite={(ad) => favorite.mutate(ad)} />
        </main>
      </div>
    </div>
  );

}

function AccessGate({ checking, onUnlock }: { checking: boolean; onUnlock: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [connectionPending, setConnectionPending] = useState(false);
  const localMode = getApiMode() === "local";

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onUnlock(code);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Senha incorreta.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid h-screen place-items-center bg-[var(--hh-bg)] px-6 text-[var(--hh-text)]">
      <form className="w-full max-w-sm space-y-3" onSubmit={(event) => void submit(event)}>
        <h1 className="text-lg font-semibold">Hardware Hunter</h1>
        <p className="text-sm text-[var(--hh-muted)]">Digite a senha para acessar a plataforma.</p>
        <div className="rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-3 text-xs">
          <p className="font-medium">Conexão: {localMode ? "Docker deste computador" : "Servidor web"}</p>
          <p className="mt-1 text-[var(--hh-muted)]">
            {localMode
              ? "A busca roda pelo seu Docker e usa a internet do seu computador. Os dados ficam no banco local."
              : "O servidor web usa um IP de datacenter, que pode ser recusado pela OLX."}
          </p>
          <button
            type="button"
            className="mt-2 text-amber-700 underline dark:text-amber-300"
            disabled={connectionPending}
            onClick={() => {
              setConnectionPending(true);
              setError(null);
              void switchApiMode(localMode ? "cloud" : "local").catch((cause: unknown) => {
                setError(cause instanceof Error ? cause.message : "Não foi possível conectar ao Docker local.");
                setConnectionPending(false);
              });
            }}
          >
            {connectionPending ? "Conectando…" : localMode ? "Voltar ao servidor web" : "Usar Docker deste computador"}
          </button>
        </div>
        {checking ? (
          <p className="text-sm">Conferindo a senha…</p>
        ) : (
          <>
            <input className="field w-full" type="password" autoComplete="current-password" value={code} onChange={(event) => setCode(event.target.value)} />
            {error && <p className="text-xs text-red-600 dark:text-red-300">{error}</p>}
            <button type="submit" className="hh-button" disabled={pending || code.length === 0}>
              {pending ? "Entrando…" : "Entrar"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

function ThemeMenu({ theme, onChange }: { theme: ThemeMode; onChange: (theme: ThemeMode) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const options: Array<{ id: ThemeMode; label: string }> = [
    { id: "light", label: "Claro" },
    { id: "dark", label: "Escuro" },
    { id: "system", label: "Sistema" },
  ];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        title="Tema"
        aria-label="Tema"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid size-7 place-items-center rounded text-[var(--hh-muted)] hover:bg-[var(--hh-elevated)] hover:text-[var(--hh-text)]"
        onClick={() => setOpen((current) => !current)}
      >
        <SunMoon size={14} />
      </button>
      {open && (
        <div role="menu" aria-label="Tema" className="absolute top-full right-0 z-30 mt-1 w-28 rounded-md border border-[var(--hh-border)] bg-[var(--hh-surface)] p-1 shadow-lg">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={theme === option.id}
              className={cn(
                "flex h-7 w-full items-center rounded px-2 text-left text-xs text-[var(--hh-text)] hover:bg-[var(--hh-elevated)]",
                theme === option.id && "bg-[var(--hh-elevated)]",
              )}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded bg-[var(--hh-elevated)] px-1.5 py-0.5 font-mono text-[10px]">{children}</span>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded bg-[var(--hh-elevated)] px-1.5 py-1 text-[10px] leading-none">
      <span className="text-[var(--hh-muted)]">{label}</span>
      <span className="font-mono font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function IconButton({ label, active = false, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn("grid size-6 place-items-center rounded text-[var(--hh-muted)] transition-colors hover:bg-[var(--hh-elevated)] hover:text-[var(--hh-text)]", active && "bg-[var(--hh-elevated)] text-amber-600 dark:text-amber-400")}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function menuAsideClass(open: boolean, vertical: boolean): string {
  const base = cn(
    "menu-scroll min-w-0 shrink-0 bg-[var(--hh-panel)] transition-[width,height] duration-150",
    vertical ? "overflow-x-hidden overflow-y-auto" : "overflow-auto",
  );
  if (!open) return cn(base, vertical ? "hh-sidebar w-0 overflow-hidden border-0" : "h-0 shrink-0 overflow-hidden border-0");
  if (vertical) {
    return `${base} hh-sidebar max-h-[46vh] w-full border-b border-[var(--hh-border)] lg:max-h-none lg:min-h-0 lg:self-stretch lg:border-r lg:border-b-0`;
  }
    return `${base} w-full border-b border-[var(--hh-border)] lg:h-[var(--hh-panel-size)] lg:max-h-[70vh]`;
}

async function storeSavedSearch(
  choice: { kind: "overwrite"; id: number } | { kind: "create"; name: string },
  items: SavedSearch[],
  request: SearchRequest,
): Promise<SavedSearch> {
  if (choice.kind === "overwrite") {
    const existing = items.find((item) => item.id === choice.id);
    if (!existing) throw new Error("Pesquisa salva não encontrada.");
    return api.updateSaved(existing.id, existing.name, request);
  }
  return api.createSaved(choice.name, request);
}

function readStoredRun(): number | null {
  const raw = localStorage.getItem("hh-run") ?? sessionStorage.getItem("hh-run");
  if (!raw) return null;
  const id = Number(raw);
  return Number.isFinite(id) ? id : null;
}

function readStoredSavedId(): number | null {
  const id = Number(localStorage.getItem("hh-saved-search"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function readTheme(): ThemeMode {
  const stored = localStorage.getItem("hh-theme");
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function readMenuLayout(): MenuLayout {
  return localStorage.getItem("hh-menu-layout") === "horizontal" ? "horizontal" : "vertical";
}

function readMenuOpen(): boolean {
  return localStorage.getItem("hh-menu-open") !== "0";
}
