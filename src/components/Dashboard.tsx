import React from 'react';
import { BookOpen, Play, Presentation, BarChart3, FileText, Mic, User, PenTool } from 'lucide-react';
import { AppScreen } from '../App';

interface DashboardProps {
  onNavigate: (screen: AppScreen) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const menuItems = [
    {
      id: 'instruction',
      title: 'INSTRUCTION',
      icon: BookOpen,
      description: 'Learn how to use the speaking test'
    },
    {
      id: 'pretest',
      title: 'PRE TEST',
      icon: Play,
      description: 'Assess your current speaking level'
    },
    {
      id: 'presentation',
      title: 'PRESENTATION WITH LECTURE',
      icon: Presentation,
      description: 'Practice with guided presentations'
    },
    {
      id: 'posttest',
      title: 'POST TEST',
      icon: BarChart3,
      description: 'Evaluate your improvement'
    },
    {
      id: 'rubric',
      title: 'SPEAKING RUBRIC',
      icon: FileText,
      description: 'View assessment criteria'
    },
    {
      id: 'grammar',
      title: 'GRAMMAR TEST',
      icon: PenTool,
      description: 'Check grammar and writing style'
    }
  ];

  const handleStartSpeaking = () => {
    onNavigate('speaking');
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-8 pt-8">
          <div className="w-16 h-16 mx-auto mb-4 bg-white/20 rounded-full flex items-center justify-center">
            <Mic className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">I-SPEAK</h1>
          <p className="text-white/80 text-sm">English Speaking Practice Platform</p>
        </div>

        {/* Profile Card */}
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 mb-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-red-500 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-white mb-1">Practice Public Speaking</h2>
              <h3 className="text-xl font-bold text-white">Anytime</h3>
              <p className="text-white/70 text-sm mt-2">
                Learn pronunciation techniques, 
                get real-time feedback, and 
                improve your English fluency
              </p>
            </div>
            <button 
              onClick={handleStartSpeaking}
              className="bg-cyan-400 hover:bg-cyan-300 text-white px-4 py-2 rounded-xl font-medium transition-colors"
            >
              I-Speak
            </button>
          </div>
        </div>

        {/* Menu Items */}
        <div className="space-y-3">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id as AppScreen)}
                className="w-full bg-white/10 backdrop-blur-lg hover:bg-white/20 rounded-2xl p-4 transition-all duration-200 transform hover:scale-[1.02]"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <IconComponent className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-white font-semibold text-lg">{item.title}</h3>
                    <p className="text-white/70 text-sm">{item.description}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Navigation */}
        <div className="flex justify-center space-x-4 mt-8 pt-6">
          <button className="bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-3 rounded-2xl font-medium transition-colors">
            EN | English
          </button>
          <button className="bg-cyan-500 hover:bg-cyan-400 text-white px-6 py-3 rounded-2xl font-medium transition-colors">
            Profile
          </button>
        </div>
      </div>
    </div>
  );
};