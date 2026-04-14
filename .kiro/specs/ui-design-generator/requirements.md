# Requirements Document

## Introduction

The UI Design Generator is a local web application that enables developers to generate UI mockups through natural language descriptions. The system integrates with Ollama running Code Llama locally to convert conversational input into semantic HTML and CSS, then renders visual previews as PNG images. The application supports iterative refinement, allowing developers to modify designs through follow-up requests while maintaining conversation context.

## Glossary

- **UI_Generator**: The complete web application system including frontend and backend
- **Chat_Interface**: The frontend component that displays conversation and generated mockups
- **Backend_Server**: The Node.js Express server that orchestrates generation and rendering
- **Ollama_Client**: The component that communicates with the local Ollama API
- **Code_Llama**: The local LLM model running on Ollama that generates HTML and CSS
- **HTML_Renderer**: The Puppeteer-based component that converts HTML to PNG screenshots
- **Conversation_History**: The stored sequence of user messages and generated designs
- **Design_Request**: A user message describing desired UI elements or modifications
- **UI_Mockup**: The generated HTML, CSS, and rendered PNG image
- **Refinement_Request**: A user message requesting changes to an existing design

## Requirements

### Requirement 1: Chat-Based Design Generation

**User Story:** As a developer, I want to describe my app idea in natural language, so that I can quickly visualize UI concepts without writing code.

#### Acceptance Criteria

1. WHEN a Design_Request is submitted, THE Backend_Server SHALL send the request to Code_Llama via the Ollama_Client
2. WHEN Code_Llama returns generated code, THE Backend_Server SHALL extract valid HTML and CSS from the response
3. WHEN HTML and CSS are extracted, THE HTML_Renderer SHALL convert them to a PNG screenshot using Puppeteer
4. WHEN the PNG is generated, THE Backend_Server SHALL return the image and message to the Chat_Interface
5. THE Chat_Interface SHALL display user messages and corresponding UI_Mockup images in chronological order

### Requirement 2: Local Ollama Integration

**User Story:** As a developer, I want the system to use my local Ollama installation with Code Llama, so that I can generate designs without cloud dependencies.

#### Acceptance Criteria

1. THE Ollama_Client SHALL connect to the local Ollama API endpoint
2. THE Ollama_Client SHALL use the Code Llama model for generation requests
3. WHEN the Ollama API is unreachable, THE Backend_Server SHALL return an error message indicating Ollama is not available
4. WHEN Code Llama is not installed, THE Backend_Server SHALL return an error message indicating the model is missing
5. THE Backend_Server SHALL configure requests to utilize GPU acceleration on the RTX 3060

### Requirement 3: Conversation History Management

**User Story:** As a developer, I want the system to remember previous messages in the conversation, so that refinement requests build upon existing designs rather than starting fresh.

#### Acceptance Criteria

1. THE Backend_Server SHALL maintain Conversation_History for each chat session
2. WHEN a new Design_Request is received, THE Backend_Server SHALL include previous messages in the context sent to Code_Llama
3. WHEN a Refinement_Request is received, THE Backend_Server SHALL include the most recent generated HTML and CSS in the context
4. THE Conversation_History SHALL store user messages, generated HTML, generated CSS, and timestamps
5. WHEN a session is cleared, THE Backend_Server SHALL reset the Conversation_History to empty

### Requirement 4: Iterative Design Refinement

**User Story:** As a developer, I want to request specific changes to generated designs, so that I can refine the UI without describing the entire layout again.

#### Acceptance Criteria

1. WHEN a Refinement_Request is submitted, THE Backend_Server SHALL include the previous UI_Mockup code in the prompt to Code_Llama
2. WHEN Code_Llama generates updated code, THE HTML_Renderer SHALL render the modified design to a new PNG
3. THE Chat_Interface SHALL display the updated UI_Mockup below the Refinement_Request
4. WHEN a Refinement_Request references specific elements like "sidebar" or "toggle", THE Backend_Server SHALL preserve context about those elements from previous generations
5. THE Backend_Server SHALL support multiple sequential refinements within a single conversation

### Requirement 5: HTML to PNG Rendering

