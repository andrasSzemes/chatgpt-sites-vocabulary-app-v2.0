import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(scriptDirectory, "..");
const viewport = { width: 1086, height: 1448 };

const pages = [
  ["start-page.html", "start-page-home-mockup.png"],
  ["reading.html", "reading-view-empty-html.png", "#empty"],
  ["reading.html", "reading-view-html.png", "#selected"],
  ["reading.html", "reading-view-translated-html.png", "#translated"],
  ["create-cards.html", "create-cards-view.png"],
  ["create-cards.html", "create-cards-unfiltered.png", "#unfiltered"],
  ["create-cards.html", "create-cards-unfiltered-translated.png", "#unfiltered-translated"],
  ["create-cards.html", "create-cards-unfiltered-selections.png", "#unfiltered-selections"],
  ["create-cards.html", "create-cards-filtered.png", "#filtered"],
  ["create-cards-filter-selector.html", "create-cards-filter-selector.png"],
  ["create-cards-topic-selector.html", "create-cards-topic-selector.png"],
  ["reading-manager.html", "reading-manager.png"],
  ["reading-manager.html", "reading-manager-cards.png", "#cards"],
  ["reading-manager.html", "reading-manager-new-topic.png", "#new-topic"],
  ["reading-manager.html", "reading-manager-edit-topic.png", "#edit-topic"],
  ["reading-manager.html", "reading-manager-reading-list.png", "#readings"],
  ["reading-manager.html", "reading-manager-reading-list-empty.png", "#readings-empty"],
  ["reading-manager.html", "reading-manager-modal-empty.png", "#modal-empty"],
  ["reading-manager.html", "reading-manager-modal.png", "#modal"],
];

const browserCandidates = [
  process.env.CHROME_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].filter(Boolean);

const browser = browserCandidates.find((candidate) => existsSync(candidate));

if (!browser) {
  throw new Error("No Chrome or Chromium executable was found. Set CHROME_BIN and run the script again.");
}

const profileDirectory = mkdtempSync(join(tmpdir(), "vocabulary-mockups-"));

try {
  for (const [sourceName, outputName, locationSuffix = ""] of pages) {
    const sourcePath = resolve(scriptDirectory, sourceName);
    const outputPath = resolve(outputDirectory, outputName);
    const result = spawnSync(
      browser,
      [
        "--headless=new",
        ...(sourceName === "start-page.html" ? ["--force-prefers-reduced-motion"] : []),
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--allow-file-access-from-files",
        "--run-all-compositor-stages-before-draw",
        "--virtual-time-budget=1000",
        `--user-data-dir=${profileDirectory}`,
        `--window-size=${viewport.width},${viewport.height}`,
        "--force-device-scale-factor=1",
        `--screenshot=${outputPath}`,
        `${pathToFileURL(sourcePath).href}${locationSuffix}`,
      ],
      { encoding: "utf8" },
    );

    if (result.status !== 0) {
      throw new Error(
        `Failed to render ${basename(sourcePath)}.\n${result.stdout ?? ""}\n${result.stderr ?? ""}`,
      );
    }

    process.stdout.write(`Rendered ${outputName}\n`);
  }
} finally {
  rmSync(profileDirectory, { recursive: true, force: true });
}
