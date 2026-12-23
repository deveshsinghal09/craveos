import { execFileSync } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
const cwd = "apps/web/public/ember";
mkdirSync(cwd, { recursive: true });
function download(url, file) {
  if (!existsSync(cwd + "/" + file)) execFileSync("curl", ["-fsSL", url, "-o", file], { cwd });
}
const sources = [
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185835_f1253cbc-996a-490c-905d-677c6da14425.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185836_305ff7ff-0eaa-40a9-8ebd-80013923a8f3.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185838_789c527a-dfa7-4c0e-b4c7-0dfcd9f9d5cc.mp4",
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261212_185633_233ef90f-8e7e-4053-b048-5912caa9ab42.png&w=1920&q=85",
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261212_185641_f515eecd-aa12-4321-bd19-745355e006db.png&w=1920&q=85",
];
sources.forEach((url, i) =>
  download(url, ["a.mp4", "b.mp4", "c.mp4", "start.webp", "plate.webp"][i]),
);
for (const font of [
  "castoro-latin-400-normal",
  "castoro-latin-400-italic",
  "jost-latin-600-normal",
]) {
  const face = font.split("-")[0];
  download(
    "https://cdn.jsdelivr.net/npm/@fontsource/" + face + "/files/" + font + ".woff2",
    font + ".woff2",
  );
  download(
    "https://raw.githubusercontent.com/google/fonts/main/ofl/" + face + "/OFL.txt",
    face + ".LICENSE",
  );
}
for (const clip of ["a", "b", "c"]) {
  execFileSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-i",
      clip + ".mp4",
      "-vf",
      "scale=1440:810",
      "-frames:v",
      clip === "c" ? "83" : "106",
      "-c:v",
      "libwebp",
      "-f",
      "image2",
      "-start_number",
      "0",
      "-q:v",
      "87",
      clip + "%d.webp",
    ],
    { cwd },
  );
}