**User Story:** As a developer, I want generated HTML rendered as images in the chat, so that I can see visual previews without opening separate files.

#### Acceptance Criteria

1. THE HTML_Renderer SHALL use Puppeteer to render HTML and CSS to PNG format
2. WHEN rendering HTML, THE HTML_Renderer SHALL set a viewport size of 1200x800 pixels
3. WHEN rendering completes, THE HTML_Renderer SHALL return the PNG as a base64-encoded string or file path
4. WHEN HTML contains invalid syntax, THE HTML_Renderer SHALL return an error indicating rendering failed
5. THE HTML_Renderer SHALL complete rendering within 10 seconds or return a timeout error

### Requirement 6: Error Handling

**User Story:** As a developer, I want clear error messages when generation fails, so that I can understand what went wrong and take corrective action.

#### Acceptance Criteria

1. WHEN the Ollama API returns an error, THE Backend_Server SHALL return a user-friendly error message to the Chat_Interface
2. WHEN Code_Llama generates invalid HTML, THE Backend_Server SHALL return an error indicating the generated code could not be parsed
3. WHEN Puppeteer fails to render, THE Backend_Server SHALL return an error indicating rendering failed with the reason
4. WHEN network timeouts occur, THE Backend_Server SHALL return an error indicating the request timed out
5. THE Chat_Interface SHALL display error messages inline in the conversation thread

### Requirement 7: Frontend Chat Interface

**User Story:** As a developer, I want a simple chat interface to interact with the generator, so that I can focus on describing designs rather than navigating complex UI.

#### Acceptance Criteria

1. THE Chat_Interface SHALL provide a text input field for entering Design_Requests and Refinement_Requests
2. THE Chat_Interface SHALL display a scrollable conversation thread showing all messages and UI_Mockups
3. WHEN a message is submitted, THE Chat_Interface SHALL display a loading indicator until the response is received
4. THE Chat_Interface SHALL display user messages aligned to one side and generated UI_Mockups aligned to the other
5. THE Chat_Interface SHALL provide a button to clear the conversation and start fresh

### Requirement 8: Backend API Endpoints

**User Story:** As a frontend developer, I want well-defined API endpoints, so that I can integrate the chat interface with the backend services.

#### Acceptance Criteria

1. THE Backend_Server SHALL expose a POST endpoint at /api/generate that accepts Design_Requests
2. WHEN /api/generate receives a request, THE Backend_Server SHALL return a JSON response containing the generated image and message metadata
3. THE Backend_Server SHALL expose a POST endpoint at /api/refine that accepts Refinement_Requests with conversation context
4. THE Backend_Server SHALL expose a DELETE endpoint at /api/session that clears Conversation_History
5. THE Backend_Server SHALL expose a GET endpoint at /api/health that returns the status of Ollama connectivity

### Requirement 9: Local Execution

**User Story:** As a developer, I want the entire application to run locally, so that I can use it without internet connectivity or cloud service dependencies.

#### Acceptance Criteria

1. THE UI_Generator SHALL run entirely on localhost without requiring external API calls
2. THE Backend_Server SHALL serve the Chat_Interface static files from the local filesystem
3. THE Ollama_Client SHALL connect only to localhost Ollama instances
4. THE HTML_Renderer SHALL execute Puppeteer in local headless mode without external resources
5. THE UI_Generator SHALL function without internet connectivity after initial npm package installation

### Requirement 10: Code Generation Quality

**User Story:** As a developer, I want generated HTML to be semantic and well-structured, so that the mockups accurately represent modern web UI patterns.

#### Acceptance Criteria

1. WHEN Code_Llama generates HTML, THE Backend_Server SHALL validate that the response contains opening and closing HTML tags
2. THE Backend_Server SHALL extract only HTML and CSS content from Code_Llama responses, ignoring explanatory text
3. WHEN generated HTML lacks a DOCTYPE, THE Backend_Server SHALL prepend a standard HTML5 DOCTYPE declaration
4. WHEN generated code lacks CSS, THE Backend_Server SHALL render the HTML with default browser styling
5. THE Backend_Server SHALL configure Code_Llama prompts to request semantic HTML5 elements and modern CSS
