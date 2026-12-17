/**
 * Overnight redesign screenshot harness.
 *
 * Usage: node scripts/archive/overnight/capture.mjs before
 *        node scripts/archive/overnight/capture.mjs after
 *
 * Production build is expected at http://127.0.0.1:3002.
 * Seeds a small local dataset through the app's own Dexie connection.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const phase = process.argv[2] ?? "before";
const base = process.env.CAPTURE_BASE ?? "http://127.0.0.1:3002";
const outRoot = join(process.cwd(), "docs", "archive", "overnight", phase);
const now = 1_700_000_000_000;

const fsrs = {
  version: 1,
  due: now - 60_000,
  stability: 0,
  difficulty: 0,
  elapsed_days: 0,
  scheduled_days: 0,
  reps: 0,
  lapses: 0,
  learning_steps: 0,
  state: 0,
  last_review: null,
};

async function seed(page) {
  await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.__nonotes_db__);
  return page.evaluate(
    async ({ now, fsrs }) => {
      const db = window.__nonotes_db__;
      const courseId = "capture-course";
      const deckId = "capture-deck";
      const cardId = "capture-card";
      await db.transaction(
        "rw",
        db.courses,
        db.decks,
        db.flashcards,
        db.reviewLogs,
        async () => {
          await db.courses.clear();
          await db.decks.clear();
          await db.flashcards.clear();
          await db.reviewLogs.clear();
          await db.courses.add({
            id: courseId,
            title: "Cell Biology",
            description: "Membranes, organelles, and the chemistry of life.",
            createdAt: now,
            updatedAt: now,
          });
          await db.decks.add({
            id: deckId,
            courseId,
            title: "Membrane transport",
            createdAt: now,
            updatedAt: now,
          });
          await db.flashcards.add({
            id: cardId,
            deckId,
            prompt: "What drives simple diffusion across a membrane?",
            answer: "A concentration gradient, without added cellular energy.",
            sourceChunkIds: [],
            dueAt: now - 60_000,
            createdAt: now,
            updatedAt: now,
            fsrs,
          });
          for (let index = 0; index < 3; index += 1) {
            await db.reviewLogs.add({
              id: `capture-review-${index}`,
              flashcardId: cardId,
              rating: 3,
              reviewedAt: now - (index + 1) * 86_400_000,
              elapsedMs: 8_000,
              state: 1,
              stability: 1.2,
              difficulty: 4.5,
              due: now - index * 86_400_000,
              scheduled_days: 1,
              elapsed_days: 0,
              last_elapsed_days: 0,
              learning_steps: 0,
            });
          }
        },
      );
      return { courseId, deckId, cardId };
    },
    { now, fsrs },
  );
}

const slugs = {
  landing: "/",
  dashboard: "/dashboard",
  courses: "/courses",
  course: (ids) => `/courses/${ids.courseId}`,
  deck: (ids) => `/courses/${ids.courseId}/decks/${ids.deckId}`,
  studyPicker: "/study",
  studySession: (ids) => `/study/${ids.deckId}`,
  feynman: "/feynman",
  analytics: "/analytics",
  settings: "/settings",
  offline: "/offline",
  notFound: "/not-a-route",
};

const browser = await chromium.launch({ headless: true });
const manifest = [];

for (const theme of ["dark", "light"]) {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 900 },
        deviceScaleFactor: 1,
        reducedMotion,
        serviceWorkers: "block",
        colorScheme: theme,
      });
      await context.addInitScript(
        ({ theme }) => window.localStorage.setItem("nonotes-theme", theme),
        { theme },
      );
      const page = await context.newPage();
      const ids = await seed(page);
      const dir = join(outRoot, theme, reducedMotion, String(width));
      await mkdir(dir, { recursive: true });
      for (const [slug, pathOrFn] of Object.entries(slugs)) {
        const path = typeof pathOrFn === "function" ? pathOrFn(ids) : pathOrFn;
        await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(700);
        const file = join(dir, `${slug}.png`);
        await page.screenshot({ path: file, fullPage: true });
        manifest.push({ phase, theme, reducedMotion, width, slug, path, file });
      }
      await context.close();
    }
  }
}

await browser.close();
await writeFile(join(outRoot, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Captured ${manifest.length} screenshots into ${outRoot}`);
