import { getRuntimeStrings } from "./i18n-runtime.js";

const copyStrings = getRuntimeStrings().copy;
const terminal = document.querySelector(".install-terminal");

async function copyCommand(command, status) {
  for (const message of document.querySelectorAll(".install-terminal-status")) message.textContent = "";
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(command.textContent);
      status.textContent = copyStrings.copied;
      return;
    } catch {
      // The browser denied clipboard access; try copying the selection.
    }
  }

  const selection = window.getSelection();
  if (!selection) {
    status.textContent = copyStrings.manualFallback;
    return;
  }
  selection.selectAllChildren(command);
  try {
    // Older browsers and plain HTTP previews may only offer selection-based copying.
    if (document.execCommand?.("copy")) {
      selection.removeAllRanges();
      status.textContent = copyStrings.copied;
      return;
    }
  } catch {
    // Leave the command selected for manual copying.
  }
  status.textContent = copyStrings.selectedManual;
}

for (const copy of document.querySelectorAll(".install-terminal-copy")) {
  const command = copy.parentElement.querySelector("pre code");
  const status = copy.closest(".install-verification, .install-primary").querySelector(".install-terminal-status");
  copy.addEventListener("click", () => copyCommand(command, status));
  copy.disabled = false;
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    terminal.classList.add("is-in-view");
    observer.disconnect();
  }, { threshold: 0.5 });
  observer.observe(terminal);
}
