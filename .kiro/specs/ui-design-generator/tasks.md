# Implementation Plan: UI Design Generator

## Overview

This implementation plan creates a local web application that transforms natural language descriptions into visual UI mockups through an iterative, conversational interface. The system uses Node.js/Express for the backend, Ollama API with Code Llama for HTML/CSS generation, Puppeteer for rendering, and vanilla JavaScript for the frontend.

## Tasks

- [x] 1. Set up project structure and dependencies
  - Create directory structure: `ui-generator/`, `public/`, `src/`
  - Initialize `package.json` with Express, Puppeteer, and UUID dependencies
  - Configure npm scripts for development and production
  - _Requirements: 9.1, 9.2_

- [ ] 2. Implement Conversation Manager module
  - [x] 2.1 Create conversationManager.js with session storage
    - Implement in-memory Map for storing session state
    - Create `addEntry()` method to add messages to conversation history
    - Create `getHistory()` method to retrieve conversation entries
    - Create `getLastGeneration()` method to get most recent HTML/CSS
    - Create `clearSession()` method to reset conversation history
    - Create `formatForPrompt()` method to format history for Ollama
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  
  - [ ]* 2.2 Write unit tests for Conversation Manager
    - Test adding user messages and assistant responses
    - Test retrieving history in chronological order
    - Test handling multiple independent sessions
    - Test clearing sessions
    - Test prompt formatting with empty and populated history
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 3. Implement Ollama Client module
  - [x] 3.1 Create ollamaClient.js with API integration
    - Implement constructor with configurable baseUrl and model name
    - Create `generate()` method to send requests to Ollama API at localhost:11434
    - Implement prompt formatting with system instructions for semantic HTML
    - Implement response parsing to extract HTML from ```html blocks
    - Implement response parsing to extract CSS from ```css blocks
    - Add fallback extraction for responses without code block markers
    - Configure GPU acceleration with `num_gpu: 1` for RTX 3060
    - Set temperature to 0.7 for balanced output
    - _Requirements: 2.1, 2.2, 2.5, 10.1, 10.2, 10.5_
  
  - [x] 3.2 Implement error handling for Ollama integration
    - Handle connection failures with user-friendly error messages
    - Handle model not found errors
    - Implement 60-second timeout for generation requests
    - Handle invalid response format errors
    - _Requirements: 2.3, 2.4, 6.1, 6.4_
  
  - [x] 3.3 Create checkHealth() method for Ollama connectivity
    - Implement health check endpoint call to Ollama API
    - Return connection status and model information
    - _Requirements: 2.3, 8.5_
  
  - [ ]* 3.4 Write unit tests for Ollama Client
    - Test prompt formatting with empty and populated conversation history
    - Test HTML extraction from code blocks
    - Test CSS extraction from code blocks
    - Test fallback extraction without code block markers
    - Test error handling with mocked network failures
    - _Requirements: 2.1, 2.2, 10.2_

