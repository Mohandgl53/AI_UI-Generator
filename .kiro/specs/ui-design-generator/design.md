# Design Document: UI Design Generator

## Overview

The UI Design Generator is a local web application that transforms natural language descriptions into visual UI mockups through an iterative, conversational interface. The system orchestrates three primary components: a Node.js Express backend server, an Ollama API client for LLM-based code generation, and a Puppeteer-based HTML renderer for visual output.

### Core Architecture

The application follows a client-server architecture with clear separation of concerns:

- **Frontend (Vanilla JavaScript)**: Provides a chat-based interface for user interaction, displays conversation history, and renders generated UI mockups as images
- **Backend (Express)**: Orchestrates the generation pipeline, manages conversation state, and coordinates between Ollama and Puppeteer
- **Ollama Integration**: Communicates with local Code Llama model to generate semantic HTML and CSS from natural language
- **Rendering Engine**: Converts generated HTML/CSS into PNG screenshots using headless Chromium via Puppeteer

### Key Design Principles

1. **Local-First**: All processing occurs on localhost without external dependencies
2. **Stateful Conversations**: Maintains context across multiple refinement iterations
3. **Error Resilience**: Graceful degradation with clear error messaging at each integration point
4. **Separation of Concerns**: Modular components with well-defined interfaces

## Architecture

### System Components

```mermaid
graph TB
    User[User Browser]
    Frontend[Chat Interface<br/>index.html + app.js]
    Backend[Express Server<br/>server.js]
    OllamaClient[Ollama Client<br/>ollamaClient.js]
    Renderer[HTML Renderer<br/>htmlRenderer.js]
    ConvMgr[Conversation Manager<br/>conversationManager.js]
    Ollama[Ollama API<br/>localhost:11434]
    Puppeteer[Puppeteer<br/>Headless Chrome]
    
    User -->|HTTP| Frontend
    Frontend -->|POST /api/generate| Backend
    Frontend -->|POST /api/refine| Backend
    Frontend -->|DELETE /api/session| Backend
    Frontend -->|GET /api/health| Backend
    Backend --> OllamaClient
    Backend --> Renderer
    Backend --> ConvMgr
    OllamaClient -->|HTTP| Ollama
    Renderer -->|Control| Puppeteer
    Ollama -->|HTML/CSS| OllamaClient
    Puppeteer -->|PNG| Renderer
```

### Request Flow

#### Initial Design Generation Flow

1. User submits design request through Chat Interface
2. Frontend sends POST to `/api/generate` with user message
3. Backend receives request and passes to Conversation Manager
4. Conversation Manager adds message to history and builds context
5. Ollama Client sends prompt with context to Code Llama model
6. Code Llama returns generated HTML and CSS
7. Backend extracts and validates HTML/CSS from response
8. HTML Renderer creates PNG screenshot using Puppeteer
9. Backend returns JSON response with image data and metadata
10. Frontend displays user message and rendered mockup in chat

#### Refinement Flow

1. User submits refinement request (e.g., "make the button blue")
2. Frontend sends POST to `/api/refine` with message and session context
3. Conversation Manager retrieves previous HTML/CSS from history
4. Ollama Client sends prompt including previous code and refinement request
5. Code Llama returns updated HTML and CSS
6. HTML Renderer generates new PNG screenshot
7. Backend returns updated mockup
8. Frontend displays refinement request and new mockup

### Component Responsibilities

#### Backend Server (server.js)
- Serve static frontend files from `public/` directory
- Expose REST API endpoints for generation, refinement, session management, and health checks
- Coordinate between Ollama Client, HTML Renderer, and Conversation Manager
- Handle error responses and status codes
- Configure Express middleware for JSON parsing and CORS

#### Ollama Client (ollamaClient.js)
- Establish HTTP connection to Ollama API at `localhost:11434`
- Format prompts for Code Llama model with appropriate system instructions
- Send generation requests with conversation context
- Parse responses to extract HTML and CSS code blocks
- Handle Ollama-specific errors (model not found, API unreachable, timeout)
- Configure GPU acceleration parameters for RTX 3060

#### HTML Renderer (htmlRenderer.js)
- Initialize Puppeteer browser instance in headless mode
- Accept HTML and CSS strings as input
- Set viewport to 1200x800 pixels
- Render HTML to PNG format
- Return base64-encoded image data
- Handle rendering errors and timeouts (10-second limit)
- Clean up browser resources after rendering

#### Conversation Manager (conversationManager.js)
- Maintain in-memory conversation history per session
- Store user messages, generated HTML, generated CSS, and timestamps
- Provide context retrieval for refinement requests
- Support session clearing
- Format conversation history for Ollama prompts

