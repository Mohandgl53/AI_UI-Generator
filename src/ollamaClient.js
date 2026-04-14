/**
 * OllamaClient - Integrates with local Ollama API for HTML/CSS generation
 * 
 * This client communicates with the Ollama API running locally to generate
 * semantic HTML and CSS from natural language descriptions using Code Llama.
 */

class OllamaClient {
  /**
   * Initialize client with Ollama API endpoint
   * @param {string} baseUrl - Ollama API URL (default: http://localhost:11434)
   * @param {string} model - Model name (default: codellama)
   */
  constructor(baseUrl = 'http://localhost:11434', model = 'codellama') {
    this.baseUrl = baseUrl;
    this.model = model;
    this.timeout = 120000; // 120-second timeout for generation requests (increased for first-time model loading)
  }

  /**
   * Generate HTML/CSS from prompt with conversation context
   * @param {string} userMessage - User's design request
   * @param {Array} conversationHistory - Previous messages and code
   * @returns {Promise<{html: string, css: string}>}
   * @throws {Error} If Ollama is unreachable or model not found
   */
  async generate(userMessage, conversationHistory = []) {
    const prompt = this._formatPrompt(userMessage, conversationHistory);
    
    const requestBody = {
      model: this.model,
      prompt: prompt,
      stream: false,
      options: {
        temperature: 0.7,
        num_gpu: 1  // GPU acceleration for RTX 3060
      }
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Code Llama model not found. Please install it with: ollama pull codellama');
        }
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (!data.response) {
        throw new Error('Received invalid response from Code Llama');
      }

      return this._parseResponse(data.response);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Code generation timed out. Please try a simpler request or check Ollama performance');
      }
      if (error.code === 'ECONNREFUSED' || error.message.includes('fetch failed')) {
        throw new Error('Ollama service is not available. Please ensure Ollama is running on localhost:11434');
      }
      throw error;
    }
  }

  /**
   * Check if Ollama is available and model is loaded
   * @returns {Promise<{connected: boolean, model: string, error?: string}>}
   */
  async checkHealth() {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        return {
          connected: false,
          model: this.model,
          error: `Ollama API returned status ${response.status}`
        };
      }

      const data = await response.json();
      const modelExists = data.models && data.models.some(m => m.name.includes(this.model));

      if (!modelExists) {
        return {
          connected: true,
          model: this.model,
          error: `Model '${this.model}' not found. Please install it with: ollama pull ${this.model}`
        };
      }

      return {
        connected: true,
        model: this.model
      };
    } catch (error) {
      return {
        connected: false,
        model: this.model,
        error: error.message || 'Failed to connect to Ollama'
      };
    }
  }

  /**
   * Format prompt with system instructions and conversation context
   * @private
   * @param {string} userMessage - User's design request
   * @param {Array} conversationHistory - Previous messages and code
   * @returns {string} Formatted prompt for Code Llama
   */
  _formatPrompt(userMessage, conversationHistory) {
    let prompt = `You are a UI design assistant that generates semantic HTML and CSS code.

Rules:
1. Generate clean, semantic HTML5 code
2. Use modern CSS for styling
3. Do not include explanations, only code
4. Wrap HTML in \`\`\`html code blocks
5. Wrap CSS in \`\`\`css code blocks
6. Use semantic elements (header, nav, main, section, article, footer)
7. Ensure responsive design principles

`;

    // Add conversation context if refinement
    if (conversationHistory.length > 0) {
      const lastGeneration = conversationHistory
        .slice()
        .reverse()
        .find(entry => entry.html && entry.css);
      
      if (lastGeneration) {
        prompt += `Previous Design:

HTML:
\`\`\`html
${lastGeneration.html}
\`\`\`

CSS:
\`\`\`css
${lastGeneration.css}
\`\`\`

User Refinement Request: ${userMessage}

Generate the updated HTML and CSS:
`;
      } else {
        prompt += `User Request: ${userMessage}

Generate the HTML and CSS:
`;
      }
    } else {
      prompt += `User Request: ${userMessage}

Generate the HTML and CSS:
`;
    }

    return prompt;
  }

  /**
   * Parse Ollama response to extract HTML and CSS
   * @private
   * @param {string} response - Raw response from Code Llama
   * @returns {{html: string, css: string}}
   * @throws {Error} If no valid HTML found in response
   */
  _parseResponse(response) {
    let html = '';
    let css = '';

    // Extract HTML from ```html code blocks
    const htmlMatch = response.match(/```html\s*([\s\S]*?)```/);
    if (htmlMatch) {
      html = htmlMatch[1].trim();
    }

    // Extract CSS from ```css code blocks
    const cssMatch = response.match(/```css\s*([\s\S]*?)```/);
    if (cssMatch) {
      css = cssMatch[1].trim();
    }

    // Fallback: try to extract HTML without code block markers
    if (!html) {
      const htmlTagMatch = response.match(/<!DOCTYPE html>[\s\S]*<\/html>/i) ||
                          response.match(/<html[\s\S]*<\/html>/i);
      if (htmlTagMatch) {
        html = htmlTagMatch[0].trim();
      }
    }

    // Fallback: extract any remaining CSS if not found in code blocks
    if (!css && html) {
      // Look for CSS after HTML or in any remaining text
      const remainingText = response.replace(/```html[\s\S]*?```/, '').replace(/```css[\s\S]*?```/, '');
      const cssPattern = /([a-zA-Z0-9\s\.,#:;\-\(\)]+\{[^}]+\})/g;
      const cssMatches = remainingText.match(cssPattern);
      if (cssMatches) {
        css = cssMatches.join('\n').trim();
      }
    }

    if (!html) {
      throw new Error('No valid HTML found in response');
    }

    return { html, css };
  }
}

module.exports = OllamaClient;