- [x] 4. Checkpoint - Ensure core modules are working
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implement HTML Renderer module
  - [x] 5.1 Create htmlRenderer.js with Puppeteer integration
    - Implement constructor to initialize Puppeteer browser instance
    - Configure headless mode with new headless Chrome
    - Set launch args: --no-sandbox, --disable-setuid-sandbox, --disable-dev-shm-usage
    - Create `render()` method accepting HTML, CSS, and options
    - Set viewport to 1200x800 pixels
    - Implement HTML injection to insert CSS into style tag in head
    - Prepend DOCTYPE if missing from HTML
    - Capture PNG screenshot with base64 encoding
    - Implement 10-second timeout for rendering
    - Create `close()` method to clean up browser resources
    - _Requirements: 5.1, 5.2, 5.3, 5.5, 10.3_
  
  - [x] 5.2 Implement error handling for rendering
    - Handle invalid HTML syntax errors
    - Handle rendering timeout errors
    - Handle Puppeteer initialization failures
    - Log warnings for resource loading errors but continue rendering
    - _Requirements: 5.4, 6.3_
  
  - [ ]* 5.3 Write unit tests for HTML Renderer
    - Test HTML preparation (DOCTYPE prepending, CSS injection)
    - Test viewport configuration (default and custom dimensions)
    - Test error handling with null/empty HTML
    - Test timeout handling with mocked slow render
    - Test resource cleanup after errors
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [ ] 6. Implement Express backend server
  - [x] 6.1 Create server.js with Express setup
    - Initialize Express application
    - Configure JSON body parser with 10MB limit
    - Serve static files from `public/` directory
    - Configure server to listen on port 3000 (or PORT env variable)
    - Bind to localhost only for security
    - Initialize OllamaClient, HTMLRenderer, and ConversationManager instances
    - _Requirements: 9.1, 9.2, 9.3_
  
  - [x] 6.2 Implement POST /api/generate endpoint
    - Validate request body contains `message` field
    - Validate message is not empty and under 5000 characters
    - Generate or use provided sessionId (UUID v4)
    - Add user message to conversation history
    - Call OllamaClient.generate() with message and conversation context
    - Extract HTML and CSS from Ollama response
    - Call HTMLRenderer.render() to generate PNG screenshot
    - Add assistant response to conversation history
    - Return JSON response with image (base64), HTML, CSS, sessionId, timestamp
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 8.1, 8.2_
  
  - [x] 6.3 Implement POST /api/refine endpoint
    - Validate request body contains `message` and `sessionId` fields
    - Validate message is not empty and under 5000 characters
    - Retrieve conversation history for sessionId
    - Get last generated HTML/CSS from conversation
    - Format refinement prompt with previous code and user request
    - Call OllamaClient.generate() with refinement context
    - Render updated HTML/CSS to PNG
    - Add refinement request and response to conversation history
    - Return JSON response with updated image and metadata
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 8.3_
  
  - [x] 6.4 Implement DELETE /api/session endpoint
    - Validate request body contains `sessionId` field
    - Call ConversationManager.clearSession() with sessionId
    - Return success response
    - _Requirements: 3.5, 8.4_
  
  - [x] 6.5 Implement GET /api/health endpoint
    - Call OllamaClient.checkHealth()
    - Return status object with Ollama connectivity and model information
    - Return 503 status if Ollama is unavailable
    - _Requirements: 2.3, 8.5_
  
  - [x] 6.6 Implement error handling middleware
    - Handle validation errors (400 Bad Request)
    - Handle session not found errors (404 Not Found)
    - Handle Ollama errors (503 Service Unavailable)
    - Handle rendering errors (500 Internal Server Error)
    - Handle timeout errors (504 Gateway Timeout)
    - Return consistent error JSON format with success: false, error message, errorCode, timestamp
    - Log errors with appropriate levels (INFO for 4xx, ERROR for 5xx)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  
  - [ ]* 6.7 Write unit tests for server endpoints
    - Test POST /api/generate with valid request
    - Test POST /api/generate rejects missing message field
    - Test POST /api/generate rejects empty message
    - Test POST /api/generate rejects message exceeding 5000 characters
    - Test POST /api/refine requires sessionId
    - Test DELETE /api/session clears session successfully
    - Test error response format consistency
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 7. Checkpoint - Ensure backend is functional
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement frontend chat interface HTML structure
  - [x] 8.1 Create public/index.html
    - Create HTML5 document structure with DOCTYPE
    - Add head section with title "UI Design Generator"
    - Link to style.css and app.js
    - Create chat container div for conversation thread
    - Create message input field for user text entry
    - Create submit button for sending messages
    - Create clear button to reset conversation
    - Add loading indicator element (hidden by default)
    - Add health status indicator in header
    - _Requirements: 7.1, 7.2, 7.5, 9.2_

- [ ] 9. Implement frontend chat interface styling
  - [x] 9.1 Create public/style.css
    - Style chat container with scrollable overflow
    - Style user messages aligned to right with distinct background
    - Style assistant messages aligned to left with mockup images
    - Style input field and buttons with modern appearance
    - Style loading indicator with animation
    - Style error messages with red background and error icon
    - Implement responsive layout for different screen sizes
    - Add auto-scroll behavior to show latest messages
    - _Requirements: 7.2, 7.4, 6.5_