## Components and Interfaces

### API Endpoints

#### POST /api/generate
**Purpose**: Generate initial UI mockup from natural language description

**Request Body**:
```json
{
  "message": "string",
  "sessionId": "string (optional)"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "image": "string (base64-encoded PNG)",
  "html": "string",
  "css": "string",
  "message": "string",
  "sessionId": "string",
  "timestamp": "string (ISO 8601)"
}
```

**Error Response** (400/500):
```json
{
  "success": false,
  "error": "string (error message)"
}
```

#### POST /api/refine
**Purpose**: Refine existing design with modification request

**Request Body**:
```json
{
  "message": "string",
  "sessionId": "string (required)"
}
```

**Response**: Same as `/api/generate`

#### DELETE /api/session
**Purpose**: Clear conversation history for a session

**Request Body**:
```json
{
  "sessionId": "string"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Session cleared"
}
```

#### GET /api/health
**Purpose**: Check Ollama connectivity and system status

**Response** (200 OK):
```json
{
  "status": "healthy",
  "ollama": {
    "connected": true,
    "model": "codellama"
  }
}
```

**Response** (503 Service Unavailable):
```json
{
  "status": "unhealthy",
  "ollama": {
    "connected": false,
    "error": "string"
  }
}
```

### Module Interfaces

#### OllamaClient Interface

```javascript
class OllamaClient {
  /**
   * Initialize client with Ollama API endpoint
   * @param {string} baseUrl - Ollama API URL (default: http://localhost:11434)
   * @param {string} model - Model name (default: codellama)
   */
  constructor(baseUrl, model)

  /**
   * Generate HTML/CSS from prompt with conversation context
   * @param {string} userMessage - User's design request
   * @param {Array} conversationHistory - Previous messages and code
   * @returns {Promise<{html: string, css: string}>}
   * @throws {Error} If Ollama is unreachable or model not found
   */
  async generate(userMessage, conversationHistory)

  /**
   * Check if Ollama is available and model is loaded
   * @returns {Promise<{connected: boolean, model: string}>}
   */
  async checkHealth()
}
```

#### HTMLRenderer Interface

```javascript
class HTMLRenderer {
  /**
   * Initialize Puppeteer browser instance
   */
  constructor()

  /**
   * Render HTML and CSS to PNG image
   * @param {string} html - HTML content to render
   * @param {string} css - CSS styles to apply
   * @param {Object} options - Rendering options
   * @param {number} options.width - Viewport width (default: 1200)
   * @param {number} options.height - Viewport height (default: 800)
   * @param {number} options.timeout - Timeout in ms (default: 10000)
   * @returns {Promise<string>} Base64-encoded PNG image
   * @throws {Error} If rendering fails or times out
   */
  async render(html, css, options)

  /**
   * Close browser instance and clean up resources
   */
  async close()
}
```

#### ConversationManager Interface

```javascript
class ConversationManager {
  /**
   * Initialize conversation manager with in-memory storage
   */
  constructor()

  /**
   * Add message to conversation history
   * @param {string} sessionId - Session identifier
   * @param {Object} entry - Conversation entry
   * @param {string} entry.role - 'user' or 'assistant'
   * @param {string} entry.message - Message content
   * @param {string} entry.html - Generated HTML (optional)
   * @param {string} entry.css - Generated CSS (optional)
   */
  addEntry(sessionId, entry)

  /**
   * Get conversation history for session
   * @param {string} sessionId - Session identifier
   * @returns {Array} Conversation history entries
   */
  getHistory(sessionId)

  /**
   * Get most recent generated code from session
   * @param {string} sessionId - Session identifier
   * @returns {Object|null} {html: string, css: string} or null
   */
  getLastGeneration(sessionId)

  /**
   * Clear conversation history for session
   * @param {string} sessionId - Session identifier
   */
  clearSession(sessionId)

  /**
   * Format conversation history for Ollama prompt
   * @param {string} sessionId - Session identifier
   * @returns {string} Formatted conversation context
   */
  formatForPrompt(sessionId)
}
```

### Frontend Interface

#### Chat Interface (app.js)

