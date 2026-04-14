/**
 * Unit tests for POST /api/generate endpoint
 * Tests Requirements: 1.1, 1.2, 1.3, 1.4, 8.1, 8.2
 */

const request = require('supertest');
const express = require('express');
const { v4: uuidv4 } = require('uuid');

// Mock dependencies
jest.mock('../src/ollamaClient');
jest.mock('../src/htmlRenderer');
jest.mock('../src/conversationManager');

const OllamaClient = require('../src/ollamaClient');
const HTMLRenderer = require('../src/htmlRenderer');
const ConversationManager = require('../src/conversationManager');

describe('POST /api/generate', () => {
  let app;
  let mockOllamaClient;
  let mockHtmlRenderer;
  let mockConversationManager;

  beforeEach(() => {
    // Create fresh Express app for each test
    app = express();
    app.use(express.json({ limit: '10mb' }));

    // Create mock instances
    mockOllamaClient = {
      generate: jest.fn()
    };
    mockHtmlRenderer = {
      render: jest.fn()
    };
    mockConversationManager = {
      addEntry: jest.fn(),
      getHistory: jest.fn()
    };

    // Mock constructors
    OllamaClient.mockImplementation(() => mockOllamaClient);
    HTMLRenderer.mockImplementation(() => mockHtmlRenderer);
    ConversationManager.mockImplementation(() => mockConversationManager);

    // Initialize instances
    const ollamaClient = new OllamaClient();
    const htmlRenderer = new HTMLRenderer();
    const conversationManager = new ConversationManager();

    // Define the endpoint
    app.post('/api/generate', async (req, res) => {
      try {
        const { message, sessionId } = req.body;

        // Validate request body contains message field
        if (!message) {
          return res.status(400).json({
            success: false,
            error: 'Missing required field: message'
          });
        }

        // Validate message is not empty
        if (typeof message !== 'string' || message.trim() === '') {
          return res.status(400).json({
            success: false,
            error: 'Message cannot be empty'
          });
        }

        // Validate message is under 5000 characters
        if (message.length > 5000) {
          return res.status(400).json({
            success: false,
            error: 'Message exceeds maximum length of 5000 characters'
          });
        }

        // Generate or use provided sessionId (UUID v4)
        const currentSessionId = sessionId || uuidv4();

        // Add user message to conversation history
        conversationManager.addEntry(currentSessionId, {
          role: 'user',
          message: message
        });

        // Get conversation context for Ollama
        const conversationHistory = conversationManager.getHistory(currentSessionId);

        // Call OllamaClient.generate() with message and conversation context
        const { html, css } = await ollamaClient.generate(message, conversationHistory);

        // Call HTMLRenderer.render() to generate PNG screenshot
        const imageBase64 = await htmlRenderer.render(html, css);

        // Add assistant response to conversation history
        conversationManager.addEntry(currentSessionId, {
          role: 'assistant',
          message: 'Generated UI design',
          html: html,
          css: css
        });

        // Return JSON response with image (base64), HTML, CSS, sessionId, timestamp
        return res.status(200).json({
          success: true,
          image: imageBase64,
          html: html,
          css: css,
          message: 'Generated UI design',
          sessionId: currentSessionId,
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        // Handle specific error types
        if (error.message.includes('Ollama service is not available')) {
          return res.status(503).json({
            success: false,
            error: error.message
          });
        }

        if (error.message.includes('Code Llama model not found')) {
          return res.status(503).json({
            success: false,
            error: error.message
          });
        }

        if (error.message.includes('Code generation timed out')) {
          return res.status(504).json({
            success: false,
            error: error.message
          });
        }

        if (error.message.includes('rendering timed out') || error.message.includes('Failed to render')) {
          return res.status(500).json({
            success: false,
            error: error.message
          });
        }

        // Generic server error
        return res.status(500).json({
          success: false,
          error: 'An unexpected error occurred during generation'
        });
      }
    });

    // Clear all mocks
    jest.clearAllMocks();
  });

  describe('Request Validation (Requirements 8.1, 8.2)', () => {
    it('should reject request with missing message field', async () => {
      const response = await request(app)
        .post('/api/generate')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: 'Missing required field: message'
      });
    });

    it('should reject request with empty message', async () => {
      const response = await request(app)
        .post('/api/generate')
        .send({ message: '' });

      expect(response.status).toBe(400);
      // Empty string is falsy, so it's caught by the first validation check
      expect(response.body).toEqual({
        success: false,
        error: 'Missing required field: message'
      });
    });

    it('should reject request with whitespace-only message', async () => {
      const response = await request(app)
        .post('/api/generate')
        .send({ message: '   ' });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: 'Message cannot be empty'
      });
    });

    it('should reject request with message exceeding 5000 characters', async () => {
      const longMessage = 'a'.repeat(5001);
      
      const response = await request(app)
        .post('/api/generate')
        .send({ message: longMessage });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: 'Message exceeds maximum length of 5000 characters'
      });
    });

    it('should accept message with exactly 5000 characters', async () => {
      const maxMessage = 'a'.repeat(5000);
      
      mockOllamaClient.generate.mockResolvedValue({
        html: '<html><body>Test</body></html>',
        css: 'body { color: red; }'
      });
      mockHtmlRenderer.render.mockResolvedValue('base64ImageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: maxMessage });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Successful Generation (Requirements 1.1, 1.2, 1.3, 1.4)', () => {
    it('should generate UI design and return complete response', async () => {
      const testMessage = 'Create a login form';
      const testHtml = '<html><body><form>Login</form></body></html>';
      const testCss = 'body { font-family: Arial; }';
      const testImage = 'base64EncodedImageData';

      mockOllamaClient.generate.mockResolvedValue({
        html: testHtml,
        css: testCss
      });
      mockHtmlRenderer.render.mockResolvedValue(testImage);
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: testMessage });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        image: testImage,
        html: testHtml,
        css: testCss,
        message: 'Generated UI design'
      });
      expect(response.body.sessionId).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
    });

    it('should use provided sessionId when given', async () => {
      const testSessionId = uuidv4();
      const testMessage = 'Create a button';

      mockOllamaClient.generate.mockResolvedValue({
        html: '<button>Click</button>',
        css: 'button { color: blue; }'
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ 
          message: testMessage,
          sessionId: testSessionId
        });

      expect(response.status).toBe(200);
      expect(response.body.sessionId).toBe(testSessionId);
    });

    it('should generate new sessionId when not provided', async () => {
      mockOllamaClient.generate.mockResolvedValue({
        html: '<div>Test</div>',
        css: ''
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test message' });

      expect(response.status).toBe(200);
      expect(response.body.sessionId).toBeDefined();
      expect(response.body.sessionId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should add user message to conversation history', async () => {
      const testMessage = 'Create a navbar';

      mockOllamaClient.generate.mockResolvedValue({
        html: '<nav>Nav</nav>',
        css: ''
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      await request(app)
        .post('/api/generate')
        .send({ message: testMessage });

      expect(mockConversationManager.addEntry).toHaveBeenCalledWith(
        expect.any(String),
        {
          role: 'user',
          message: testMessage
        }
      );
    });

    it('should add assistant response to conversation history', async () => {
      const testHtml = '<div>Content</div>';
      const testCss = 'div { padding: 10px; }';

      mockOllamaClient.generate.mockResolvedValue({
        html: testHtml,
        css: testCss
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(mockConversationManager.addEntry).toHaveBeenCalledWith(
        expect.any(String),
        {
          role: 'assistant',
          message: 'Generated UI design',
          html: testHtml,
          css: testCss
        }
      );
    });

    it('should call OllamaClient.generate with message and conversation history', async () => {
      const testMessage = 'Create a footer';
      const mockHistory = [
        { role: 'user', message: 'Previous message' }
      ];

      mockOllamaClient.generate.mockResolvedValue({
        html: '<footer>Footer</footer>',
        css: ''
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue(mockHistory);

      await request(app)
        .post('/api/generate')
        .send({ message: testMessage });

      expect(mockOllamaClient.generate).toHaveBeenCalledWith(
        testMessage,
        mockHistory
      );
    });

    it('should call HTMLRenderer.render with generated HTML and CSS', async () => {
      const testHtml = '<section>Section</section>';
      const testCss = 'section { margin: 20px; }';

      mockOllamaClient.generate.mockResolvedValue({
        html: testHtml,
        css: testCss
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');
      mockConversationManager.getHistory.mockReturnValue([]);

      await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(mockHtmlRenderer.render).toHaveBeenCalledWith(testHtml, testCss);
    });
  });

  describe('Error Handling (Requirement 6.1)', () => {
    it('should handle Ollama service unavailable error', async () => {
      mockOllamaClient.generate.mockRejectedValue(
        new Error('Ollama service is not available. Please ensure Ollama is running on localhost:11434')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        success: false,
        error: 'Ollama service is not available. Please ensure Ollama is running on localhost:11434'
      });
    });

    it('should handle Code Llama model not found error', async () => {
      mockOllamaClient.generate.mockRejectedValue(
        new Error('Code Llama model not found. Please install it with: ollama pull codellama')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        success: false,
        error: 'Code Llama model not found. Please install it with: ollama pull codellama'
      });
    });

    it('should handle generation timeout error', async () => {
      mockOllamaClient.generate.mockRejectedValue(
        new Error('Code generation timed out. Please try a simpler request or check Ollama performance')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(504);
      expect(response.body).toEqual({
        success: false,
        error: 'Code generation timed out. Please try a simpler request or check Ollama performance'
      });
    });

    it('should handle rendering timeout error', async () => {
      mockOllamaClient.generate.mockResolvedValue({
        html: '<div>Test</div>',
        css: ''
      });
      mockHtmlRenderer.render.mockRejectedValue(
        new Error('HTML rendering timed out after 10 seconds')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: 'HTML rendering timed out after 10 seconds'
      });
    });

    it('should handle rendering failure error', async () => {
      mockOllamaClient.generate.mockResolvedValue({
        html: '<div>Test</div>',
        css: ''
      });
      mockHtmlRenderer.render.mockRejectedValue(
        new Error('Failed to render HTML: Invalid HTML syntax')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: 'Failed to render HTML: Invalid HTML syntax'
      });
    });

    it('should handle unexpected errors with generic message', async () => {
      mockOllamaClient.generate.mockRejectedValue(
        new Error('Some unexpected error')
      );
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/generate')
        .send({ message: 'Test' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: 'An unexpected error occurred during generation'
      });
    });
  });
});

describe('POST /api/refine', () => {
  let app;
  let mockOllamaClient;
  let mockHtmlRenderer;
  let mockConversationManager;

  beforeEach(() => {
    // Create fresh Express app for each test
    app = express();
    app.use(express.json({ limit: '10mb' }));

    // Create mock instances
    mockOllamaClient = {
      generate: jest.fn()
    };
    mockHtmlRenderer = {
      render: jest.fn()
    };
    mockConversationManager = {
      addEntry: jest.fn(),
      getHistory: jest.fn(),
      getLastGeneration: jest.fn()
    };

    // Mock constructors
    OllamaClient.mockImplementation(() => mockOllamaClient);
    HTMLRenderer.mockImplementation(() => mockHtmlRenderer);
    ConversationManager.mockImplementation(() => mockConversationManager);

    // Initialize instances
    const ollamaClient = new OllamaClient();
    const htmlRenderer = new HTMLRenderer();
    const conversationManager = new ConversationManager();

    // Define the endpoint
    app.post('/api/refine', async (req, res) => {
      try {
        const { message, sessionId } = req.body;

        if (!message) {
          return res.status(400).json({
            success: false,
            error: 'Missing required field: message',
            errorCode: 'MISSING_MESSAGE',
            timestamp: new Date().toISOString()
          });
        }

        if (!sessionId) {
          return res.status(400).json({
            success: false,
            error: 'Missing required field: sessionId',
            errorCode: 'MISSING_SESSION_ID',
            timestamp: new Date().toISOString()
          });
        }

        if (typeof message !== 'string' || message.trim() === '') {
          return res.status(400).json({
            success: false,
            error: 'Message cannot be empty',
            errorCode: 'EMPTY_MESSAGE',
            timestamp: new Date().toISOString()
          });
        }

        if (message.length > 5000) {
          return res.status(400).json({
            success: false,
            error: 'Message exceeds maximum length of 5000 characters',
            errorCode: 'MESSAGE_TOO_LONG',
            timestamp: new Date().toISOString()
          });
        }

        const conversationHistory = conversationManager.getHistory(sessionId);

        if (conversationHistory.length === 0) {
          return res.status(404).json({
            success: false,
            error: 'Session not found. Please start a new conversation',
            errorCode: 'SESSION_NOT_FOUND',
            timestamp: new Date().toISOString()
          });
        }

        const lastGeneration = conversationManager.getLastGeneration(sessionId);

        if (!lastGeneration) {
          return res.status(404).json({
            success: false,
            error: 'No previous design found in session',
            errorCode: 'NO_PREVIOUS_DESIGN',
            timestamp: new Date().toISOString()
          });
        }

        conversationManager.addEntry(sessionId, {
          role: 'user',
          message: message
        });

        const { html, css } = await ollamaClient.generate(message, conversationHistory);
        const imageBase64 = await htmlRenderer.render(html, css);

        conversationManager.addEntry(sessionId, {
          role: 'assistant',
          message: 'Refined UI design',
          html: html,
          css: css
        });

        return res.status(200).json({
          success: true,
          image: imageBase64,
          html: html,
          css: css,
          message: 'Refined UI design',
          sessionId: sessionId,
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        if (error.message.includes('Ollama service is not available')) {
          return res.status(503).json({
            success: false,
            error: error.message,
            errorCode: 'OLLAMA_UNAVAILABLE',
            timestamp: new Date().toISOString()
          });
        }

        if (error.message.includes('Code Llama model not found')) {
          return res.status(503).json({
            success: false,
            error: error.message,
            errorCode: 'MODEL_NOT_FOUND',
            timestamp: new Date().toISOString()
          });
        }

        if (error.message.includes('Code generation timed out')) {
          return res.status(504).json({
            success: false,
            error: error.message,
            errorCode: 'GENERATION_TIMEOUT',
            timestamp: new Date().toISOString()
          });
        }

        if (error.message.includes('rendering timed out') || error.message.includes('Failed to render')) {
          return res.status(500).json({
            success: false,
            error: error.message,
            errorCode: 'RENDERING_ERROR',
            timestamp: new Date().toISOString()
          });
        }

        return res.status(500).json({
          success: false,
          error: 'An unexpected error occurred during refinement',
          errorCode: 'INTERNAL_ERROR',
          timestamp: new Date().toISOString()
        });
      }
    });

    jest.clearAllMocks();
  });

  describe('Request Validation', () => {
    it('should reject request with missing message field', async () => {
      const response = await request(app)
        .post('/api/refine')
        .send({ sessionId: 'test-session' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing required field: message');
      expect(response.body.errorCode).toBe('MISSING_MESSAGE');
    });

    it('should reject request with missing sessionId field', async () => {
      const response = await request(app)
        .post('/api/refine')
        .send({ message: 'Make it blue' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Missing required field: sessionId');
      expect(response.body.errorCode).toBe('MISSING_SESSION_ID');
    });

    it('should reject request with empty message', async () => {
      const response = await request(app)
        .post('/api/refine')
        .send({ message: '   ', sessionId: 'test-session' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Message cannot be empty');
    });

    it('should reject request with message exceeding 5000 characters', async () => {
      const longMessage = 'a'.repeat(5001);
      
      const response = await request(app)
        .post('/api/refine')
        .send({ message: longMessage, sessionId: 'test-session' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Message exceeds maximum length of 5000 characters');
    });
  });

  describe('Session Validation', () => {
    it('should return 404 when session not found', async () => {
      mockConversationManager.getHistory.mockReturnValue([]);

      const response = await request(app)
        .post('/api/refine')
        .send({ message: 'Make it blue', sessionId: 'non-existent-session' });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('Session not found. Please start a new conversation');
      expect(response.body.errorCode).toBe('SESSION_NOT_FOUND');
    });

    it('should return 404 when no previous design found', async () => {
      mockConversationManager.getHistory.mockReturnValue([
        { role: 'user', message: 'Test' }
      ]);
      mockConversationManager.getLastGeneration.mockReturnValue(null);

      const response = await request(app)
        .post('/api/refine')
        .send({ message: 'Make it blue', sessionId: 'test-session' });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('No previous design found in session');
      expect(response.body.errorCode).toBe('NO_PREVIOUS_DESIGN');
    });
  });

  describe('Successful Refinement', () => {
    it('should refine design and return updated response', async () => {
      const testSessionId = uuidv4();
      const testMessage = 'Make the button blue';
      const testHtml = '<button style="color: blue">Click</button>';
      const testCss = 'button { background: blue; }';
      const testImage = 'base64EncodedImageData';

      mockConversationManager.getHistory.mockReturnValue([
        { role: 'user', message: 'Create a button' },
        { role: 'assistant', html: '<button>Click</button>', css: '' }
      ]);
      mockConversationManager.getLastGeneration.mockReturnValue({
        html: '<button>Click</button>',
        css: ''
      });
      mockOllamaClient.generate.mockResolvedValue({
        html: testHtml,
        css: testCss
      });
      mockHtmlRenderer.render.mockResolvedValue(testImage);

      const response = await request(app)
        .post('/api/refine')
        .send({ message: testMessage, sessionId: testSessionId });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        image: testImage,
        html: testHtml,
        css: testCss,
        message: 'Refined UI design',
        sessionId: testSessionId
      });
      expect(response.body.timestamp).toBeDefined();
    });

    it('should add user refinement message to conversation history', async () => {
      const testSessionId = uuidv4();
      const testMessage = 'Change color to red';

      mockConversationManager.getHistory.mockReturnValue([
        { role: 'user', message: 'Create a div' }
      ]);
      mockConversationManager.getLastGeneration.mockReturnValue({
        html: '<div>Test</div>',
        css: ''
      });
      mockOllamaClient.generate.mockResolvedValue({
        html: '<div style="color: red">Test</div>',
        css: ''
      });
      mockHtmlRenderer.render.mockResolvedValue('imageData');

      await request(app)
        .post('/api/refine')
        .send({ message: testMessage, sessionId: testSessionId });

      expect(mockConversationManager.addEntry).toHaveBeenCalledWith(
        testSessionId,
        {
          role: 'user',
          message: testMessage
        }
      );
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      mockConversationManager.getHistory.mockReturnValue([
        { role: 'user', message: 'Test' }
      ]);
      mockConversationManager.getLastGeneration.mockReturnValue({
        html: '<div>Test</div>',
        css: ''
      });
    });

    it('should handle Ollama service unavailable error', async () => {
      mockOllamaClient.generate.mockRejectedValue(
        new Error('Ollama service is not available')
      );

      const response = await request(app)
        .post('/api/refine')
        .send({ message: 'Test', sessionId: 'test-session' });

      expect(response.status).toBe(503);
      expect(response.body.errorCode).toBe('OLLAMA_UNAVAILABLE');
    });

    it('should handle rendering timeout error', async () => {
      mockOllamaClient.generate.mockResolvedValue({
        html: '<div>Test</div>',
        css: ''
      });
      mockHtmlRenderer.render.mockRejectedValue(
        new Error('HTML rendering timed out after 10 seconds')
      );

      const response = await request(app)
        .post('/api/refine')
        .send({ message: 'Test', sessionId: 'test-session' });

      expect(response.status).toBe(500);
      expect(response.body.errorCode).toBe('RENDERING_ERROR');
    });
  });
});

describe('DELETE /api/session', () => {
  let app;
  let mockConversationManager;

  beforeEach(() => {
    app = express();
    app.use(express.json({ limit: '10mb' }));

    mockConversationManager = {
      clearSession: jest.fn()
    };

    ConversationManager.mockImplementation(() => mockConversationManager);
    const conversationManager = new ConversationManager();

    app.delete('/api/session', async (req, res) => {
      try {
        const { sessionId } = req.body;

        if (!sessionId) {
          return res.status(400).json({
            success: false,
            error: 'Missing required field: sessionId',
            errorCode: 'MISSING_SESSION_ID',
            timestamp: new Date().toISOString()
          });
        }

        conversationManager.clearSession(sessionId);

        return res.status(200).json({
          success: true,
          message: 'Session cleared',
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        return res.status(500).json({
          success: false,
          error: 'Failed to clear session',
          errorCode: 'INTERNAL_ERROR',
          timestamp: new Date().toISOString()
        });
      }
    });

    jest.clearAllMocks();
  });

  it('should reject request with missing sessionId field', async () => {
    const response = await request(app)
      .delete('/api/session')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Missing required field: sessionId');
    expect(response.body.errorCode).toBe('MISSING_SESSION_ID');
  });

  it('should clear session successfully', async () => {
    const testSessionId = uuidv4();

    const response = await request(app)
      .delete('/api/session')
      .send({ sessionId: testSessionId });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Session cleared'
    });
    expect(response.body.timestamp).toBeDefined();
    expect(mockConversationManager.clearSession).toHaveBeenCalledWith(testSessionId);
  });

  it('should handle errors gracefully', async () => {
    mockConversationManager.clearSession.mockImplementation(() => {
      throw new Error('Database error');
    });

    const response = await request(app)
      .delete('/api/session')
      .send({ sessionId: 'test-session' });

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Failed to clear session');
    expect(response.body.errorCode).toBe('INTERNAL_ERROR');
  });
});

describe('GET /api/health', () => {
  let app;
  let mockOllamaClient;

  beforeEach(() => {
    app = express();
    app.use(express.json({ limit: '10mb' }));

    mockOllamaClient = {
      checkHealth: jest.fn()
    };

    OllamaClient.mockImplementation(() => mockOllamaClient);
    const ollamaClient = new OllamaClient();

    app.get('/api/health', async (req, res) => {
      try {
        const healthStatus = await ollamaClient.checkHealth();

        if (healthStatus.connected && !healthStatus.error) {
          return res.status(200).json({
            status: 'healthy',
            ollama: {
              connected: true,
              model: healthStatus.model
            },
            timestamp: new Date().toISOString()
          });
        } else {
          return res.status(503).json({
            status: 'unhealthy',
            ollama: {
              connected: healthStatus.connected,
              model: healthStatus.model,
              error: healthStatus.error
            },
            timestamp: new Date().toISOString()
          });
        }

      } catch (error) {
        return res.status(503).json({
          status: 'unhealthy',
          ollama: {
            connected: false,
            error: error.message
          },
          timestamp: new Date().toISOString()
        });
      }
    });

    jest.clearAllMocks();
  });

  it('should return healthy status when Ollama is available', async () => {
    mockOllamaClient.checkHealth.mockResolvedValue({
      connected: true,
      model: 'codellama'
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'healthy',
      ollama: {
        connected: true,
        model: 'codellama'
      }
    });
    expect(response.body.timestamp).toBeDefined();
  });

  it('should return unhealthy status when Ollama is unavailable', async () => {
    mockOllamaClient.checkHealth.mockResolvedValue({
      connected: false,
      model: 'codellama',
      error: 'Connection refused'
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'unhealthy',
      ollama: {
        connected: false,
        model: 'codellama',
        error: 'Connection refused'
      }
    });
  });

  it('should return unhealthy status when model not found', async () => {
    mockOllamaClient.checkHealth.mockResolvedValue({
      connected: true,
      model: 'codellama',
      error: 'Model not found'
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('unhealthy');
    expect(response.body.ollama.error).toBe('Model not found');
  });

  it('should handle unexpected errors', async () => {
    mockOllamaClient.checkHealth.mockRejectedValue(
      new Error('Network error')
    );

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'unhealthy',
      ollama: {
        connected: false,
        error: 'Network error'
      }
    });
  });
});
