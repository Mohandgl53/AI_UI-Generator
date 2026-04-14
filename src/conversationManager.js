/**
 * ConversationManager
 * 
 * Manages conversation history and session state for the UI Design Generator.
 * Maintains in-memory storage of user messages and generated HTML/CSS per session.
 */

class ConversationManager {
  /**
   * Initialize conversation manager with in-memory storage
   */
  constructor() {
    // In-memory Map for storing session state
    // Key: sessionId (string), Value: Array of conversation entries
    this.sessions = new Map();
  }

  /**
   * Add message to conversation history
   * @param {string} sessionId - Session identifier
   * @param {Object} entry - Conversation entry
   * @param {string} entry.role - 'user' or 'assistant'
   * @param {string} entry.message - Message content
   * @param {string} [entry.html] - Generated HTML (optional)
   * @param {string} [entry.css] - Generated CSS (optional)
   */
  addEntry(sessionId, entry) {
    // Validate required fields
    if (!sessionId) {
      throw new Error('sessionId is required');
    }
    if (!entry || !entry.role || !entry.message) {
      throw new Error('entry must contain role and message fields');
    }
    if (entry.role !== 'user' && entry.role !== 'assistant') {
      throw new Error('role must be either "user" or "assistant"');
    }

    // Initialize session if it doesn't exist
    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, []);
    }

    // Create conversation entry with timestamp
    const conversationEntry = {
      role: entry.role,
      message: entry.message,
      html: entry.html || null,
      css: entry.css || null,
      timestamp: new Date().toISOString()
    };

    // Add entry to session history
    this.sessions.get(sessionId).push(conversationEntry);
  }

  /**
   * Get conversation history for session
   * @param {string} sessionId - Session identifier
   * @returns {Array} Conversation history entries
   */
  getHistory(sessionId) {
    if (!sessionId) {
      return [];
    }

    // Return copy of history array to prevent external modifications
    const history = this.sessions.get(sessionId);
    return history ? [...history] : [];
  }

  /**
   * Get most recent generated code from session
   * @param {string} sessionId - Session identifier
   * @returns {Object|null} {html: string, css: string} or null
   */
  getLastGeneration(sessionId) {
    if (!sessionId) {
      return null;
    }

    const history = this.sessions.get(sessionId);
    if (!history || history.length === 0) {
      return null;
    }

    // Iterate backwards through history to find most recent assistant entry with HTML
    for (let i = history.length - 1; i >= 0; i--) {
      const entry = history[i];
      if (entry.role === 'assistant' && entry.html) {
        return {
          html: entry.html,
          css: entry.css || ''
        };
      }
    }

    return null;
  }

  /**
   * Clear conversation history for session
   * @param {string} sessionId - Session identifier
   */
  clearSession(sessionId) {
    if (!sessionId) {
      return;
    }

    this.sessions.delete(sessionId);
  }

  /**
   * Format conversation history for Ollama prompt
   * @param {string} sessionId - Session identifier
   * @returns {string} Formatted conversation context
   */
  formatForPrompt(sessionId) {
    if (!sessionId) {
      return '';
    }

    const history = this.sessions.get(sessionId);
    if (!history || history.length === 0) {
      return '';
    }

    // Build context string from conversation history
    let context = '\nConversation History:\n';

    for (const entry of history) {
      if (entry.role === 'user') {
        context += `\nUser: ${entry.message}\n`;
      } else if (entry.role === 'assistant') {
        context += `\nAssistant: Generated UI design\n`;
        if (entry.html) {
          context += `HTML:\n\`\`\`html\n${entry.html}\n\`\`\`\n`;
        }
        if (entry.css) {
          context += `CSS:\n\`\`\`css\n${entry.css}\n\`\`\`\n`;
        }
      }
    }

    return context;
  }
}

module.exports = ConversationManager;