```javascript
/**
 * Send design generation request
 * @param {string} message - User's design request
 * @returns {Promise<Object>} Response with image and metadata
 */
async function generateDesign(message)

/**
 * Send refinement request
 * @param {string} message - Refinement request
 * @returns {Promise<Object>} Response with updated image
 */
async function refineDesign(message)

/**
 * Clear current session
 */
async function clearSession()

/**
 * Check backend health
 * @returns {Promise<Object>} Health status
 */
async function checkHealth()

/**
 * Display message in chat interface
 * @param {string} message - Message text
 * @param {string} role - 'user' or 'assistant'
 * @param {string} imageData - Base64 image (optional)
 */
function displayMessage(message, role, imageData)

/**
 * Show/hide loading indicator
 * @param {boolean} visible - Whether to show loading state
 */
function setLoading(visible)
```

## Data Models

### Conversation Entry

```javascript
{
  role: 'user' | 'assistant',
  message: string,
  html: string | null,
  css: string | null,
  timestamp: string (ISO 8601)
}
```

### Session State

```javascript
{
  sessionId: string (UUID),
  history: Array<ConversationEntry>,
  createdAt: string (ISO 8601),
  lastActivity: string (ISO 8601)
}
```

### Generation Request

```javascript
{
  message: string,
  sessionId: string | null
}
```

### Generation Response

```javascript
{
  success: boolean,
  image: string (base64-encoded PNG) | null,
  html: string | null,
  css: string | null,
  message: string,
  sessionId: string,
  timestamp: string (ISO 8601),
  error: string | null
}
```

### Ollama Request Payload

```javascript
{
  model: 'codellama',
  prompt: string,
  stream: false,
  options: {
    temperature: number,
    num_gpu: number
  }
}
```

### Ollama Response Payload

```javascript
{
  model: string,
  created_at: string,
  response: string,
  done: boolean
}
```


## Error Handling

### Error Categories

#### 1. Ollama Integration Errors

**Ollama API Unreachable**
- **Cause**: Ollama service not running or network issue
- **Detection**: HTTP connection failure to `localhost:11434`
- **Response**: 503 Service Unavailable
- **Message**: "Ollama service is not available. Please ensure Ollama is running on localhost:11434"
- **Recovery**: User must start Ollama service

**Model Not Found**
- **Cause**: Code Llama model not installed in Ollama
- **Detection**: Ollama API returns model not found error
- **Response**: 503 Service Unavailable
- **Message**: "Code Llama model not found. Please install it with: ollama pull codellama"
- **Recovery**: User must install model

**Generation Timeout**
- **Cause**: Code Llama takes too long to respond
- **Detection**: Request exceeds 60-second timeout
- **Response**: 504 Gateway Timeout
- **Message**: "Code generation timed out. Please try a simpler request or check Ollama performance"
- **Recovery**: Retry with simpler prompt or check system resources

**Invalid Response Format**
- **Cause**: Code Llama returns unexpected response structure
- **Detection**: Response parsing fails or missing expected fields
- **Response**: 500 Internal Server Error
- **Message**: "Received invalid response from Code Llama"
- **Recovery**: Log error details, retry request

#### 2. HTML Rendering Errors

**Invalid HTML Syntax**
- **Cause**: Generated HTML contains syntax errors
- **Detection**: Puppeteer fails to parse HTML
- **Response**: 500 Internal Server Error
- **Message**: "Generated HTML contains syntax errors and cannot be rendered"
- **Recovery**: Log generated HTML, attempt to sanitize and retry

**Rendering Timeout**
- **Cause**: Puppeteer takes longer than 10 seconds to render
- **Detection**: Rendering promise exceeds timeout
- **Response**: 500 Internal Server Error
- **Message**: "HTML rendering timed out after 10 seconds"
- **Recovery**: Kill Puppeteer process, return error to user

**Puppeteer Initialization Failure**
- **Cause**: Cannot launch headless Chrome
- **Detection**: Browser launch fails
- **Response**: 500 Internal Server Error
- **Message**: "Failed to initialize rendering engine"
- **Recovery**: Restart server, check Chromium installation

**Resource Loading Errors**
- **Cause**: Generated HTML references external resources that fail to load
- **Detection**: Puppeteer console errors or network failures
- **Response**: 200 OK (render anyway with missing resources)
- **Message**: Warning logged, partial render returned
- **Recovery**: Render with available resources

#### 3. Session Management Errors

**Invalid Session ID**
- **Cause**: Client provides non-existent session ID
- **Detection**: Session not found in Conversation Manager
- **Response**: 404 Not Found
- **Message**: "Session not found. Please start a new conversation"
- **Recovery**: Client creates new session

**Session Expired**
- **Cause**: Session inactive for extended period (if implementing TTL)
- **Detection**: Session timestamp exceeds TTL
- **Response**: 410 Gone
- **Message**: "Session has expired. Please start a new conversation"
- **Recovery**: Client creates new session

#### 4. Request Validation Errors

