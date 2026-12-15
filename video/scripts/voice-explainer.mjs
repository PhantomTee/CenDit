// Voices the explainer sentence by sentence with edge-tts, trims the silence, and lays the film out:
// every scene and sentence gets its start time from how long the words really take, so each picture
// can be cued to the sentence that explains it. Writes the times back into src/explainer/script.json.
//   EDGE_TTS=path/to/edge-tts node scripts/voice-explainer.mjs [--only=b5,b6]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const file = join(root, "src", "explainer", "script.json");
const film = JSON.parse(readFileSync(file, "utf8"));
const out = join(root, "capture", "out", "audio", "explainer");
mkdirSync(out, { recursive: true });
const tts = process.env.EDGE_TTS || "edge-tts";
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const LEAD = 0.45; // before a scene's first word
const GAP = 0.32; // between sentences
const TAIL = 0.75; // after a scene's last word

const round = (n) => Math.round(n * 1000) / 1000;
let t = 0;
for (const scene of film.scenes) {
  scene.from = round(t);
  t += LEAD;
  scene.lines.forEach((line, i) => {
    const raw = join(out, `${line.id}.raw.mp3`);
    const wav = join(out, `${line.id}.wav`);
    if (only ? only.includes(line.id) : !existsSync(raw)) {
      for (let n = 1; ; n++) {
        try {
          execFileSync(tts, ["--voice", film.voice, `--rate=${film.rate}`, "--text", line.say ?? line.text, "--write-media", raw], { stdio: ["ignore", "ignore", "pipe"], timeout: 45000 });
          break;
        } catch (e) {
          if (n === 4) throw e;
          execFileSync(process.execPath, ["-e", "setTimeout(()=>{},2000)"]);
        }
      }
    }
    const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03";
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", raw, "-af", `${trim},areverse,${trim},areverse,loudnorm=I=-16:TP=-1.5:LRA=7`, "-ar", "48000", wav]);
    line.dur = round(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString()));
    line.at = round(t);
    t += line.dur + (i < scene.lines.length - 1 ? (line.gap ?? GAP) : (scene.tail ?? TAIL));
  });
  scene.to = round(t);
  console.log(scene.name.padEnd(10), scene.from.toFixed(1), "to", scene.to.toFixed(1), scene.lines.map((l) => `${l.id} ${l.dur.toFixed(1)}`).join("  "));
}
film.total = round(t + 1.6);
writeFileSync(file, JSON.stringify(film, null, 2) + "\n");
console.log("film", film.total, "s");
