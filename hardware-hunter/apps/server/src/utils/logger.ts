type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function currentLevel(): number {
  const configured = process.env.LOG_LEVEL;
  if (configured === "debug" || configured === "info" || configured === "warn" || configured === "error") {
    return LEVELS[configured];
  }
  return LEVELS.info;
}

function write(level: LogLevel, args: unknown[]): void {
  if (LEVELS[level] < currentLevel()) return;
  const line = ["[hardware-hunter]", ...args];
  if (level === "error") console.error(...line);
  else if (level === "warn") console.warn(...line);
  else if (level === "debug") console.debug(...line);
  else console.info(...line);
}

export const logger = {
  debug: (...args: unknown[]): void => write("debug", args),
  info: (...args: unknown[]): void => write("info", args),
  warn: (...args: unknown[]): void => write("warn", args),
  error: (...args: unknown[]): void => write("error", args),
};