**Missing Required Fields**
- **Cause**: Request body missing `message` field
- **Detection**: Request validation fails
- **Response**: 400 Bad Request
- **Message**: "Missing required field: message"
- **Recovery**: Client sends valid request

**Empty Message**
- **Cause**: Message field is empty string or whitespace only
- **Detection**: Message validation fails
- **Response**: 400 Bad Request
- **Message**: "Message cannot be empty"
- **Recovery**: Client sends non-empty message

**Message Too Long**
- **Cause**: Message exceeds reasonable length limit (e.g., 5000 characters)
- **Detection**: Message length validation fails
- **Response**: 400 Bad Request
- **Message**: "Message exceeds maximum length of 5000 characters"
- **Recovery**: Client sends shorter message

### Error Response Format

All errors follow consistent JSON structure:

```javascript
{
  success: false,
  error: string,           // User-friendly error message
  errorCode: string,       // Machine-readable error code
  details: string | null,  // Additional technical details (optional)
  timestamp: string        // ISO 8601 timestamp
}
```

### Error Logging Strategy

- **Client Errors (4xx)**: Log at INFO level with request details
- **Server Errors (5xx)**: Log at ERROR level with full stack trace
- **Ollama Errors**: Log at WARN level with Ollama response details
- **Rendering Errors**: Log at ERROR level with generated HTML snippet

### Frontend Error Display

- Display errors inline in chat conversation thread
- Use distinct styling (red background, error icon) for error messages
- Provide actionable guidance when possible (e.g., "Check that Ollama is running")
- Allow user to retry failed requests
- Show health check status in UI header

## Testing Strategy

### Testing Approach

This application is primarily integration-heavy, involving external services (Ollama API), browser automation (Puppeteer), UI rendering, and stateful I/O operations. **Property-based testing is not applicable** for this system because:

1. **External Service Dependencies**: The core functionality depends on Ollama API behavior, which is non-deterministic and external
2. **UI Rendering**: Puppeteer rendering is a side-effect operation with no pure input/output properties
3. **Stateful Operations**: Conversation management involves mutable state and I/O
4. **Integration-Focused**: The value is in how components integrate, not in pure algorithmic correctness

Instead, we use a combination of **unit tests** for isolated logic and **integration tests** for end-to-end flows.

### Unit Testing

Unit tests focus on isolated, testable logic with mocked dependencies.

#### OllamaClient Unit Tests

**Test Suite**: `ollamaClient.test.js`

1. **Prompt Formatting**
   - Test: Format user message with empty conversation history
   - Test: Format user message with previous context
   - Test: Include system instructions for semantic HTML generation
   - Test: Escape special characters in user messages

2. **Response Parsing**
   - Test: Extract HTML from code blocks with ```html markers
   - Test: Extract CSS from code blocks with ```css markers
   - Test: Handle responses with explanatory text before/after code
   - Test: Handle responses with inline HTML (no code blocks)
   - Test: Return error when no HTML found in response

3. **Error Handling**
   - Test: Throw appropriate error when connection fails (mock network error)
   - Test: Throw appropriate error when model not found (mock 404 response)
   - Test: Throw appropriate error when timeout occurs (mock delayed response)

#### HTMLRenderer Unit Tests

**Test Suite**: `htmlRenderer.test.js`

1. **HTML Preparation**
   - Test: Prepend DOCTYPE when missing
   - Test: Inject CSS into style tag in head
   - Test: Handle HTML without head tag (create one)
   - Test: Preserve existing DOCTYPE and head structure

2. **Viewport Configuration**
   - Test: Set viewport to 1200x800 by default
   - Test: Accept custom viewport dimensions
   - Test: Handle invalid viewport values gracefully

3. **Error Handling**
   - Test: Throw error when HTML is null or empty
   - Test: Throw timeout error when rendering exceeds 10 seconds (mock slow render)
   - Test: Clean up browser resources after error

#### ConversationManager Unit Tests

**Test Suite**: `conversationManager.test.js`

1. **History Management**
   - Test: Add user message to new session
   - Test: Add assistant response with HTML/CSS
   - Test: Retrieve history in chronological order
   - Test: Handle multiple sessions independently

2. **Context Retrieval**
   - Test: Get last generation returns most recent HTML/CSS
   - Test: Get last generation returns null for new session
   - Test: Get last generation ignores user messages

3. **Session Operations**
   - Test: Clear session removes all history
   - Test: Clear non-existent session does not throw error
   - Test: Format history for prompt includes all messages

