/*
  Audio capture utility: getUserMedia + WebAudio ScriptProcessor
  - Captures mono Float32 samples
  - Resamples to 16k using linear interpolation
  - Converts to 16-bit PCM little-endian
  - Feeds chunks to provided sink(ArrayBuffer)
*/

export interface CaptureHandle {
  stop: () => void;
}

export async function startMicCapture(
  onPcmChunk: (buffer: ArrayBuffer) => void,
  options: { targetSampleRate?: number; chunkMs?: number } = {}
): Promise<CaptureHandle> {
  const targetRate = options.targetSampleRate || 16000;
  // const chunkMs = options.chunkMs || 40; // optional pacing hint (unused)

  const stream = await navigator.mediaDevices.getUserMedia({ audio: {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  }});

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(stream);

  // ScriptProcessorNode buffer size: choose power of two; 4096 is a safe default
  const bufferSize = 4096;
  const processor = audioCtx.createScriptProcessor(bufferSize, 1, 1);

  const inputRate = audioCtx.sampleRate; // typically 44100 or 48000
  const ratio = inputRate / targetRate;

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0); // Float32 [-1,1]

    // Resample to targetRate using simple linear interpolation
    const outputLength = Math.floor(input.length / ratio);
    const output = new Float32Array(outputLength);

    for (let i = 0; i < outputLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[idx] || 0;
      const s1 = input[idx + 1] || s0;
      output[i] = s0 + (s1 - s0) * frac;
    }

    // Convert Float32 [-1,1] to Int16 LE
    const pcm = new Int16Array(output.length);
    for (let i = 0; i < output.length; i++) {
      let s = Math.max(-1, Math.min(1, output[i]));
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    onPcmChunk(pcm.buffer);
  };

  source.connect(processor);
  processor.connect(audioCtx.destination);

  return {
    stop: () => {
      try { processor.disconnect(); } catch {}
      try { source.disconnect(); } catch {}
      try { audioCtx.close(); } catch {}
      for (const track of stream.getTracks()) track.stop();
    }
  };
}
