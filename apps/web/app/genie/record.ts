// Convert a short browser recording to 16 kHz mono PCM without keeping a file.
export async function transcribe(blob: Blob, language: string, signal: AbortSignal) {
  if (!blob.size) throw Error("empty");
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  if (audio.duration > 15) throw Error("long");
  const input = audio.getChannelData(0);
  if (input.length < 3200) throw Error("empty");
  const samples = new DataView(new ArrayBuffer(input.length * 2));
  for (let i = 0; i < input.length; i++)
    samples.setInt16(2 * i, Math.round(Math.max(-1, Math.min(1, input[i]!)) * 32767), true);
  const bytes = new Uint8Array(samples.buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const response = await fetch("/api/genie/dictation", {
    method: "POST",
    headers: { "content-type": "application/json", "x-craveos": "1" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    body: JSON.stringify({ language, pcm: btoa(binary) }),
  });
  if (!response.ok) throw Error(String(response.status));
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== "object" ||
    !("text" in data) ||
    typeof data.text !== "string" ||
    !data.text.trim()
  )
    throw Error("empty");
  return data.text;
}
