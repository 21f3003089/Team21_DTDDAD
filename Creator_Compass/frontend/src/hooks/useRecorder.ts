import { useRef, useState } from "react";

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read recording"));
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

export function useRecorder(onComplete: (data: string) => Promise<void>) {
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);

  async function toggle() {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks.current = [];
    recorder.current = new MediaRecorder(stream);
    recorder.current.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
    recorder.current.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks.current, { type: recorder.current?.mimeType || "audio/webm" });
      await onComplete(await toDataUrl(blob));
    };
    recorder.current.start();
    setRecording(true);
  }

  return { recording, toggle };
}
