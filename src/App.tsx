import React, { useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { SpeakingTest } from './components/SpeakingTest';
import { SpeechAnalysis } from './components/SpeechAnalysis';
import { ResultsSummary } from './components/ResultsSummary';
import { DetailedReport } from './components/DetailedReport';
import { PostTest } from './components/PostTest';
import { PreTest } from './components/PreTest';
import { GrammarTest } from './components/GrammarTest';
import { GrammarCheckResult } from './services/grammarApi';

export type AppScreen = 'dashboard' | 'instruction' | 'pretest' | 'presentation' | 'posttest' | 'rubric' | 'speaking' | 'analysis' | 'summary' | 'report' | 'grammar';

export interface TestResults {
  pronunciation: number;
  intonation: number;
  pace: number;
  clarity: number;
  overallScore: number;
  level: string;
  detectedIssues: string[];
  tips: string[];
  iseWords?: Array<{ content: string; score?: number }>; // optional ISE per-word details
}

function App() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('dashboard');
  const [testResults, setTestResults] = useState<TestResults | null>(null);
  const [recordedText, setRecordedText] = useState<string>('');
  const [grammarResults, setGrammarResults] = useState<GrammarCheckResult | null>(null);

  const handleScreenChange = (screen: AppScreen) => {
    setCurrentScreen(screen);
  };

  const handleTestComplete = (results: TestResults, text: string) => {
    setTestResults(results);
    setRecordedText(text);
    setCurrentScreen('analysis');
  };

  const handleGrammarComplete = (results: GrammarCheckResult) => {
    setGrammarResults(results);
  };
  const renderCurrentScreen = () => {
    switch (currentScreen) {
      case 'dashboard':
        return <Dashboard onNavigate={handleScreenChange} />;
      case 'speaking':
        return <SpeakingTest onComplete={handleTestComplete} onBack={() => setCurrentScreen('dashboard')} />;
      case 'pretest':
        return <PreTest onComplete={handleTestComplete} onBack={() => setCurrentScreen('dashboard')} />;
      case 'posttest':
        return <PostTest onComplete={handleTestComplete} onBack={() => setCurrentScreen('dashboard')} />;
      case 'analysis':
        return <SpeechAnalysis 
          results={testResults!} 
          recordedText={recordedText}
          onNext={() => setCurrentScreen('summary')} 
          onBack={() => setCurrentScreen('speaking')}
        />;
      case 'summary':
        return <ResultsSummary 
          results={testResults!}
          onViewReport={() => setCurrentScreen('report')}
          onBack={() => setCurrentScreen('analysis')}
        />;
      case 'report':
        return <DetailedReport 
          results={testResults!}
          onBack={() => setCurrentScreen('summary')}
          onHome={() => setCurrentScreen('dashboard')}
        />;
      case 'grammar':
        return <GrammarTest 
          onBack={() => setCurrentScreen('dashboard')}
          onComplete={handleGrammarComplete}
        />;
      default:
        return <Dashboard onNavigate={handleScreenChange} />;
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,rgba(0,198,255,1)_0%,rgba(108,0,255,1)_100%)]">
      {renderCurrentScreen()}
    </div>
  );
}

export default App;