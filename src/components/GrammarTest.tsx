import React, { useState, useRef } from 'react';
import { ArrowLeft, FileText, CheckCircle, AlertCircle, Clock, Award } from 'lucide-react';
import { grammarApi, GrammarCheckResult, GrammarError } from '../services/grammarApi';

interface GrammarTestProps {
  onBack: () => void;
  onComplete: (results: GrammarCheckResult) => void;
}

export const GrammarTest: React.FC<GrammarTestProps> = ({ onBack, onComplete }) => {
  const [text, setText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState<GrammarCheckResult | null>(null);
  const [selectedError, setSelectedError] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const sampleText = `My name is Sarah and I'm a student of English Education study program at English Department. Today, I'd like to talk to you about the importance of pronunciation in EFL classrooms, specifically how we can use code switching as a practical technique to bridge the gap between L1 and L2. In my classroom-based project, I found 30 answer key main activities. What are the most effective techniques for teaching pronunciation in EFL learners?`;

  const handleAnalyze = async () => {
    if (!text.trim()) return;

    setIsAnalyzing(true);
    try {
      const result = await grammarApi.checkGrammar(text);
      setResults(result);
      onComplete(result);
    } catch (error) {
      console.error('Grammar analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleErrorClick = (errorIndex: number, error: GrammarError) => {
    setSelectedError(errorIndex);
    
    // Highlight the error in the textarea
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(error.offset, error.offset + error.length);
    }
  };

  const applySuggestion = (error: GrammarError, suggestion: string) => {
    const newText = text.substring(0, error.offset) + suggestion + text.substring(error.offset + error.length);
    setText(newText);
    setSelectedError(null);
  };

  const getErrorColor = (severity: string) => {
    switch (severity) {
      case 'error': return 'text-red-600 bg-red-50 border-red-200';
      case 'warning': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default: return 'text-blue-600 bg-blue-50 border-blue-200';
    }
  };

  const highlightText = (text: string, errors: GrammarError[]) => {
    if (!errors.length) return text;

    let highlightedText = text;
    let offset = 0;

    errors.forEach((error, index) => {
      const start = error.offset + offset;
      const end = start + error.length;
      const errorClass = error.severity === 'error' ? 'bg-red-200 cursor-pointer hover:bg-red-300' : 
                        error.severity === 'warning' ? 'bg-yellow-200 cursor-pointer hover:bg-yellow-300' : 
                        'bg-blue-200 cursor-pointer hover:bg-blue-300';
      
      const before = highlightedText.substring(0, start);
      const errorText = highlightedText.substring(start, end);
      const after = highlightedText.substring(end);
      
      const highlighted = `<span class="${errorClass}" data-error-index="${index}">${errorText}</span>`;
      highlightedText = before + highlighted + after;
      offset += highlighted.length - errorText.length;
    });

    return highlightedText;
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center mb-6 pt-8">
          <button 
            onClick={onBack}
            className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mr-4"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">GRAMMAR TEST</h1>
            <p className="text-white/70 text-sm">Check your grammar, spelling, and writing style</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Text Input Section */}
          <div className="space-y-4">
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold flex items-center">
                  <FileText className="w-5 h-5 mr-2" />
                  Enter your text:
                </h2>
                <button
                  onClick={() => setText(sampleText)}
                  className="text-cyan-300 hover:text-cyan-200 text-sm underline"
                >
                  Use sample text
                </button>
              </div>
              
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type or paste your text here for grammar analysis..."
                className="w-full h-64 bg-white/90 rounded-xl p-4 text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              
              <div className="flex items-center justify-between mt-4">
                <div className="text-white/70 text-sm">
                  {text.length} characters • {text.split(' ').filter(w => w.length > 0).length} words
                </div>
                <button
                  onClick={handleAnalyze}
                  disabled={!text.trim() || isAnalyzing}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:bg-gray-500 text-white px-6 py-2 rounded-xl font-medium transition-colors"
                >
                  {isAnalyzing ? 'Analyzing...' : 'Analyze Grammar'}
                </button>
              </div>
            </div>

            {/* API Info */}
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-4">
              <h3 className="text-white font-medium mb-2">API Information</h3>
              <div className="text-white/70 text-sm space-y-1">
                <p>• Using LanguageTool API (most affordable)</p>
                <p>• Free tier: 20 requests/day</p>
                <p>• Paid: $4.90/month for 40,000 requests</p>
                <p>• Supports 25+ languages</p>
              </div>
            </div>
          </div>

          {/* Results Section */}
          <div className="space-y-4">
            {isAnalyzing && (
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                <div className="text-center">
                  <div className="animate-spin w-8 h-8 border-2 border-white/30 border-t-white rounded-full mx-auto mb-4"></div>
                  <p className="text-white">Analyzing your text...</p>
                </div>
              </div>
            )}

            {results && (
              <>
                {/* Score Summary */}
                <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                  <div className="text-center mb-4">
                    <div className="w-20 h-20 mx-auto bg-gradient-to-br from-emerald-400 to-green-500 rounded-full flex items-center justify-center mb-3">
                      <Award className="w-8 h-8 text-white" />
                    </div>
                    <div className="text-2xl font-bold text-white">{results.score}</div>
                    <div className="text-cyan-300 font-medium">{results.level}</div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>
                      <div className="text-white/70 text-sm">Errors Found</div>
                      <div className="text-xl font-bold text-white">{results.totalErrors}</div>
                    </div>
                    <div>
                      <div className="text-white/70 text-sm">Processing Time</div>
                      <div className="text-xl font-bold text-white">{results.processingTime}ms</div>
                    </div>
                  </div>
                </div>

                {/* Errors List */}
                {results.errors.length > 0 && (
                  <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                    <h3 className="text-white font-semibold mb-4 flex items-center">
                      <AlertCircle className="w-5 h-5 mr-2" />
                      Grammar Issues ({results.errors.length})
                    </h3>
                    
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {results.errors.map((error, index) => (
                        <div
                          key={index}
                          onClick={() => handleErrorClick(index, error)}
                          className={`p-4 rounded-xl border cursor-pointer transition-all ${getErrorColor(error.severity)} ${
                            selectedError === index ? 'ring-2 ring-white/50' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="font-medium text-sm">{error.shortMessage}</div>
                            <div className="text-xs px-2 py-1 bg-white/20 rounded-full">
                              {error.severity}
                            </div>
                          </div>
                          
                          <p className="text-sm mb-3">{error.message}</p>
                          
                          {error.suggestions.length > 0 && (
                            <div>
                              <div className="text-xs font-medium mb-2">Suggestions:</div>
                              <div className="flex flex-wrap gap-2">
                                {error.suggestions.map((suggestion, suggestionIndex) => (
                                  <button
                                    key={suggestionIndex}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      applySuggestion(error, suggestion);
                                    }}
                                    className="text-xs px-3 py-1 bg-white/30 hover:bg-white/40 rounded-full transition-colors"
                                  >
                                    {suggestion}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {results.errors.length === 0 && (
                  <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
                    <div className="text-center">
                      <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                      <h3 className="text-white font-semibold mb-2">Excellent!</h3>
                      <p className="text-white/70">No grammar errors found in your text.</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};