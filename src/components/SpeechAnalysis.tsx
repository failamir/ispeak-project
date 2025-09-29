import React, { useState } from 'react';
import { ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import { TestResults } from '../App';

interface SpeechAnalysisProps {
  results: TestResults;
  recordedText: string;
  onNext: () => void;
  onBack: () => void;
}

export const SpeechAnalysis: React.FC<SpeechAnalysisProps> = ({ results, recordedText, onNext, onBack }) => {
  const [selectedIssue, setSelectedIssue] = useState<number | null>(null);

  // Build a quick lookup from results.iseWords for styling and details
  const iseWordScores = (results.iseWords || []).map(w => ({ content: (w.content || '').toLowerCase(), score: w.score }));
  const normalize = (s: string) => s.replace(/[^a-zA-Z']/g, '').toLowerCase();
  const envThreshold = Number(import.meta.env.VITE_ISE_WORD_THRESHOLD);
  const threshold = Number.isFinite(envThreshold) ? envThreshold : 60; // highlight words scoring below this

  const tokens = recordedText.split(/(\s+)/); // keep spaces as tokens to preserve spacing
  const highlightedText = tokens.map((tok, index) => {
    if (/^\s+$/.test(tok)) {
      return <span key={index}>{tok}</span>;
    }
    const base = normalize(tok);
    if (!base) return <span key={index}>{tok}</span>;
    // Find matching ISE word score (first match)
    const match = iseWordScores.find(w => w.content === base);
    const score = match?.score ?? undefined;
    const bad = typeof score === 'number' && score < threshold;
    const className = bad
      ? 'bg-red-200 text-red-800 cursor-pointer hover:bg-red-300 rounded px-0.5'
      : 'cursor-default';
    return (
      <span
        key={index}
        className={className}
        onClick={() => bad ? setSelectedIssue(index) : null}
      >
        {tok}
      </span>
    );
  });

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
          <div>
            <h1 className="text-2xl font-bold text-white">SPEECH ANALYSIS</h1>
            <p className="text-white/70 text-sm">Pronunciation, intonation, pace and clarity detection</p>
          </div>
        </div>

        {/* Accuracy Score */}
        <div className="text-center mb-6">
          <div className="text-3xl font-bold text-white mb-2">Accuracy</div>
          <div className="text-4xl font-bold text-emerald-400">{results.overallScore}%</div>
          <p className="text-white/70 text-sm mt-2">Tap on highlighted words for details</p>
        </div>

        {/* Text Analysis */}
        <div className="bg-white/95 backdrop-blur-lg rounded-2xl p-6 mb-6 max-h-64 overflow-y-auto">
          <div className="text-gray-800 leading-relaxed text-sm">
            {highlightedText}
          </div>
          
          {selectedIssue !== null && (() => {
          const tok = tokens[selectedIssue] || '';
          const base = normalize(tok);
          const match = iseWordScores.find(w => w.content === base);
          const score = match?.score ?? undefined;
          if (typeof score !== 'number') return null;
          return (
            <div className="mt-4 p-3 bg-red-50 rounded-xl border border-red-200">
              <div className="flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5" />
                <div>
                  <div className="text-red-800 font-medium text-sm">Pronunciation Issue</div>
                  <div className="text-red-600 text-xs">
                    "{tok}" scored {Math.round(score)}. Focus on clearer articulation and stress.
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
        </div>

        {/* Performance Metrics */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-white font-medium">Pronunciation</span>
              <span className="text-white font-bold">{results.pronunciation}%</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div 
                className="bg-yellow-400 h-2 rounded-full transition-all duration-1000"
                style={{ width: `${results.pronunciation}%` }}
              ></div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-white font-medium">Intonation</span>
              <span className="text-white font-bold">{results.intonation}%</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div 
                className="bg-blue-400 h-2 rounded-full transition-all duration-1000"
                style={{ width: `${results.intonation}%` }}
              ></div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-white font-medium">Pace</span>
              <span className="text-white font-bold">{results.pace}%</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div 
                className="bg-emerald-400 h-2 rounded-full transition-all duration-1000"
                style={{ width: `${results.pace}%` }}
              ></div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-white font-medium">Clarity</span>
              <span className="text-white font-bold">{results.clarity}%</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div 
                className="bg-purple-400 h-2 rounded-full transition-all duration-1000"
                style={{ width: `${results.clarity}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-center">
          <button
            onClick={onNext}
            className="bg-emerald-500 hover:bg-emerald-400 text-white px-12 py-4 rounded-2xl font-medium transition-colors text-lg"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};