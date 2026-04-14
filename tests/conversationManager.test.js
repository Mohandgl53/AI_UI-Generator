/**
 * Unit tests for ConversationManager
 * Tests Requirements: 3.1, 3.2, 3.3, 3.4
 */

const ConversationManager = require('../src/conversationManager');

describe('ConversationManager', () => {
  let manager;

  beforeEach(() => {
    manager = new ConversationManager();
  });

  describe('addEntry (Requirement 3.1)', () => {
    it('should add user message to new session', () => {
      manager.addEntry('session1', {
        role: 'user',
        message: 'Create a login form'
      });

      const history = manager.getHistory('session1');
      expect(history).toHaveLength(1);
      expect(history[0].role).toBe('user');
      expect(history[0].message).toBe('Create a login form');
      expect(history[0].timestamp).toBeDefined();
    });

    it('should add assistant message with HTML and CSS', () => {
      manager.addEntry('session1', {
        role: 'assistant',
        message: 'Generated login form',
        html: '<form></form>',
        css: 'form { padding: 20px; }'
      });

      const history = manager.getHistory('session1');
      expect(history).toHaveLength(1);
      expect(history[0].role).toBe('assistant');
      expect(history[0].html).toBe('<form></form>');
      expect(history[0].css).toBe('form { padding: 20px; }');
    });

    it('should throw error if sessionId is missing', () => {
      expect(() => {
        manager.addEntry('', { role: 'user', message: 'test' });
      }).toThrow('sessionId is required');
    });

    it('should throw error if entry is missing role', () => {
      expect(() => {
        manager.addEntry('session1', { message: 'test' });
      }).toThrow('entry must contain role and message fields');
    });

    it('should throw error if entry is missing message', () => {
      expect(() => {
        manager.addEntry('session1', { role: 'user' });
      }).toThrow('entry must contain role and message fields');
    });

    it('should throw error if role is invalid', () => {
      expect(() => {
        manager.addEntry('session1', { role: 'invalid', message: 'test' });
      }).toThrow('role must be either "user" or "assistant"');
    });

    it('should handle multiple entries in same session', () => {
      manager.addEntry('session1', { role: 'user', message: 'First message' });
      manager.addEntry('session1', { role: 'assistant', message: 'Response', html: '<div></div>' });
      manager.addEntry('session1', { role: 'user', message: 'Second message' });

      const history = manager.getHistory('session1');
      expect(history).toHaveLength(3);
    });
  });

  describe('getHistory (Requirement 3.2)', () => {
    it('should return empty array for non-existent session', () => {
      const history = manager.getHistory('nonexistent');
      expect(history).toEqual([]);
    });

    it('should return empty array for empty sessionId', () => {
      const history = manager.getHistory('');
      expect(history).toEqual([]);
    });

    it('should return copy of history array', () => {
      manager.addEntry('session1', { role: 'user', message: 'test' });
      
      const history1 = manager.getHistory('session1');
      const history2 = manager.getHistory('session1');
      
      expect(history1).not.toBe(history2); // Different array instances
      expect(history1).toEqual(history2); // Same content
    });

    it('should return all entries in chronological order', () => {
      manager.addEntry('session1', { role: 'user', message: 'First' });
      manager.addEntry('session1', { role: 'assistant', message: 'Second' });
      manager.addEntry('session1', { role: 'user', message: 'Third' });

      const history = manager.getHistory('session1');
      expect(history[0].message).toBe('First');
      expect(history[1].message).toBe('Second');
      expect(history[2].message).toBe('Third');
    });
  });

  describe('getLastGeneration (Requirement 3.3)', () => {
    it('should return null for non-existent session', () => {
      const result = manager.getLastGeneration('nonexistent');
      expect(result).toBeNull();
    });

    it('should return null for empty session', () => {
      manager.addEntry('session1', { role: 'user', message: 'test' });
      const result = manager.getLastGeneration('session1');
      expect(result).toBeNull();
    });

    it('should return most recent HTML and CSS', () => {
      manager.addEntry('session1', {
        role: 'assistant',
        message: 'First generation',
        html: '<div>First</div>',
        css: 'div { color: red; }'
      });
      manager.addEntry('session1', { role: 'user', message: 'Refine it' });
      manager.addEntry('session1', {
        role: 'assistant',
        message: 'Second generation',
        html: '<div>Second</div>',
        css: 'div { color: blue; }'
      });

      const result = manager.getLastGeneration('session1');
      expect(result.html).toBe('<div>Second</div>');
      expect(result.css).toBe('div { color: blue; }');
    });

    it('should return empty CSS if not provided', () => {
      manager.addEntry('session1', {
        role: 'assistant',
        message: 'Generated',
        html: '<div>Test</div>'
      });

      const result = manager.getLastGeneration('session1');
      expect(result.html).toBe('<div>Test</div>');
      expect(result.css).toBe('');
    });
  });

  describe('clearSession (Requirement 3.4)', () => {
    it('should remove session data', () => {
      manager.addEntry('session1', { role: 'user', message: 'test' });
      expect(manager.getHistory('session1')).toHaveLength(1);

      manager.clearSession('session1');
      expect(manager.getHistory('session1')).toEqual([]);
    });

    it('should handle clearing non-existent session', () => {
      expect(() => {
        manager.clearSession('nonexistent');
      }).not.toThrow();
    });

    it('should not affect other sessions', () => {
      manager.addEntry('session1', { role: 'user', message: 'test1' });
      manager.addEntry('session2', { role: 'user', message: 'test2' });

      manager.clearSession('session1');

      expect(manager.getHistory('session1')).toEqual([]);
      expect(manager.getHistory('session2')).toHaveLength(1);
    });
  });

  describe('formatForPrompt', () => {
    it('should return empty string for non-existent session', () => {
      const result = manager.formatForPrompt('nonexistent');
      expect(result).toBe('');
    });

    it('should format conversation history with user and assistant messages', () => {
      manager.addEntry('session1', { role: 'user', message: 'Create a button' });
      manager.addEntry('session1', {
        role: 'assistant',
        message: 'Generated',
        html: '<button>Click</button>',
        css: 'button { color: blue; }'
      });

      const result = manager.formatForPrompt('session1');
      
      expect(result).toContain('Conversation History:');
      expect(result).toContain('User: Create a button');
      expect(result).toContain('Assistant: Generated UI design');
      expect(result).toContain('<button>Click</button>');
      expect(result).toContain('button { color: blue; }');
    });

    it('should handle multiple conversation turns', () => {
      manager.addEntry('session1', { role: 'user', message: 'First request' });
      manager.addEntry('session1', { role: 'assistant', message: 'First response', html: '<div>1</div>' });
      manager.addEntry('session1', { role: 'user', message: 'Second request' });
      manager.addEntry('session1', { role: 'assistant', message: 'Second response', html: '<div>2</div>' });

      const result = manager.formatForPrompt('session1');
      
      expect(result).toContain('First request');
      expect(result).toContain('Second request');
      expect(result).toContain('<div>1</div>');
      expect(result).toContain('<div>2</div>');
    });
  });
});