4. **Prompt Formatting**
   - Test: Format empty history returns base prompt
   - Test: Format history includes user messages and code
   - Test: Format history truncates very long conversations (if implementing limit)

#### Backend Route Unit Tests

**Test Suite**: `server.test.js`

1. **Request Validation**
   - Test: POST /api/generate rejects missing message field
   - Test: POST /api/generate rejects empty message
   - Test: POST /api/generate rejects message exceeding length limit
   - Test: POST /api/refine requires sessionId

2. **Response Format**
   - Test: Successful generation returns correct JSON structure
   - Test: Error responses include success: false and error message
   - Test: Responses include timestamp in ISO 8601 format

3. **Session Management**
   - Test: Generate creates new session when sessionId not provided
   - Test: Refine uses existing session when sessionId provided
   - Test: DELETE /api/session clears session successfully

### Integration Testing

Integration tests verify end-to-end flows with real or mocked external dependencies.

#### Ollama Integration Tests

**Test Suite**: `ollama.integration.test.js`

**Prerequisites**: Ollama running locally with Code Llama installed

1. **Basic Generation**
   - Test: Send simple design request, verify HTML and CSS returned
   - Test: Verify generated HTML contains semantic elements
   - Test: Verify response time is reasonable (< 30 seconds)

2. **Conversation Context**
   - Test: Send initial request, then refinement request
   - Test: Verify refinement includes previous code in context
   - Test: Verify refinement produces modified output

3. **Error Scenarios**
   - Test: Handle Ollama service stopped (start/stop Ollama)
   - Test: Handle invalid model name
   - Test: Handle network timeout (mock slow response)

#### Puppeteer Integration Tests

**Test Suite**: `rendering.integration.test.js`

1. **Basic Rendering**
   - Test: Render simple HTML to PNG
   - Test: Verify PNG dimensions match viewport (1200x800)
   - Test: Verify PNG is valid base64-encoded image

2. **CSS Application**
   - Test: Render HTML with CSS styles applied
   - Test: Verify styles are visible in screenshot (color check)

3. **Edge Cases**
   - Test: Render HTML with invalid CSS (should still render)
   - Test: Render very large HTML document
   - Test: Render HTML with special characters

4. **Error Scenarios**
   - Test: Handle malformed HTML gracefully
   - Test: Handle rendering timeout (mock slow page load)

#### End-to-End API Tests

**Test Suite**: `api.e2e.test.js`

**Prerequisites**: Full application running (server + Ollama + Puppeteer)

1. **Complete Generation Flow**
   - Test: POST /api/generate with design request
   - Test: Verify response contains image, HTML, CSS, sessionId
   - Test: Verify image is valid PNG
   - Test: Verify HTML can be parsed

2. **Complete Refinement Flow**
   - Test: Generate initial design
   - Test: Send refinement request with sessionId
   - Test: Verify new image differs from original
   - Test: Verify conversation history maintained

3. **Session Management Flow**
   - Test: Create session, add multiple messages, clear session
   - Test: Verify cleared session starts fresh

4. **Health Check**
   - Test: GET /api/health returns healthy status
   - Test: Stop Ollama, verify unhealthy status
   - Test: Restart Ollama, verify healthy status

### Frontend Testing

#### Manual Testing Checklist

1. **UI Interaction**
   - [ ] Text input accepts user messages
   - [ ] Submit button sends request
   - [ ] Enter key submits message
   - [ ] Loading indicator appears during generation
   - [ ] Messages display in correct order
   - [ ] Images render correctly in chat
   - [ ] Clear button resets conversation

2. **Error Display**
   - [ ] Ollama unavailable error displays correctly
   - [ ] Rendering error displays correctly
   - [ ] Network error displays correctly
   - [ ] Error messages are user-friendly

3. **Responsive Behavior**
   - [ ] Chat scrolls to bottom on new message
   - [ ] Long messages wrap correctly
   - [ ] Large images scale appropriately
   - [ ] UI works on different screen sizes

#### Automated Frontend Tests (Optional)

**Test Suite**: `frontend.test.js` (using Jest + Testing Library)

1. **Component Rendering**
   - Test: Chat interface renders with input field
   - Test: Messages display with correct alignment
   - Test: Loading indicator shows/hides correctly

2. **User Interactions**
   - Test: Typing in input field updates state
   - Test: Submit button click sends request
   - Test: Clear button clears messages

3. **API Integration**
   - Test: Successful generation displays message and image
   - Test: Error response displays error message
   - Test: Multiple requests maintain conversation order

### Test Execution

**Unit Tests**: Run with `npm test`
- Fast execution (< 5 seconds)
- No external dependencies
- Run on every commit

