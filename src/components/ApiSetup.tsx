import React, { useState } from 'react';
import { Settings, Key, DollarSign, CheckCircle, ExternalLink } from 'lucide-react';
import { grammarApi } from '../services/grammarApi';

export const ApiSetup: React.FC = () => {
  const [selectedProvider, setSelectedProvider] = useState<'languagetool' | 'textgears' | 'grammarly'>('languagetool');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const pricingInfo = grammarApi.getPricingInfo();

  const handleSaveCredentials = () => {
    grammarApi.switchProvider(selectedProvider, apiKey, baseUrl);
    localStorage.setItem('grammar_api_provider', selectedProvider);
    localStorage.setItem('grammar_api_key', apiKey);
    if (baseUrl) {
      localStorage.setItem('grammar_api_url', baseUrl);
    }
  };

  const testConnection = async () => {
    setIsTestingConnection(true);
    try {
      await grammarApi.checkGrammar('This is a test sentence.');
      setConnectionStatus('success');
    } catch (error) {
      setConnectionStatus('error');
    } finally {
      setIsTestingConnection(false);
    }
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8">
          <div className="flex items-center mb-6">
            <Settings className="w-6 h-6 text-white mr-3" />
            <h1 className="text-2xl font-bold text-white">Grammar API Setup</h1>
          </div>

          {/* Provider Selection */}
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-4">Choose API Provider</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(pricingInfo).map(([key, info]) => (
                <div
                  key={key}
                  onClick={() => setSelectedProvider(key as any)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedProvider === key
                      ? 'border-cyan-400 bg-cyan-400/20'
                      : 'border-white/20 bg-white/10 hover:bg-white/20'
                  } ${info.recommended ? 'ring-2 ring-emerald-400' : ''}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-white font-medium">{info.name}</h3>
                    {info.recommended && (
                      <span className="text-xs bg-emerald-400 text-white px-2 py-1 rounded-full">
                        Recommended
                      </span>
                    )}
                  </div>
                  <div className="text-white/70 text-sm space-y-1">
                    <p><strong>Free:</strong> {info.free}</p>
                    <p><strong>Paid:</strong> {info.paid}</p>
                  </div>
                  <div className="mt-3">
                    {info.features.map((feature, index) => (
                      <span key={index} className="inline-block text-xs bg-white/20 text-white px-2 py-1 rounded-full mr-1 mb-1">
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* API Configuration */}
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-4">API Configuration</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-white/80 text-sm mb-2">
                  <Key className="w-4 h-4 inline mr-2" />
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Enter your ${pricingInfo[selectedProvider].name} API key`}
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              </div>

              {selectedProvider === 'languagetool' && (
                <div>
                  <label className="block text-white/80 text-sm mb-2">
                    Base URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.languagetool.org/v2"
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Setup Instructions */}
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-4">Setup Instructions</h2>
            <div className="bg-white/10 rounded-xl p-4">
              {selectedProvider === 'languagetool' && (
                <div className="text-white/80 text-sm space-y-2">
                  <p><strong>LanguageTool Setup:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-4">
                    <li>Visit <a href="https://languagetool.org/api" target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline inline-flex items-center">languagetool.org/api <ExternalLink className="w-3 h-3 ml-1" /></a></li>
                    <li>Sign up for a free account (20 requests/day)</li>
                    <li>Or subscribe for more requests ($4.90/month)</li>
                    <li>Copy your API key and paste it above</li>
                    <li>For self-hosted: Enter your custom base URL</li>
                  </ol>
                </div>
              )}

              {selectedProvider === 'textgears' && (
                <div className="text-white/80 text-sm space-y-2">
                  <p><strong>TextGears Setup:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-4">
                    <li>Visit <a href="https://textgears.com/api" target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline inline-flex items-center">textgears.com/api <ExternalLink className="w-3 h-3 ml-1" /></a></li>
                    <li>Sign up for a free account (100 requests/day)</li>
                    <li>Or subscribe for more requests ($9/month)</li>
                    <li>Get your API key from the dashboard</li>
                    <li>Paste the key above</li>
                  </ol>
                </div>
              )}

              {selectedProvider === 'grammarly' && (
                <div className="text-white/80 text-sm space-y-2">
                  <p><strong>Grammarly Business API:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-4">
                    <li>Contact Grammarly for business API access</li>
                    <li>No public API available for individual developers</li>
                    <li>Consider LanguageTool as an alternative</li>
                  </ol>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-4">
            <button
              onClick={handleSaveCredentials}
              disabled={!apiKey}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:bg-gray-500 text-white px-6 py-3 rounded-xl font-medium transition-colors"
            >
              Save Credentials
            </button>

            <button
              onClick={testConnection}
              disabled={!apiKey || isTestingConnection}
              className="bg-cyan-500 hover:bg-cyan-400 disabled:bg-gray-500 text-white px-6 py-3 rounded-xl font-medium transition-colors"
            >
              {isTestingConnection ? 'Testing...' : 'Test Connection'}
            </button>

            {connectionStatus === 'success' && (
              <div className="flex items-center text-emerald-400">
                <CheckCircle className="w-5 h-5 mr-2" />
                <span>Connection successful!</span>
              </div>
            )}

            {connectionStatus === 'error' && (
              <div className="flex items-center text-red-400">
                <span>Connection failed. Check your credentials.</span>
              </div>
            )}
          </div>

          {/* Cost Calculator */}
          <div className="mt-8 bg-white/10 rounded-xl p-4">
            <h3 className="text-white font-medium mb-3 flex items-center">
              <DollarSign className="w-4 h-4 mr-2" />
              Cost Calculator
            </h3>
            <div className="text-white/80 text-sm">
              <p><strong>LanguageTool (Recommended):</strong></p>
              <ul className="list-disc list-inside ml-4 space-y-1">
                <li>Free: 20 requests/day = 600 requests/month</li>
                <li>Basic: $4.90/month = 40,000 requests</li>
                <li>Cost per request: ~$0.0001225</li>
                <li>Perfect for small to medium applications</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};