/* Cadre de verificare: node stills.mjs BUNDLE BROWSER OUT COMPOZITIE cadru... */
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
const [serveUrl, browserExecutable, out, id, ...frames] = process.argv.slice(2);
const puppeteerInstance = await openBrowser("chrome", { browserExecutable });
const composition = await selectComposition({ serveUrl, id, puppeteerInstance, browserExecutable });
console.log(composition.durationInFrames);
await Promise.all(frames.map((f) => renderStill({ composition, serveUrl, puppeteerInstance, browserExecutable, frame: Math.min(Number(f), composition.durationInFrames - 1), scale: 0.4, output: `${out}-${f}.png` })));
await puppeteerInstance.close({ silent: true });
