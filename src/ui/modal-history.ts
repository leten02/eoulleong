type ModalBrowser = Pick<
  Window,
  | "history"
  | "location"
  | "document"
  | "requestAnimationFrame"
  | "addEventListener"
  | "removeEventListener"
>;

export function createModalHistory(browser: ModalBrowser) {
  let nextOverlay = 0;
  let pendingReturn: Promise<void> | null = null;
  return (onBack: () => void) => {
    const token = `dialog-${++nextOverlay}`;
    let disposed = false;
    const back = () => {
      if (browser.history.state?.eoulleongOverlay !== token) onBack();
    };
    const install = () => {
      if (disposed) return;
      const { history, location } = browser;
      const state = history.state && typeof history.state === "object" ? history.state : {};
      // Replacing a sheet reuses its entry instead of adding another Back step.
      if (state.eoulleongOverlay)
        history.replaceState({ ...state, eoulleongOverlay: token }, "", location.href);
      else history.pushState({ ...state, eoulleongOverlay: token }, "", location.href);
      browser.addEventListener("popstate", back);
    };
    // history.back() is asynchronous. Let the previous dismissal finish before
    // installing the next sheet, or that old popstate would close the new one.
    if (pendingReturn) void pendingReturn.then(install);
    else install();
    return () => {
      disposed = true;
      browser.removeEventListener("popstate", back);
      browser.requestAnimationFrame(() => {
        if (browser.document.querySelector("dialog[open]")) return;
        if (browser.history.state?.eoulleongOverlay !== token) return;
        pendingReturn = new Promise<void>((resolve) => {
          const returned = () => {
            browser.removeEventListener("popstate", returned);
            pendingReturn = null;
            resolve();
          };
          browser.addEventListener("popstate", returned);
          browser.history.back();
        });
      });
    };
  };
}

let track: ReturnType<typeof createModalHistory>;
export function trackModalHistory(onBack: () => void) {
  track ??= createModalHistory(window);
  return track(onBack);
}
