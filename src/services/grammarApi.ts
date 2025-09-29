// Grammar API Service
// Supports multiple providers: LanguageTool, TextGears, Grammarly

export interface GrammarError {
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  category: string;
  ruleId: string;
  severity: 'error' | 'warning' | 'info';
  suggestions: string[];
  context: {
    text: string;
    offset: number;
    length: number;
  };
}

export interface GrammarCheckResult {
  errors: GrammarError[];
  totalErrors: number;
  score: number; // 0-100
  level: string;
  processingTime: number;
}

class GrammarApiService {
  private apiKey: string;
  private baseUrl: string;
  private provider: 'languagetool' | 'textgears' | 'grammarly';

  constructor() {
    // Default to LanguageTool (most affordable)
    this.apiKey = import.meta.env.VITE_LANGUAGETOOL_API_KEY || '';
    this.baseUrl = import.meta.env.VITE_LANGUAGETOOL_BASE_URL || 'https://api.languagetool.org/v2';
    this.provider = 'languagetool';
  }

  async checkGrammar(text: string, language: string = 'en-US'): Promise<GrammarCheckResult> {
    const startTime = Date.now();
    
    try {
      switch (this.provider) {
        case 'languagetool':
          return await this.checkWithLanguageTool(text, language, startTime);
        case 'textgears':
          return await this.checkWithTextGears(text, language, startTime);
        case 'grammarly':
          return await this.checkWithGrammarly(text, language, startTime);
        default:
          throw new Error('Unsupported grammar API provider');
      }
    } catch (error) {
      console.error('Grammar check failed:', error);
      // Return mock data if API fails
      return this.getMockGrammarResult(text, startTime);
    }
  }

  private async checkWithLanguageTool(text: string, language: string, startTime: number): Promise<GrammarCheckResult> {
    const formData = new FormData();
    formData.append('text', text);
    formData.append('language', language);
    
    // Add API key if available
    if (this.apiKey) {
      formData.append('username', this.apiKey);
    }

    const response = await fetch(`${this.baseUrl}/check`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`LanguageTool API error: ${response.status}`);
    }

