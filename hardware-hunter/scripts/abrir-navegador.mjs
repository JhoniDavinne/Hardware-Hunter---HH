import { spawn } from "node:child_process";

const url = "http://localhost:5173";
const once = process.argv.includes("--if-up");

const opened = await waitForSite(once ? 1 : 90);
if (!opened) process.exit(once ? 1 : 0);
openSite(url);

async function waitForSite(attempts) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return true;
    } catch {
      // A tela ainda está subindo.
    }
    if (attempt + 1 < attempts) await delay(1000);
  }
  return false;
}

function openSite(address) {
  const opener = spawn("cmd", ["/c", "start", "", address], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  opener.unref();
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