**Integration Tests**: Run with `npm run test:integration`
- Requires Ollama running locally
- Slower execution (30-60 seconds)
- Run before deployment

**E2E Tests**: Run with `npm run test:e2e`
- Requires full application stack
- Slowest execution (1-2 minutes)
- Run before releases

### Test Coverage Goals

- **Unit Tests**: 80%+ coverage of business logic
- **Integration Tests**: Cover all API endpoints and external integrations
- **E2E Tests**: Cover primary user flows (generate, refine, clear)


## Implementation Details

### Technology Stack

- **Runtime**: Node.js (v18+)
- **Backend Framework**: Express.js (v4.18+)
- **LLM Integration**: Ollama API (HTTP client)
- **Browser Automation**: Puppeteer (v21+)
- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Testing**: Jest (unit/integration tests)

### Dependencies

**Production Dependencies** (`package.json`):
```json
{
  "dependencies": {
    "express": "^4.18.2",
    "puppeteer": "^21.0.0",
    "uuid": "^9.0.0"
  }
}
```

**Development Dependencies**:
```json
{
  "devDependencies": {
    "jest": "^29.0.0",
    "supertest": "^6.3.0",
    "nodemon": "^3.0.0"
  }
}
```

### Configuration

#### Ollama Configuration

**Endpoint**: `http://localhost:11434`
**Model**: `codellama`

**GPU Acceleration** (RTX 3060):
```javascript
{
  options: {
    num_gpu: 1,           // Use GPU acceleration
    num_thread: 8,        // CPU threads for non-GPU operations
    temperature: 0.7      // Balance creativity and consistency
  }
}
```

**Prompt Template**:
```
You are a UI design assistant that generates semantic HTML and CSS code.

Rules:
1. Generate clean, semantic HTML5 code
2. Use modern CSS for styling
3. Do not include explanations, only code
4. Wrap HTML in ```html code blocks
5. Wrap CSS in ```css code blocks
6. Use semantic elements (header, nav, main, section, article, footer)
7. Ensure responsive design principles

User Request: {userMessage}

{conversationContext}

Generate the HTML and CSS:
```

#### Puppeteer Configuration

**Viewport**:
```javascript
{
  width: 1200,
  height: 800,
  deviceScaleFactor: 1
}
```

**Launch Options**:
```javascript
{
  headless: 'new',           // Use new headless mode
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage'
  ]
}
```

**Screenshot Options**:
```javascript
{
  type: 'png',
  encoding: 'base64',
  fullPage: false            // Capture viewport only
}
```

#### Server Configuration

**Port**: `3000` (configurable via `PORT` environment variable)
**Host**: `localhost`
**Static Files**: Serve from `public/` directory

**CORS**: Disabled (local-only application)
**Body Parser**: JSON with 10MB limit

### Code Extraction Logic

The Ollama Client must extract HTML and CSS from Code Llama responses, which may include explanatory text.

**Extraction Algorithm**:

1. **Search for Code Blocks**:
   - Look for ```html...``` and ```css...``` markers
   - Extract content between markers
   - Remove markers from extracted content

2. **Fallback to Tag Detection**:
   - If no code blocks found, search for `<html>` or `<!DOCTYPE html>` tags
   - Extract from first `<` to last `>`
   - Assume remaining content is CSS if present

3. **Validation**:
   - Verify HTML contains at least one opening tag
   - Verify HTML has balanced tags (basic check)
   - CSS is optional (can be empty string)

4. **Normalization**:
   - Trim whitespace from extracted code
   - Ensure HTML has DOCTYPE (prepend if missing)
   - Wrap CSS in `<style>` tag for injection

**Example Extraction**:

Input from Code Llama:
```
Here's a login form design:

```html
<!DOCTYPE html>
<html>
<head><title>Login</title></head>
<body>
  <form><input type="text" placeholder="Username"></form>
</body>
</html>
```

```css
body { font-family: Arial; }
form { max-width: 400px; margin: 0 auto; }
```

This design uses semantic HTML and modern CSS.
```

Extracted Output:
```javascript
{
  html: '<!DOCTYPE html>\n<html>\n<head><title>Login</title></head>\n<body>\n  <form><input type="text" placeholder="Username"></form>\n</body>\n</html>',
  css: 'body { font-family: Arial; }\nform { max-width: 400px; margin: 0 auto; }'
}
```

### Session Management

**Session ID Generation**: Use UUID v4 for unique session identifiers

**Storage**: In-memory Map structure (no persistence)
```javascript
sessions = new Map<string, SessionState>()
```

