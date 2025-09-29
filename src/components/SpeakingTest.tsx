import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Mic, Square } from 'lucide-react';
import { TestResults } from '../App';

interface SpeakingTestProps {
  onComplete: (results: TestResults, recordedText: string) => void;
  onBack: () => void;
}
export const SpeakingTest: React.FC<SpeakingTestProps> = ({ onComplete, onBack }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [hasRecording, setHasRecording] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const presentationScript = `Hello everyone,

My name is Sarah and I'm a student of English Education study program at English Department.

Today, I'd like to talk to you about the importance of pronunciation in EFL classrooms, specifically how we can use code switching as a practical technique to bridge the gap between L1 and L2.

In my classroom-based project, I found 30 answer key main activities.

What are the most effective techniques for teaching pronunciation in EFL learners?

I conducted a 6-week intervention in a high school English class. The students participated in weekly pronunciation drills and used the Lingua app to practice between classes. After four weeks, the students reported increased speaking confidence and short speeches and received feedback from peers. After four weeks, the students reported increased speaking confidence and their fluency improved by 25% based on pre and post assessments of stress and intonation. Their feedback was especially effective for encouraging self-correction. One student said "Finally feel free! I found about 5 topics when I spoke English. It helps me for my mistakes." In conclusion, pronunciation training is not just about sound. It's about helping learners understand and express themselves clearly.

Thank you for your attention.`;

  useEffect(() => {
    if (isRecording) {
      intervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000) as unknown as NodeJS.Timeout;
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRecording]);

  const handleStartRecording = () => {
    setIsRecording(true);
    setRecordingTime(0);
  };

  const handleStopRecording = () => {
    setIsRecording(false);
    setHasRecording(true);
    setTimeout(() => {
      const mockResults: TestResults = {
        pronunciation: 75,
        intonation: 70,
        pace: 65,
        clarity: 70,
        overallScore: 70,
        level: 'Intermediate Speaker',
        detectedIssues: [
          'Word stress not accurate',
          'Mispronounced: "technique"',
          'Intonation too flat in places'
        ],
        tips: [
          'Try pausing between key ideas',
          'Focus on stress patterns',
          'Practice rising intonation for questions'
        ]
      };
      onComplete(mockResults, presentationScript);
    }, 1500);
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
          <button onClick={onBack} className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mr-4">
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <h1 className="text-2xl font-bold text-white">I-SPEAK</h1>
        </div>

        {/* Instructions */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <h2 className="text-white font-semibold mb-2 flex items-center">
            <Mic className="w-5 h-5 mr-2" />
            Read a presentation script:
          </h2>
        </div>

        {/* Script Content */}
        <div className="bg-white/95 backdrop-blur-lg rounded-2xl p-6 mb-6 max-h-96 overflow-y-auto">
          <div className="text-gray-800 leading-relaxed space-y-4 text-sm">
            {presentationScript.split('\n\n').map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </div>

        {/* Recording Controls */}
        <div className="space-y-4">
          {isRecording && (
            <div className="text-center">
              <div className="text-white text-2xl font-mono font-bold">{formatTime(recordingTime)}</div>
              <div className="text-white/70 text-sm">Recording...</div>
            </div>
          )}

          <div className="flex justify-center">
            {!isRecording ? (
              <button
                onClick={handleStartRecording}
                disabled={hasRecording}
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
        </div>
      </div>
    </div>
  );
};