    const data = await response.json();
    return this.parseLanguageToolResponse(data, text, startTime);
  }

  private async checkWithTextGears(text: string, language: string, startTime: number): Promise<GrammarCheckResult> {
    const response = await fetch('https://api.textgears.com/grammar', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        text: text,
        language: language.split('-')[0], // TextGears uses 'en' not 'en-US'
        key: this.apiKey,
      }),
    });

    if (!response.ok) {
      throw new Error(`TextGears API error: ${response.status}`);
    }

    const data = await response.json();
    return this.parseTextGearsResponse(data, text, startTime);
  }

  private async checkWithGrammarly(text: string, language: string, startTime: number): Promise<GrammarCheckResult> {
    // Note: Grammarly doesn't have a public API, this is a placeholder
    // You would need to use their business API or SDK
    throw new Error('Grammarly API integration requires business license');
  }

  private parseLanguageToolResponse(data: any, originalText: string, startTime: number): GrammarCheckResult {
    const errors: GrammarError[] = data.matches.map((match: any) => ({
      message: match.message,
      shortMessage: match.shortMessage || match.message,
      offset: match.offset,
      length: match.length,
      category: match.rule.category.name,
      ruleId: match.rule.id,
      severity: this.mapSeverity(match.rule.category.name),
      suggestions: match.replacements.map((r: any) => r.value).slice(0, 3),
      context: {
        text: match.context.text,
        offset: match.context.offset,
        length: match.context.length,
      },
    }));

    const totalErrors = errors.length;
    const score = Math.max(0, 100 - (totalErrors * 5)); // Deduct 5 points per error
    const level = this.getGrammarLevel(score);

    return {
      errors,
      totalErrors,
      score,
      level,
      processingTime: Date.now() - startTime,
    };
  }

  private parseTextGearsResponse(data: any, originalText: string, startTime: number): GrammarCheckResult {
    const errors: GrammarError[] = data.response.errors.map((error: any) => ({
      message: error.description,
      shortMessage: error.description,
      offset: error.offset,
      length: error.length,
      category: error.type,
      ruleId: error.id,
      severity: 'error' as const,
      suggestions: error.better || [],
      context: {
        text: originalText.substring(Math.max(0, error.offset - 20), error.offset + error.length + 20),
        offset: Math.max(0, error.offset - 20),
        length: error.length,
      },
    }));

    const totalErrors = errors.length;
    const score = Math.max(0, 100 - (totalErrors * 5));
    const level = this.getGrammarLevel(score);

    return {
      errors,
      totalErrors,
      score,
      level,
      processingTime: Date.now() - startTime,
    };
  }

  private mapSeverity(category: string): 'error' | 'warning' | 'info' {
    const errorCategories = ['GRAMMAR', 'TYPOS', 'COMPOUNDING'];
    const warningCategories = ['STYLE', 'REDUNDANCY'];
    
    if (errorCategories.includes(category.toUpperCase())) return 'error';
    if (warningCategories.includes(category.toUpperCase())) return 'warning';
    return 'info';
  }

  private getGrammarLevel(score: number): string {
    if (score >= 95) return 'Excellent Grammar';
    if (score >= 85) return 'Good Grammar';
    if (score >= 75) return 'Fair Grammar';
    if (score >= 65) return 'Needs Improvement';
    return 'Poor Grammar';
  }

  private getMockGrammarResult(text: string, startTime: number): GrammarCheckResult {
    // Mock data for development/fallback
    const mockErrors: GrammarError[] = [
      {
        message: "Consider using 'techniques' instead of 'technique' for better clarity",
        shortMessage: "Word choice",
        offset: 150,
        length: 9,
        category: 'STYLE',
        ruleId: 'WORD_CHOICE',
        severity: 'warning',
        suggestions: ['techniques', 'methods', 'approaches'],
        context: {
          text: 'how we can use code switching as a practical technique to bridge',
          offset: 140,
          length: 9,
        },
      },
      {
        message: "Missing comma before 'specifically'",
        shortMessage: "Missing comma",
        offset: 200,
        length: 0,
        category: 'PUNCTUATION',
        ruleId: 'COMMA_BEFORE_ADVERB',
        severity: 'error',
        suggestions: [', specifically'],
        context: {
          text: 'EFL classrooms specifically how we can use',
          offset: 190,
          length: 12,
        },
      },
    ];

    return {
      errors: mockErrors,
      totalErrors: mockErrors.length,
      score: 85,
      level: 'Good Grammar',
      processingTime: Date.now() - startTime,
    };
  }

  // Method to switch API provider
  switchProvider(provider: 'languagetool' | 'textgears' | 'grammarly', apiKey: string, baseUrl?: string) {
    this.provider = provider;
    this.apiKey = apiKey;
    if (baseUrl) {
      this.baseUrl = baseUrl;
    }
  }

  // Get pricing info for different providers
  getPricingInfo() {
    return {
      languagetool: {
        name: 'LanguageTool',
        free: '20 requests/day',
        paid: '$4.90/month for 40,000 requests',
        features: ['Grammar check', 'Style suggestions', '25+ languages'],
        recommended: true,
      },
      textgears: {
        name: 'TextGears',
        free: '100 requests/day',
        paid: '$9/month for 10,000 requests',
        features: ['Grammar check', 'Spell check', 'Style check'],
        recommended: false,
      },
      grammarly: {
        name: 'Grammarly Business API',
        free: 'No free tier',
        paid: 'Contact for pricing',
        features: ['Advanced grammar', 'Tone detection', 'Plagiarism check'],
        recommended: false,
      },
    };
  }
}

export const grammarApi = new GrammarApiService();