- [ ] 10. Implement frontend chat interface JavaScript
  - [x] 10.1 Create public/app.js with state management
    - Initialize application state: sessionId, messages array, isLoading, error
    - Implement state update functions for adding messages and setting loading state
    - Store sessionId in memory (not localStorage)
    - _Requirements: 7.1, 7.2_
  
  - [x] 10.2 Implement generateDesign() function
    - Create async function to send POST request to /api/generate
    - Include message and sessionId in request body
    - Handle response and extract image, HTML, CSS, sessionId
    - Update state with new sessionId from response
    - Return response object
    - _Requirements: 1.1, 1.4, 8.1, 8.2_
  
  - [x] 10.3 Implement refineDesign() function
    - Create async function to send POST request to /api/refine
    - Include message and sessionId in request body
    - Handle response and extract updated image and metadata
    - Return response object
    - _Requirements: 4.1, 4.2, 4.3, 8.3_
  
  - [x] 10.4 Implement clearSession() function
    - Create async function to send DELETE request to /api/session
    - Include sessionId in request body
    - Reset local state (sessionId, messages array)
    - Clear conversation display
    - _Requirements: 3.5, 7.5, 8.4_
  
  - [x] 10.5 Implement checkHealth() function
    - Create async function to send GET request to /api/health
    - Update health status indicator in UI
    - Return health status object
    - _Requirements: 8.5_
  
  - [x] 10.6 Implement displayMessage() function
    - Accept message text, role (user/assistant), and optional image data
    - Create message element with appropriate styling based on role
    - If image data provided, create img element with base64 source
    - Append message to chat container
    - Scroll chat container to bottom
    - _Requirements: 1.5, 7.2, 7.4_
  
  - [x] 10.7 Implement setLoading() function
    - Show/hide loading indicator based on boolean parameter
    - Disable input field and buttons during loading
    - _Requirements: 7.3_
  
  - [x] 10.8 Implement error display functionality
    - Create function to display error messages inline in chat
    - Style error messages with red background and error icon
    - Include actionable guidance in error messages
    - _Requirements: 6.5_
  
  - [x] 10.9 Wire up event handlers
    - Add submit button click handler to call generateDesign() or refineDesign()
    - Add Enter key handler on input field to submit message
    - Add clear button click handler to call clearSession()
    - Call checkHealth() on page load to verify backend connectivity
    - _Requirements: 7.1, 7.3, 7.5_

- [ ] 11. Integration and final wiring
  - [x] 11.1 Test complete generation flow end-to-end
    - Start Ollama service with Code Llama model
    - Start Express server
    - Open frontend in browser
    - Submit design request and verify mockup displays
    - Verify conversation history maintained
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 9.1_
  
  - [x] 11.2 Test refinement flow end-to-end
    - Generate initial design
    - Submit refinement request
    - Verify updated mockup displays
    - Verify previous context preserved
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  
  - [x] 11.3 Test error scenarios
    - Stop Ollama and verify error message displays
    - Submit invalid request and verify validation error
    - Test rendering timeout scenario
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  
  - [ ]* 11.4 Write integration tests
    - Test Ollama integration with real Code Llama model
    - Test Puppeteer rendering with sample HTML/CSS
    - Test complete API flow from request to response
    - _Requirements: 1.1, 2.1, 5.1_
  
  - [ ]* 11.5 Write end-to-end API tests
    - Test POST /api/generate returns valid response
    - Test POST /api/refine with existing session
    - Test session management flow (create, use, clear)
    - Test GET /api/health with Ollama running and stopped
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 12. Final checkpoint - Ensure complete application works
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- The design specifies JavaScript/Node.js, so all implementation uses this stack
- Ollama must be running locally with Code Llama model installed before testing
- All components run on localhost without external dependencies
