import React from 'react';
import { Download, Home, Award, BarChart3 } from 'lucide-react';
import { TestResults } from '../App';

interface DetailedReportProps {
  results: TestResults;
  onBack: () => void;
  onHome: () => void;
}

export const DetailedReport: React.FC<DetailedReportProps> = ({ results, onBack, onHome }) => {
  const performanceData = [
    {
      aspect: 'Pronunciation',
      score: results.pronunciation,
      feedback: 'Good articulation of most sounds. Focus on word stress patterns for improvement.'
    },
    {
      aspect: 'Intonation',
      score: results.intonation,
      feedback: 'Natural rising and falling patterns. Work on question intonation.'
    },
    {
      aspect: 'Pace',
      score: results.pace,
      feedback: 'Speaking speed is appropriate. Consider adding strategic pauses for emphasis.'
    },
    {
      aspect: 'Clarity',
      score: results.clarity,
      feedback: 'Clear enunciation overall. Some consonant clusters need attention.'
    }
  ];

  const getBadgeColor = (score: number) => {
    if (score >= 80) return 'from-emerald-400 to-green-500';
    if (score >= 70) return 'from-blue-400 to-cyan-500';
    if (score >= 60) return 'from-yellow-400 to-orange-500';
    return 'from-red-400 to-pink-500';
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 70) return 'text-blue-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm p-8 mb-6">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Pre Test Results Report</h1>
            <div className="flex items-center justify-center space-x-4 text-sm text-gray-600">
              <span>Date: {new Date().toLocaleDateString()}</span>
              <span>•</span>
              <span>Duration: 3:45</span>
            </div>
          </div>

          {/* Performance Summary Table */}
          <div className="mb-8">
            <h3 className="font-semibold text-gray-900 mb-4">Performance Summary</h3>
            <div className="overflow-hidden border border-gray-200 rounded-lg">
              <table className="w-full">
                <thead className="bg-cyan-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Aspect</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Score</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">Feedback</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {performanceData.map((item, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.aspect}</td>
                      <td className={`px-4 py-3 text-sm font-bold ${getScoreColor(item.score)}`}>{item.score}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{item.feedback}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detected Issues */}
          <div className="mb-8">
            <h3 className="font-semibold text-gray-900 mb-4">Detected Issues</h3>
            <ul className="space-y-2">
              {results.detectedIssues.map((issue, index) => (
                <li key={index} className="flex items-start text-sm text-gray-600">
                  <span className="w-1.5 h-1.5 bg-red-400 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                  {issue}
                </li>
              ))}
            </ul>
          </div>

          {/* Tips Coach */}
          <div className="mb-8">
            <h3 className="font-semibold text-gray-900 mb-4">Tips Coach</h3>
            <p className="text-sm text-gray-600 mb-3">Try pausing between key ideas to create emphasis and message.</p>
            <ul className="space-y-2">
              {results.tips.map((tip, index) => (
                <li key={index} className="flex items-start text-sm text-gray-600">
                  <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full mt-2 mr-3 flex-shrink-0"></span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>

          {/* Overall Score */}
          <div className="text-center">
            <div className={`w-24 h-24 mx-auto bg-gradient-to-br ${getBadgeColor(results.overallScore)} rounded-full flex flex-col items-center justify-center mb-4 shadow-lg`}>
              <Award className="w-6 h-6 text-white mb-1" />
              <div className="text-xl font-bold text-white">{results.overallScore}</div>
            </div>
            <div className="text-lg font-semibold text-gray-900 mb-1">Overall Score</div>
            <div className="text-blue-600 font-medium text-lg">{results.level}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col space-y-3">
          <button className="w-full bg-cyan-500 hover:bg-cyan-400 text-white py-4 rounded-2xl font-medium transition-colors flex items-center justify-center space-x-2">
            <Download className="w-5 h-5" />
            <span>Download report</span>
          </button>
          
          <div className="flex space-x-3">
            <button 
              onClick={onBack}
              className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-2xl font-medium transition-colors"
            >
              Back
            </button>
            <button 
              onClick={onHome}
              className="flex-1 bg-blue-500 hover:bg-blue-400 text-white py-3 rounded-2xl font-medium transition-colors flex items-center justify-center space-x-2"
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};