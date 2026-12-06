/** No microphone to use: none plugged in, or the page isn't on https (mediaDevices is missing). */
export class NoMicError extends Error {
  constructor(message = "mediaDevices unavailable") {
    super(message);
    this.name = "NoMicError";
  }
}

/** Asks for the mic once; the permission stays for later Fish / Web Speech use. */
export async function checkMicrophone(): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new NoMicError();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getTracks()) track.stop();
}