**Session Lifecycle**:
1. Client sends request without sessionId → Server generates new UUID
2. Server returns sessionId in response
3. Client stores sessionId in memory (not localStorage for privacy)
4. Client includes sessionId in subsequent requests
5. Session cleared on explicit DELETE request or page refresh

**Session Limits** (optional future enhancement):
- Max conversation history: 20 entries
- Session TTL: 1 hour of inactivity
- Max concurrent sessions: 100

### Conversation Context Formatting

When sending refinement requests, include previous context in prompt:

**Format**:
```
Previous Design:

HTML:
```html
{previousHtml}
```

CSS:
```css
{previousCss}
```

User Refinement Request: {userMessage}

Generate the updated HTML and CSS:
```

This ensures Code Llama understands the current state and can make targeted modifications.

### HTML Injection for Rendering

Before rendering with Puppeteer, inject CSS into HTML:

**Injection Algorithm**:
1. Parse HTML to find `<head>` tag
2. If no `<head>`, create one after opening `<html>` tag
3. Insert `<style>{css}</style>` at end of `<head>`
4. If HTML has no `<!DOCTYPE html>`, prepend it
5. Return modified HTML string

**Example**:

Input:
```html
<html>
<head><title>Test</title></head>
<body><h1>Hello</h1></body>
</html>
```

CSS:
```css
h1 { color: blue; }
```

Output:
```html
<!DOCTYPE html>
<html>
<head><title>Test</title><style>h1 { color: blue; }</style></head>
<body><h1>Hello</h1></body>
</html>
```

### Frontend State Management

**State Structure**:
```javascript
{
  sessionId: string | null,
  messages: Array<{
    role: 'user' | 'assistant',
    content: string,
    image: string | null,
    timestamp: Date
  }>,
  isLoading: boolean,
  error: string | null
}
```

**State Updates**:
- User submits message → Add user message, set loading true
- Response received → Add assistant message with image, set loading false
- Error occurs → Set error message, set loading false
- Clear clicked → Reset all state

**Persistence**: No persistence (state lost on page refresh for privacy)

### Performance Considerations

#### Ollama Optimization

- **Model Loading**: Code Llama loads on first request (may take 10-30 seconds)
- **GPU Acceleration**: Ensure `num_gpu: 1` to utilize RTX 3060
- **Context Window**: Limit conversation history to last 10 exchanges to avoid context overflow
- **Temperature**: Use 0.7 for balance between creativity and consistency

#### Puppeteer Optimization

- **Browser Reuse**: Keep single browser instance alive, create new pages per render
- **Resource Blocking**: Block unnecessary resources (fonts, images from external URLs)
- **Timeout**: 10-second hard limit to prevent hanging
- **Cleanup**: Close pages immediately after screenshot to free memory

#### Backend Optimization

- **Concurrent Requests**: Limit to 5 concurrent generation requests (queue others)
- **Memory Management**: Clear old sessions after 1 hour of inactivity
- **Response Streaming**: Consider streaming Ollama responses for faster perceived performance (future enhancement)

### Security Considerations

#### Input Validation

- **Message Length**: Limit to 5000 characters to prevent abuse
- **HTML Sanitization**: Not required (generated HTML rendered in isolated Puppeteer context)
- **Session ID Validation**: Validate UUID format to prevent injection

#### Isolation

- **Puppeteer Sandbox**: Run in sandboxed mode to isolate rendered HTML
- **No External Resources**: Block external network requests in Puppeteer to prevent data exfiltration
- **Local Only**: Bind server to localhost only, no external access

#### Rate Limiting (Future Enhancement)

- Limit requests per session to prevent abuse
- Implement exponential backoff for failed requests

### Deployment

#### Local Development

```bash
# Install dependencies
npm install

# Start Ollama (separate terminal)
ollama serve

# Pull Code Llama model
ollama pull codellama

# Start development server
npm run dev
```

#### Production Build

```bash
# Install production dependencies only
npm install --production

# Start server
npm start
```

#### Environment Variables

```bash
PORT=3000                          # Server port
OLLAMA_URL=http://localhost:11434  # Ollama API endpoint
OLLAMA_MODEL=codellama             # Model name
RENDER_TIMEOUT=10000               # Puppeteer timeout (ms)
VIEWPORT_WIDTH=1200                # Render width
VIEWPORT_HEIGHT=800                # Render height
```

### File Structure

