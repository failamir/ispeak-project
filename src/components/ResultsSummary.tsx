import React from 'react';
import { ArrowLeft, AlertTriangle, Lightbulb, Award } from 'lucide-react';
import { TestResults } from '../App';

interface ResultsSummaryProps {
  results: TestResults;
  onViewReport: () => void;
  onBack: () => void;
}

export const ResultsSummary: React.FC<ResultsSummaryProps> = ({ results, onViewReport, onBack }) => {
  const getBadgeColor = (score: number) => {
    if (score >= 80) return 'from-emerald-400 to-green-500';
    if (score >= 70) return 'from-blue-400 to-cyan-500';
    if (score >= 60) return 'from-yellow-400 to-orange-500';
    return 'from-red-400 to-pink-500';
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="flex items-center mb-8 pt-8">
          <button 
            onClick={onBack}
            className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mr-4"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div className="text-center flex-1">
            <h1 className="text-2xl font-bold text-white">Your Performance</h1>
            <h2 className="text-xl font-bold text-white">Summary</h2>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <div className="space-y-6">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Pronunciation</span>
                <span className="text-white font-bold">{results.pronunciation}</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-yellow-400 to-yellow-500 h-3 rounded-full transition-all duration-1000"
                  style={{ width: `${results.pronunciation}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Intonation</span>
                <span className="text-white font-bold">{results.intonation}</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-blue-400 to-blue-500 h-3 rounded-full transition-all duration-1000"
                  style={{ width: `${results.intonation}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Pace</span>
                <span className="text-white font-bold">{results.pace}</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-emerald-400 to-emerald-500 h-3 rounded-full transition-all duration-1000"
                  style={{ width: `${results.pace}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Clarity</span>
                <span className="text-white font-bold">{results.clarity}</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-purple-400 to-purple-500 h-3 rounded-full transition-all duration-1000"
                  style={{ width: `${results.clarity}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Detected Issues */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <div className="flex items-center mb-4">
            <AlertTriangle className="w-5 h-5 text-orange-400 mr-2" />
            <h3 className="text-white font-semibold">Detected Issues</h3>
          </div>
          <ul className="space-y-2">
            {results.detectedIssues.map((issue, index) => (
              <li key={index} className="text-white/80 text-sm flex items-start">
                <span className="w-1.5 h-1.5 bg-orange-400 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                {issue}
              </li>
            ))}
          </ul>
        </div>

        {/* Tips Coach */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-8">
          <div className="flex items-center mb-4">
            <Lightbulb className="w-5 h-5 text-yellow-400 mr-2" />
            <h3 className="text-white font-semibold">Tips Coach</h3>
          </div>
          <ul className="space-y-2">
            {results.tips.map((tip, index) => (
              <li key={index} className="text-white/80 text-sm flex items-start">
                <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                {tip}
              </li>
            ))}
          </ul>
        </div>

        {/* Overall Score Badge */}
        <div className="text-center mb-6">
          <div className={`w-32 h-32 mx-auto bg-gradient-to-br ${getBadgeColor(results.overallScore)} rounded-full flex flex-col items-center justify-center mb-4 shadow-lg`}>
            <Award className="w-8 h-8 text-white mb-1" />
            <div className="text-2xl font-bold text-white">{results.overallScore}</div>
          </div>
          <div className="text-white font-semibold text-lg mb-1">Overall Score</div>
          <div className="text-cyan-300 font-medium">{results.level}</div>
        </div>

        {/* Action Button */}
        <div className="flex justify-center">
          <button
            onClick={onViewReport}
            className="bg-emerald-500 hover:bg-emerald-400 text-white px-12 py-4 rounded-2xl font-medium transition-colors text-lg"
          >
            Finish
          </button>
        </div>
      </div>
    </div>
  );
};