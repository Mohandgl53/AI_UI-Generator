const express = require('express');
const path = require('path');
const OllamaClient = require('./src/ollamaClient');
const HTMLRenderer = require('./src/htmlRenderer');
const ConversationManager = require('./src/conversationManager');

// Initialize Express application
const app = express();

// Configure JSON body parser with 10MB limit
app.use(express.json({ limit: '10mb' }));

// Serve static files from public/ directory
app.use(express.static(path.join(__dirname, 'public')));

// Initialize module instances
const ollamaClient = new OllamaClient();
const htmlRenderer = new HTMLRenderer();
const conversationManager = new ConversationManager();

// Import UUID for session ID generation
const { v4: uuidv4 } = require('uuid');

// POST /api/generate - Generate initial UI mockup from natural language description
app.post('/api/generate', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    // Validate request body contains message field
    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: message',
        errorCode: 'MISSING_MESSAGE',
        timestamp: new Date().toISOString()
      });
    }

    // Validate message is not empty
    if (typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Message cannot be empty',
        errorCode: 'EMPTY_MESSAGE',
        timestamp: new Date().toISOString()
      });
    }

    // Validate message is under 5000 characters
    if (message.length > 5000) {
      return res.status(400).json({
        success: false,
        error: 'Message exceeds maximum length of 5000 characters',
        errorCode: 'MESSAGE_TOO_LONG',
        timestamp: new Date().toISOString()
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
    console.error('[POST /api/generate] Error:', error.message);

    // Handle specific error types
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

    // Generic server error
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred during generation',
      errorCode: 'INTERNAL_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// POST /api/refine - Refine existing design with modification request
app.post('/api/refine', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    // Validate request body contains message and sessionId fields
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

    // Validate message is not empty
    if (typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Message cannot be empty',
        errorCode: 'EMPTY_MESSAGE',
        timestamp: new Date().toISOString()
      });
    }

    // Validate message is under 5000 characters
    if (message.length > 5000) {
      return res.status(400).json({
        success: false,
        error: 'Message exceeds maximum length of 5000 characters',
        errorCode: 'MESSAGE_TOO_LONG',
        timestamp: new Date().toISOString()
      });
    }

    // Retrieve conversation history for sessionId
    const conversationHistory = conversationManager.getHistory(sessionId);

    // Check if session exists
    if (conversationHistory.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Session not found. Please start a new conversation',
        errorCode: 'SESSION_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Get last generated HTML/CSS from conversation
    const lastGeneration = conversationManager.getLastGeneration(sessionId);

    if (!lastGeneration) {
      return res.status(404).json({
        success: false,
        error: 'No previous design found in session',
        errorCode: 'NO_PREVIOUS_DESIGN',
        timestamp: new Date().toISOString()
      });
    }

    // Add user refinement message to conversation history
    conversationManager.addEntry(sessionId, {
      role: 'user',
      message: message
    });

    // Call OllamaClient.generate() with refinement context
    const { html, css } = await ollamaClient.generate(message, conversationHistory);

    // Render updated HTML/CSS to PNG
    const imageBase64 = await htmlRenderer.render(html, css);

    // Add refinement response to conversation history
    conversationManager.addEntry(sessionId, {
      role: 'assistant',
      message: 'Refined UI design',
      html: html,
      css: css
    });

    // Return JSON response with updated image and metadata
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
    console.error('[POST /api/refine] Error:', error.message);

    // Handle specific error types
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

    // Generic server error
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred during refinement',
      errorCode: 'INTERNAL_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// DELETE /api/session - Clear conversation history for a session
app.delete('/api/session', async (req, res) => {
  try {
    const { sessionId } = req.body;

    // Validate request body contains sessionId field
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: sessionId',
        errorCode: 'MISSING_SESSION_ID',
        timestamp: new Date().toISOString()
      });
    }

    // Call ConversationManager.clearSession() with sessionId
    conversationManager.clearSession(sessionId);

    // Return success response
    return res.status(200).json({
      success: true,
      message: 'Session cleared',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('[DELETE /api/session] Error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Failed to clear session',
      errorCode: 'INTERNAL_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/health - Check Ollama connectivity and system status
app.get('/api/health', async (req, res) => {
  try {
    // Call OllamaClient.checkHealth()
    const healthStatus = await ollamaClient.checkHealth();

    // Return status object with Ollama connectivity and model information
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
      // Return 503 status if Ollama is unavailable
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
    console.error('[GET /api/health] Error:', error.message);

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

// Error handling middleware - must be defined after all routes
app.use((err, req, res, next) => {
  // Log errors with appropriate levels
  const statusCode = err.statusCode || 500;
  
  if (statusCode >= 500) {
    console.error(`[ERROR] [${req.method} ${req.path}]`, err.message, err.stack);
  } else if (statusCode >= 400) {
    console.info(`[INFO] [${req.method} ${req.path}]`, err.message);
  }

  // Determine error code based on status
  let errorCode = 'INTERNAL_ERROR';
  
  if (statusCode === 400) {
    errorCode = 'VALIDATION_ERROR';
  } else if (statusCode === 404) {
    errorCode = 'NOT_FOUND';
  } else if (statusCode === 503) {
    errorCode = 'SERVICE_UNAVAILABLE';
  } else if (statusCode === 504) {
    errorCode = 'TIMEOUT';
  }

  // Return consistent error JSON format
  return res.status(statusCode).json({
    success: false,
    error: err.message || 'An unexpected error occurred',
    errorCode: errorCode,
    timestamp: new Date().toISOString()
  });
});

// Configure server to listen on port 3000 (or PORT env variable)
const PORT = process.env.PORT || 3000;
const HOST = 'localhost';

// Start server and bind to localhost only for security
app.listen(PORT, HOST, () => {
  console.log(`UI Design Generator server running at http://${HOST}:${PORT}`);
  console.log(`Serving static files from: ${path.join(__dirname, 'public')}`);
});
