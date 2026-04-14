const puppeteer = require('puppeteer');

/**
 * HTMLRenderer - Converts HTML and CSS to PNG screenshots using Puppeteer
 * 
 * Validates Requirements: 5.1, 5.2, 5.3, 5.5, 10.3
 */
class HTMLRenderer {
  /**
   * Initialize Puppeteer browser instance
   */
  constructor() {
    this.browser = null;
  }

  /**
   * Initialize the browser instance with configured launch options
   * @private
   * @throws {Error} If Puppeteer fails to initialize
   */
  async _initBrowser() {
    if (!this.browser) {
      try {
        this.browser = await puppeteer.launch({
          headless: 'new', // Use new headless Chrome mode
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage'
          ]
        });
      } catch (error) {
        throw new Error(`Failed to initialize rendering engine: ${error.message}`);
      }
    }
  }

  /**
   * Render HTML and CSS to PNG image
   * 
   * @param {string} html - HTML content to render
   * @param {string} css - CSS styles to apply
   * @param {Object} options - Rendering options
   * @param {number} options.width - Viewport width (default: 1200)
   * @param {number} options.height - Viewport height (default: 800)
   * @param {number} options.timeout - Timeout in ms (default: 10000)
   * @returns {Promise<string>} Base64-encoded PNG image
   * @throws {Error} If rendering fails or times out
   */
  async render(html, css = '', options = {}) {
    const {
      width = 1200,
      height = 800,
      timeout = 10000
    } = options;

    // Validate inputs
    if (!html || typeof html !== 'string' || html.trim() === '') {
      throw new Error('HTML content is required and cannot be empty');
    }

    let page = null;

    try {
      // Ensure browser is initialized
      await this._initBrowser();

      // Create a new page
      page = await this.browser.newPage();

      // Listen for console messages and resource errors (log warnings but continue)
      page.on('console', msg => {
        if (msg.type() === 'error') {
          console.warn(`[HTMLRenderer] Browser console error: ${msg.text()}`);
        }
      });

      page.on('pageerror', error => {
        console.warn(`[HTMLRenderer] Page error: ${error.message}`);
      });

      page.on('requestfailed', request => {
        console.warn(`[HTMLRenderer] Resource loading failed: ${request.url()} - ${request.failure().errorText}`);
      });

      try {
        // Set viewport to specified dimensions
        await page.setViewport({
          width,
          height,
          deviceScaleFactor: 1
        });

        // Prepare HTML with injected CSS
        const preparedHTML = this._injectCSS(html, css);

        // Set content with timeout
        await page.setContent(preparedHTML, {
          waitUntil: 'networkidle0',
          timeout
        });

        // Capture screenshot as base64-encoded PNG
        const screenshot = await page.screenshot({
          type: 'png',
          encoding: 'base64',
          fullPage: false // Capture viewport only
        });

        // Close the page to free resources
        await page.close();

        return screenshot;
      } catch (error) {
        // Ensure page is closed even on error
        if (page) {
          await page.close().catch(() => {});
        }
        throw error;
      }
    } catch (error) {
      // Handle specific error types with appropriate messages
      if (error.message.includes('timeout') || error.message.includes('Navigation timeout')) {
        throw new Error('HTML rendering timed out after 10 seconds');
      }

      if (error.message.includes('Failed to initialize rendering engine')) {
        // Re-throw Puppeteer initialization errors as-is
        throw error;
      }

      // Generic rendering failure
      throw new Error(`Failed to render HTML: ${error.message}`);
    }
  }

  /**
   * Inject CSS into HTML head section
   * Prepends DOCTYPE if missing
   * 
   * @param {string} html - Original HTML content
   * @param {string} css - CSS styles to inject
   * @returns {string} Modified HTML with injected CSS
   * @private
   */
  _injectCSS(html, css) {
    let modifiedHTML = html.trim();
    let hasDoctype = modifiedHTML.toLowerCase().startsWith('<!doctype');

    // If CSS is provided, inject it into the head
    if (css && css.trim() !== '') {
      const styleTag = `<style>${css}</style>`;

      // Find the head tag
      const headMatch = modifiedHTML.match(/<head[^>]*>/i);
      
      if (headMatch) {
        // Insert style tag after opening head tag
        const headEndIndex = headMatch.index + headMatch[0].length;
        modifiedHTML = 
          modifiedHTML.slice(0, headEndIndex) +
          styleTag +
          modifiedHTML.slice(headEndIndex);
      } else {
        // No head tag found, create one after opening html tag
        const htmlMatch = modifiedHTML.match(/<html[^>]*>/i);
        
        if (htmlMatch) {
          const htmlEndIndex = htmlMatch.index + htmlMatch[0].length;
          modifiedHTML = 
            modifiedHTML.slice(0, htmlEndIndex) +
            `<head>${styleTag}</head>` +
            modifiedHTML.slice(htmlEndIndex);
        } else {
          // No html tag either, wrap everything (without DOCTYPE yet)
          modifiedHTML = `<html><head>${styleTag}</head><body>${modifiedHTML}</body></html>`;
          hasDoctype = false; // Ensure DOCTYPE is added
        }
      }
    }

    // Prepend DOCTYPE if missing (do this after all modifications)
    if (!hasDoctype) {
      modifiedHTML = '<!DOCTYPE html>\n' + modifiedHTML;
    }

    return modifiedHTML;
  }

  /**
   * Close browser instance and clean up resources
   */
  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

module.exports = HTMLRenderer;
