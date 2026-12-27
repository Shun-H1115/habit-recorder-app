import { useState, useSyncExternalStore } from "react";
import { Download } from "lucide-react";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Keep the single-use event even if sign-in replaces the login screen.
let pending: InstallPrompt | undefined;
let installed = false;
const standalone = window.matchMedia("(display-mode: standalone)");
const changes = new EventTarget();
const notify = () => changes.dispatchEvent(new Event("change"));
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as InstallPrompt;
  notify();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pending = undefined;
  notify();
});
function subscribe(callback: () => void) {
  changes.addEventListener("change", callback);
  standalone.addEventListener("change", callback);
  return () => {
    changes.removeEventListener("change", callback);
    standalone.removeEventListener("change", callback);
  };
}
function status() {
  if (
    installed ||
    standalone.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  )
    return "installed";
  return pending ? "ready" : "manual";
}

function instructions() {
  if (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
    return "Safariの共有メニューで「ホーム画面に追加」を選び、「ウェブアプリとして開く」が表示されたらオンにして「追加」をタップします。";
  if (/Android/.test(navigator.userAgent))
    return "Chromeで右上のメニューを開き、「ホーム画面に追加」から「インストール」を選びます。";
  if (
    /Macintosh/.test(navigator.userAgent) &&
    !/Chrome/.test(navigator.userAgent)
  )
    return "Safariの「ファイル」メニューから「Dockに追加」を選びます。";
  return "ChromeまたはEdgeでこのページを開き、アドレスバーのインストールアイコンか、ブラウザーのメニューからインストールを選びます。";
}

export default function InstallApp() {
  const mode = useSyncExternalStore(subscribe, status);
  const [busy, setBusy] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  if (mode === "installed") return null;

  async function install() {
    const event = pending;
    if (!event) {
      setShowHelp(!showHelp);
      return;
    }
    setBusy(true);
    setShowHelp(false);
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") installed = true;
    } catch {
      setShowHelp(true);
    } finally {
      if (pending === event) pending = undefined;
      notify();
      setBusy(false);
    }
  }

  return (
    <div className="install-app">
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={install}
        aria-expanded={mode === "manual" ? showHelp : undefined}
      >
        <Download size={17} />
        {mode === "ready" ? "irohaをインストール" : "アプリのインストール方法"}
      </button>
      {showHelp && <p role="status">{instructions()}</p>}
    </div>
  );
}
