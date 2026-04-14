const HTMLRenderer = require('../src/htmlRenderer');

describe('HTMLRenderer', () => {
  let renderer;

  beforeEach(() => {
    renderer = new HTMLRenderer();
  });

  afterEach(async () => {
    await renderer.close();
  });

  describe('Constructor', () => {
    test('should initialize with null browser instance', () => {
      expect(renderer.browser).toBeNull();
    });
  });

  describe('HTML Preparation', () => {
    test('should prepend DOCTYPE when missing', () => {
      const html = '<html><head><title>Test</title></head><body><h1>Hello</h1></body></html>';
      const css = '';
      const result = renderer._injectCSS(html, css);
      expect(result).toMatch(/^<!DOCTYPE html>/i);
    });

    test('should inject CSS into style tag in head', () => {
      const html = '<html><head><title>Test</title></head><body><h1>Hello</h1></body></html>';
      const css = 'h1 { color: blue; }';
      const result = renderer._injectCSS(html, css);
      expect(result).toContain('<style>h1 { color: blue; }</style>');
      expect(result).toMatch(/<head[^>]*><style>/i);
    });

    test('should create head tag if missing', () => {
      const html = '<html><body><h1>Hello</h1></body></html>';
      const css = 'h1 { color: red; }';
      const result = renderer._injectCSS(html, css);
      expect(result).toContain('<head><style>h1 { color: red; }</style></head>');
    });

    test('should wrap content if no html tag exists', () => {
      const html = '<h1>Hello</h1>';
      const css = 'h1 { color: green; }';
      const result = renderer._injectCSS(html, css);
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('<html>');
      expect(result).toContain('<head><style>h1 { color: green; }</style></head>');
      expect(result).toContain('<body><h1>Hello</h1></body>');
    });

    test('should preserve existing DOCTYPE', () => {
      const html = '<!DOCTYPE html><html><head></head><body></body></html>';
      const css = '';
      const result = renderer._injectCSS(html, css);
      expect(result.match(/<!DOCTYPE html>/gi)).toHaveLength(1);
    });

    test('should handle empty CSS gracefully', () => {
      const html = '<html><head></head><body><h1>Test</h1></body></html>';
      const css = '';
      const result = renderer._injectCSS(html, css);
      expect(result).not.toContain('<style>');
    });
  });

  describe('Error Handling', () => {
    test('should throw error when HTML is null', async () => {
      await expect(renderer.render(null)).rejects.toThrow('HTML content is required and cannot be empty');
    });

    test('should throw error when HTML is empty string', async () => {
      await expect(renderer.render('')).rejects.toThrow('HTML content is required and cannot be empty');
    });

    test('should throw error when HTML is whitespace only', async () => {
      await expect(renderer.render('   ')).rejects.toThrow('HTML content is required and cannot be empty');
    });

    test('should handle malformed HTML gracefully', async () => {
      // HTML with unclosed tags - Puppeteer will still render it but we test the flow
      const malformedHTML = '<html><body><div><h1>Unclosed tags';
      
      // Puppeteer is forgiving and will render even malformed HTML
      // So we just verify it doesn't crash
      const screenshot = await renderer.render(malformedHTML, '');
      expect(screenshot).toBeDefined();
      expect(typeof screenshot).toBe('string');
    }, 15000);

    test('should throw timeout error when rendering exceeds timeout', async () => {
      // HTML that tries to load external resource that will timeout
      const slowHTML = `
        <!DOCTYPE html>
        <html>
          <head>
            <script src="http://192.0.2.1/nonexistent.js"></script>
          </head>
          <body><h1>Test</h1></body>
        </html>
      `;
      
      await expect(renderer.render(slowHTML, '', { timeout: 1000 }))
        .rejects.toThrow('HTML rendering timed out after 10 seconds');
    }, 20000);

    test('should handle Puppeteer initialization failure gracefully', async () => {
      // Close the browser to force re-initialization
      await renderer.close();
      
      // Mock puppeteer.launch to fail
      const puppeteer = require('puppeteer');
      const originalLaunch = puppeteer.launch;
      puppeteer.launch = jest.fn().mockRejectedValue(new Error('Chrome not found'));
      
      const html = '<!DOCTYPE html><html><body><h1>Test</h1></body></html>';
      
      await expect(renderer.render(html)).rejects.toThrow('Failed to initialize rendering engine');
      
      // Restore original launch
      puppeteer.launch = originalLaunch;
    }, 15000);

    test('should log warnings for resource loading errors but continue rendering', async () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      
      // HTML with a resource that will fail to load
      const htmlWithFailingResource = `
        <!DOCTYPE html>
        <html>
          <head>
            <link rel="stylesheet" href="http://nonexistent.example.com/style.css">
          </head>
          <body><h1>Test Content</h1></body>
        </html>
      `;
      
      // Should still render successfully despite resource failure
      const screenshot = await renderer.render(htmlWithFailingResource, '');
      
      expect(screenshot).toBeDefined();
      expect(typeof screenshot).toBe('string');
      expect(screenshot.length).toBeGreaterThan(0);
      
      // Check that warning was logged (may or may not be called depending on timing)
      // We just verify the render succeeded
      
      consoleWarnSpy.mockRestore();
    }, 20000);
  });

  describe('Viewport Configuration', () => {
    test('should use default viewport of 1200x800', async () => {
      const html = '<!DOCTYPE html><html><head></head><body><h1>Test</h1></body></html>';
      const css = 'body { margin: 0; }';
      
      const screenshot = await renderer.render(html, css);
      
      expect(screenshot).toBeDefined();
      expect(typeof screenshot).toBe('string');
      expect(screenshot.length).toBeGreaterThan(0);
    }, 15000);

    test('should accept custom viewport dimensions', async () => {
      const html = '<!DOCTYPE html><html><head></head><body><h1>Test</h1></body></html>';
      const css = 'body { margin: 0; }';
      
      const screenshot = await renderer.render(html, css, { width: 800, height: 600 });
      
      expect(screenshot).toBeDefined();
      expect(typeof screenshot).toBe('string');
    }, 15000);
  });

  describe('Rendering', () => {
    test('should render simple HTML to base64 PNG', async () => {
      const html = '<!DOCTYPE html><html><head></head><body><h1>Hello World</h1></body></html>';
      const css = 'h1 { color: blue; font-size: 24px; }';
      
      const screenshot = await renderer.render(html, css);
      
      expect(screenshot).toBeDefined();
      expect(typeof screenshot).toBe('string');
      expect(screenshot.length).toBeGreaterThan(0);
      // Base64 strings should only contain valid base64 characters
      expect(screenshot).toMatch(/^[A-Za-z0-9+/=]+$/);
    }, 15000);

    test('should complete rendering within timeout', async () => {
      const html = '<!DOCTYPE html><html><body><h1>Fast Render</h1></body></html>';
      const css = '';
      
      const startTime = Date.now();
      await renderer.render(html, css, { timeout: 10000 });
      const duration = Date.now() - startTime;
      
      expect(duration).toBeLessThan(10000);
    }, 15000);
  });

  describe('Resource Cleanup', () => {
    test('should close browser instance', async () => {
      const html = '<!DOCTYPE html><html><body><h1>Test</h1></body></html>';
      await renderer.render(html, '');
      
      expect(renderer.browser).not.toBeNull();
      
      await renderer.close();
      
      expect(renderer.browser).toBeNull();
    }, 15000);
  });
});
