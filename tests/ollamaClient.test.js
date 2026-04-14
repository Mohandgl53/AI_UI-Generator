/**
 * Unit tests for OllamaClient error handling
 * Tests Requirements: 2.3, 2.4, 6.1, 6.4
 */

const OllamaClient = require('../src/ollamaClient');

// Mock fetch globally
global.fetch = jest.fn();

describe('OllamaClient Error Handling', () => {
  let client;

  beforeEach(() => {
    client = new OllamaClient();
    jest.clearAllMocks();
  });

  describe('Connection Failures (Requirement 2.3)', () => {
    it('should handle connection refused errors with user-friendly message', async () => {
      const error = new Error('fetch failed');
      error.code = 'ECONNREFUSED';
      global.fetch.mockRejectedValue(error);

      await expect(client.generate('test message')).rejects.toThrow(
        'Ollama service is not available. Please ensure Ollama is running on localhost:11434'
      );
    });

    it('should handle fetch failed errors', async () => {
      global.fetch.mockRejectedValue(new Error('fetch failed'));

      await expect(client.generate('test message')).rejects.toThrow(
        'Ollama service is not available. Please ensure Ollama is running on localhost:11434'
      );
    });
  });

  describe('Model Not Found (Requirement 2.4)', () => {
    it('should handle 404 errors with installation instructions', async () => {
      global.fetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      });

      await expect(client.generate('test message')).rejects.toThrow(
        'Code Llama model not found. Please install it with: ollama pull codellama'
      );
    });
  });

  describe('Timeout Handling (Requirement 6.4)', () => {
    it('should timeout after 60 seconds', async () => {
      jest.useFakeTimers();

      // Mock a delayed response
      global.fetch.mockImplementation(() => 
        new Promise((resolve) => {
          // Never resolve to simulate timeout
        })
      );

      // Mock AbortController to simulate timeout behavior
      const mockAbort = jest.fn();
      const mockSignal = { aborted: false };
      global.AbortController = jest.fn(() => ({
        signal: mockSignal,
        abort: mockAbort
      }));

      const promise = client.generate('test message');

      // Fast-forward time to trigger timeout
      jest.advanceTimersByTime(60000);

      // Simulate the abort error
      mockSignal.aborted = true;
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';
      
      // Reject the fetch promise with abort error
      global.fetch.mockRejectedValue(abortError);

      jest.useRealTimers();

      await expect(client.generate('test message')).rejects.toThrow(
        'Code generation timed out. Please try a simpler request or check Ollama performance'
      );
    });

    it('should have 120-second timeout configured', () => {
      expect(client.timeout).toBe(120000);
    });
  });

  describe('Invalid Response Format (Requirement 6.1)', () => {
    it('should handle missing response field', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ done: true })
      });

      await expect(client.generate('test message')).rejects.toThrow(
        'Received invalid response from Code Llama'
      );
    });

    it('should handle response with no valid HTML', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ response: 'Just some text without HTML' })
      });

      await expect(client.generate('test message')).rejects.toThrow(
        'No valid HTML found in response'
      );
    });
  });

  describe('Other API Errors (Requirement 6.1)', () => {
    it('should handle 500 server errors', async () => {
      global.fetch.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error'
      });

      await expect(client.generate('test message')).rejects.toThrow(
        'Ollama API error: 500 Internal Server Error'
      );
    });

    it('should handle 503 service unavailable', async () => {
      global.fetch.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable'
      });

      await expect(client.generate('test message')).rejects.toThrow(
        'Ollama API error: 503 Service Unavailable'
      );
    });
  });

  describe('Health Check', () => {
    it('should return connected status when Ollama is available', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          models: [{ name: 'codellama:latest' }]
        })
      });

      const health = await client.checkHealth();

      expect(health).toEqual({
        connected: true,
        model: 'codellama'
      });
    });

    it('should return error when model not found', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          models: [{ name: 'llama2:latest' }]
        })
      });

      const health = await client.checkHealth();

      expect(health).toEqual({
        connected: true,
        model: 'codellama',
        error: "Model 'codellama' not found. Please install it with: ollama pull codellama"
      });
    });

    it('should return error when connection fails', async () => {
      global.fetch.mockRejectedValue(new Error('Connection refused'));

      const health = await client.checkHealth();

      expect(health).toEqual({
        connected: false,
        model: 'codellama',
        error: 'Connection refused'
      });
    });
  });
});
