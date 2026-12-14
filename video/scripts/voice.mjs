// Voices each narration line with edge-tts (Microsoft neural voices, no key needed)
// into capture/out/audio/voice-XX.mp3, then prints each line's length and checks
// it ends before the next line starts. --only=03,07 re-voices just those lines.
//   EDGE_TTS=path/to/edge-tts node scripts/voice.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const narrationFile = join(root, "src", "narration.json");
const narration = JSON.parse(readFileSync(narrationFile, "utf8"));
const { voice, rate, lines } = narration;
const out = join(root, "capture", "out", "audio");
mkdirSync(out, { recursive: true });
const tts = process.env.EDGE_TTS || "edge-tts";
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");

const length = (file) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

lines.forEach((line, i) => {
  const raw = join(out, `voice-${line.id}.raw.mp3`);
  const file = join(out, `voice-${line.id}.mp3`);
  if (!only || only.includes(line.id)) {
    for (let attempt = 1; ; attempt++) {
      try {
        execFileSync(tts, ["--voice", voice, `--rate=${rate}`, "--text", line.text, "--write-media", raw], { stdio: ["ignore", "ignore", "pipe"], timeout: 45000 });
        break;
      } catch (e) {
        if (attempt === 4) throw e;
        execFileSync(process.execPath, ["-e", "setTimeout(()=>{},2000)"]);
      }
    }
  }
  // Level every line the same, loud enough to sit over the music.
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-af", "loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "48000", "-b:a", "192k", file]);
  const d = length(file);
  line.dur = Math.round(d * 100) / 100;
  const next = lines[i + 1]?.at ?? 90;
  const end = line.at + d;
  console.log(`${line.id}  ${line.at.toFixed(1)}s  ${d.toFixed(2)}s  ends ${end.toFixed(2)}s${end > next - 0.2 ? `  OVERLAPS next at ${next}` : ""}`);
});

// Each line's length drives the music ducking in Root.tsx.
writeFileSync(narrationFile, JSON.stringify(narration, null, 2) + "\n");