```
ui-generator/
├── server.js                 # Express server entry point
├── package.json              # Dependencies and scripts
├── .env                      # Environment variables (optional)
├── public/                   # Static frontend files
│   ├── index.html           # Chat interface HTML
│   ├── style.css            # Chat interface styles
│   └── app.js               # Frontend JavaScript
├── src/                      # Backend modules
│   ├── ollamaClient.js      # Ollama API integration
│   ├── htmlRenderer.js      # Puppeteer rendering
│   └── conversationManager.js # Session and history management
└── tests/                    # Test files
    ├── ollamaClient.test.js
    ├── htmlRenderer.test.js
    ├── conversationManager.test.js
    ├── server.test.js
    ├── ollama.integration.test.js
    ├── rendering.integration.test.js
    └── api.e2e.test.js
```

### Logging

**Log Levels**:
- **INFO**: Request received, response sent, session created/cleared
- **WARN**: Ollama slow response, rendering timeout warning, session cleanup
- **ERROR**: Ollama connection failed, rendering failed, unexpected errors

**Log Format**:
```
[TIMESTAMP] [LEVEL] [COMPONENT] Message
```

**Example**:
```
[2024-01-15T10:30:45.123Z] [INFO] [OllamaClient] Sending generation request
[2024-01-15T10:30:47.456Z] [INFO] [OllamaClient] Received response (2.3s)
[2024-01-15T10:30:48.789Z] [INFO] [HTMLRenderer] Rendering HTML (1200x800)
[2024-01-15T10:30:49.012Z] [INFO] [HTMLRenderer] Render complete (0.2s)
```

### Future Enhancements

1. **Conversation Persistence**: Save sessions to disk or database
2. **Export Functionality**: Download generated HTML/CSS as files
3. **Live Preview**: Show HTML in iframe alongside PNG
4. **Code Editing**: Allow manual HTML/CSS editing before rendering
5. **Multiple Models**: Support different Ollama models (llama2, mistral)
6. **Streaming Responses**: Stream Ollama output for faster feedback
7. **Design Templates**: Provide starting templates (dashboard, landing page, form)
8. **Responsive Preview**: Show multiple viewport sizes
9. **Dark Mode**: Support dark theme for chat interface
10. **Undo/Redo**: Navigate through design history

## Requirements Traceability

### Requirement 1: Chat-Based Design Generation
- **Architecture**: Request flow diagram shows complete generation pipeline
- **Components**: Backend Server, Ollama Client, HTML Renderer, Chat Interface
- **API**: POST /api/generate endpoint
- **Testing**: E2E test "Complete Generation Flow"

### Requirement 2: Local Ollama Integration
- **Components**: OllamaClient module with localhost:11434 endpoint
- **Configuration**: GPU acceleration settings for RTX 3060
- **Error Handling**: Ollama unreachable and model not found errors
- **API**: GET /api/health endpoint
- **Testing**: Ollama integration tests

### Requirement 3: Conversation History Management
- **Components**: ConversationManager module
- **Data Models**: Session State, Conversation Entry
- **Implementation**: In-memory Map storage with session lifecycle
- **Testing**: ConversationManager unit tests

### Requirement 4: Iterative Design Refinement
- **Architecture**: Refinement flow diagram
- **API**: POST /api/refine endpoint
- **Implementation**: Conversation context formatting with previous code
- **Testing**: E2E test "Complete Refinement Flow"

### Requirement 5: HTML to PNG Rendering
- **Components**: HTMLRenderer module with Puppeteer
- **Configuration**: 1200x800 viewport, 10-second timeout
- **Implementation**: HTML injection and screenshot capture
- **Testing**: Puppeteer integration tests

### Requirement 6: Error Handling
- **Error Handling**: Comprehensive error categories and response format
- **Implementation**: Error logging strategy
- **Frontend**: Error display in chat interface
- **Testing**: Error scenario tests in all test suites

### Requirement 7: Frontend Chat Interface
- **Components**: Chat Interface (index.html, app.js, style.css)
- **Implementation**: Frontend state management
- **API**: All endpoints consumed by frontend
- **Testing**: Frontend manual testing checklist

### Requirement 8: Backend API Endpoints
- **API**: All four endpoints defined with request/response schemas
- **Implementation**: Express route handlers
- **Testing**: API unit tests and E2E tests

### Requirement 9: Local Execution
- **Architecture**: All components run on localhost
- **Configuration**: No external API dependencies
- **Deployment**: Local development and production instructions
- **Testing**: All tests run locally

### Requirement 10: Code Generation Quality
- **Implementation**: Code extraction logic with validation
- **Configuration**: Prompt template with semantic HTML instructions
- **Implementation**: HTML normalization (DOCTYPE prepending)
- **Testing**: OllamaClient response parsing tests

