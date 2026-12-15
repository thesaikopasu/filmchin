import { createSHA256 } from "hash-wasm";

interface ChallengeMessage {
  token: string;
  difficulty: number;
}

function leadingZeroBits(bytes: Uint8Array): number {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    bits += Math.clz32(byte) - 24;
    break;
  }
  return bits;
}

self.onmessage = async (event: MessageEvent<ChallengeMessage>) => {
  const { token, difficulty } = event.data;
  try {
    const hasher = await createSHA256();
    let nonce = Math.floor(Math.random() * 1_000_000_000);
    let attempts = 0;
    while (true) {
      hasher.init();
      hasher.update(`${token}:${nonce}`);
      const digest = hasher.digest("binary");
      attempts += 1;
      if (leadingZeroBits(digest) >= difficulty) {
        self.postMessage({ type: "solved", solution: String(nonce), attempts });
        return;
      }
      nonce += 1;
      if (attempts % 16384 === 0) {
        self.postMessage({ type: "progress", attempts });
      }
    }
  } catch {
    self.postMessage({ type: "error" });
  }
};
