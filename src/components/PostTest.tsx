import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, Square } from 'lucide-react';
import { TestResults } from '../App';
import { XfyunIseClient, type IseSummary } from '../services/xfyunIse';
import { XfyunIatClient } from '../services/xfyunIat';
import { startMicCapture, type CaptureHandle } from '../services/audioCapture';

interface PostTestProps {
  onComplete: (results: TestResults, recordedText: string) => void;
  onBack: () => void;
}

export const PostTest: React.FC<PostTestProps> = ({ onComplete, onBack }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasRecording, setHasRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [mode, setMode] = useState<'ise' | 'iat'>('ise');
  const [connState, setConnState] = useState<'idle'|'connecting'|'open'|'closed'|'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const intervalRef = useRef<NodeJS.Timeout>();
  const iseRef = useRef<XfyunIseClient | null>(null);
  const iatRef = useRef<XfyunIatClient | null>(null);
  const capRef = useRef<CaptureHandle | null>(null);
  const lastIseSummaryRef = useRef<IseSummary | null>(null);

  // You can customize the post-test prompt here
  const postTestScript = `Please read the following paragraph aloud:

Climate change is one of the most pressing challenges of our time. It affects weather patterns, sea levels, and ecosystems around the world. By working together to reduce emissions and adopt sustainable practices, we can protect our planet for future generations.`;

  useEffect(() => {
    if (isRecording) {
      intervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRecording]);

  const clampPercent = (n?: number): number | undefined => {
    if (n === undefined || n === null || Number.isNaN(n)) return undefined;
    return Math.max(0, Math.min(100, Math.round(n)));
  };

  const handleStartRecording = async () => {
    setRecordingTime(0);
    setTranscript('');
    setHasRecording(false);
    setErrorMsg('');
    setConnState('connecting');

    if (mode === 'ise') {
      const client = new XfyunIseClient();
      iseRef.current = client;
      await client.start({
        referenceText: postTestScript,
        category: 'read_sentence',
        ent: 'en_vip',
        rst: 'xml',
        onResult: (summary) => {
          lastIseSummaryRef.current = summary;
          const words = summary?.details?.words?.map((w) => w.content).filter(Boolean) || [];
          if (words.length) setTranscript(words.join(' '));
        },
        onError: (err) => {
          console.error('[PostTest] ISE error:', err);
          setConnState('error');
          setErrorMsg('ISE connection error. Please retry.');
        },
        onOpen: () => setConnState('open'),
        onClose: () => setConnState('closed'),
      });
    } else {
      const client = new XfyunIatClient();
      iatRef.current = client;
      await client.start({
        onResult: (text, _isFinal) => {
          setTranscript((prev) => {
            const next = (prev + (prev && text ? ' ' : '') + text).trim();
            return next;
          });
        },
        onError: (err) => {
          console.error('[PostTest] IAT error:', err);
          setConnState('error');
          setErrorMsg('IAT connection error. Please retry.');
        },
        params: { language: 'en_us' },
        onOpen: () => setConnState('open'),
        onClose: () => setConnState('closed'),
      });
    }

    capRef.current = await startMicCapture((pcm) => {
      try {
        if (mode === 'ise') {
          iseRef.current?.sendAudio(pcm);
        } else {
          iatRef.current?.sendAudio(pcm);
        }
      } catch (e) {
        console.error('[PostTest] sendAudio failed', e);
      }
    });

    setIsRecording(true);
  };

  const handleStopRecording = async () => {
    setIsRecording(false);
    setHasRecording(true);

    try { capRef.current?.stop(); } catch {}
    capRef.current = null;
    if (mode === 'ise') {
      try { await iseRef.current?.stop(); } catch {}
      iseRef.current = null;
      setConnState('closed');

      const s = lastIseSummaryRef.current;
      const overall = clampPercent(s?.totalScore);
      const pronunciation = clampPercent(s?.accuracyScore);
      const pace = clampPercent(s?.fluencyScore);
      const clarity = clampPercent(s?.integrityScore ?? s?.rhythmScore);

      // Ensure we have API scores; if not, show error and stop here
      if (
        overall === undefined &&
        pronunciation === undefined &&
        pace === undefined &&
        clarity === undefined
      ) {
        setErrorMsg('No ISE scores received. Please make sure you read the provided text and try again.');
        return;
      }

      const results: TestResults = {
        pronunciation: pronunciation ?? 0,
        intonation: 0, // ISE does not provide explicit intonation; keep 0 or compute later
        pace: pace ?? 0,
        clarity: clarity ?? 0,
        overallScore: overall ?? 0,
        level:
          (overall ?? 0) >= 85
            ? 'Advanced Speaker'
            : (overall ?? 0) >= 70
            ? 'Intermediate Speaker'
            : 'Beginner Speaker',
        detectedIssues: [],
        tips: [],
        iseWords: (s?.details?.words || []).map((w) => ({ content: w.content, score: w.score })),
      };
      onComplete(results, transcript || postTestScript);
    } else {
      try { await iatRef.current?.stop(); } catch {}
      iatRef.current = null;
      setConnState('closed');
      // For IAT (ASR only), we map a baseline scoring using transcript length
      const words = (transcript || '').trim().split(/\s+/).filter(Boolean);
      const base = Math.min(95, Math.max(50, words.length * 3));
      const results: TestResults = {
        pronunciation: base,
        intonation: 70,
        pace: 70,
        clarity: 70,
        overallScore: base,
        level: base >= 85 ? 'Advanced Speaker' : base >= 70 ? 'Intermediate Speaker' : 'Beginner Speaker',
        detectedIssues: [],
        tips: [],
      };
      onComplete(results, transcript || postTestScript);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="flex items-center mb-6 pt-8">
          <button
            onClick={onBack}
            className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mr-4"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <h1 className="text-2xl font-bold text-white">POST TEST</h1>
        </div>

        {/* Instructions */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <h2 className="text-white font-semibold mb-2 flex items-center">
            <Mic className="w-5 h-5 mr-2" />
            Read the paragraph aloud:
          </h2>
        </div>

        {/* Mode Toggle */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-3 mb-4 flex items-center justify-center space-x-3">
          <button
            onClick={() => setMode('ise')}
            className={`px-3 py-1 rounded-xl text-sm ${mode === 'ise' ? 'bg-emerald-500 text-white' : 'bg-white/20 text-white/80'}`}
            disabled={isRecording || connState === 'connecting'}
          >
            Assessment (ISE)
          </button>
          <button
            onClick={() => setMode('iat')}
            className={`px-3 py-1 rounded-xl text-sm ${mode === 'iat' ? 'bg-emerald-500 text-white' : 'bg-white/20 text-white/80'}`}
            disabled={isRecording || connState === 'connecting'}
          >
            Transcription (IAT)
          </button>
          {/* Connection Status */}
          <div className="ml-3 text-xs text-white/80">
            {connState === 'connecting' && <span className="px-2 py-0.5 bg-yellow-500/70 rounded">Connecting…</span>}
            {connState === 'open' && <span className="px-2 py-0.5 bg-emerald-500/70 rounded">Connected</span>}
            {connState === 'closed' && hasRecording && <span className="px-2 py-0.5 bg-blue-500/70 rounded">Closed</span>}
            {connState === 'error' && <span className="px-2 py-0.5 bg-red-500/70 rounded">Error</span>}
          </div>
        </div>

        {/* Script Content */}
        <div className="bg-white/95 backdrop-blur-lg rounded-2xl p-6 mb-6 max-h-96 overflow-y-auto">
          <div className="text-gray-800 leading-relaxed space-y-4 text-sm">
            {postTestScript.split('\n\n').map((paragraph: string, index: number) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </div>

        {/* Recording Controls */}
        <div className="space-y-4">
          {/* Timer */}
          {isRecording && (
            <div className="text-center">
              <div className="text-white text-2xl font-mono font-bold">{formatTime(recordingTime)}</div>
              <div className="text-white/70 text-sm">Recording...</div>
            </div>
          )}

          {/* Main Recording Button */}
          <div className="flex justify-center">
            {!isRecording ? (
              <button
                onClick={handleStartRecording}
                disabled={hasRecording || connState === 'connecting'}
                className="w-20 h-20 bg-emerald-500 hover:bg-emerald-400 disabled:bg-gray-500 rounded-full flex items-center justify-center transition-colors shadow-lg"
              >
                <Mic className="w-10 h-10 text-white" />
              </button>
            ) : (
              <button
                onClick={handleStopRecording}
                className="w-20 h-20 bg-red-500 hover:bg-red-400 rounded-full flex items-center justify-center transition-colors shadow-lg"
              >
                <Square className="w-8 h-8 text-white" />
              </button>
            )}
          </div>

          {/* Live Transcript */}
          {(isRecording || hasRecording) && (
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-4 text-white/90 text-sm whitespace-pre-wrap">
              {transcript ? transcript : isRecording ? 'Listening...' : 'No transcript captured'}
            </div>
          )}

          {/* Error Toast */}
          {!!errorMsg && (
            <div className="fixed left-1/2 -translate-x-1/2 bottom-6 bg-red-600 text-white text-sm px-4 py-2 rounded-xl shadow-lg">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
