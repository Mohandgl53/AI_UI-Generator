# UI Design Generator

A local web application that lets developers generate UI mockups through natural language descriptions. Powered by Code Llama running locally via Ollama, with Puppeteer rendering generated HTML to PNG images.

## What It Does

You describe your app idea in plain English — like "a dashboard with a sidebar and dark theme" — and the app generates a visual mockup image. You can keep refining it conversationally until it matches your vision.

## Tech Stack

- **Backend** — Node.js + Express
- **AI Model** — Code Llama via Ollama (runs locally on your GPU)
- **Rendering** — Puppeteer (HTML to PNG screenshots)
- **Frontend** — Vanilla JavaScript chat interface

## Requirements

- Node.js 18+
- Ollama installed and running
- Code Llama model pulled (`ollama pull codellama`)
- NVIDIA GPU recommended (tested on RTX 3060 12GB)

## Project Structure

```
ui-generator/
├── server.js                  # Express server and API routes
├── package.json               # Dependencies
├── public/
│   ├── index.html             # Chat interface
│   ├── style.css              # Frontend styles
│   └── app.js                 # Frontend JavaScript
└── src/
    ├── ollamaClient.js        # Ollama API integration
    ├── htmlRenderer.js        # Puppeteer HTML to PNG renderer
    └── conversationManager.js # Conversation history management
```

## Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/ui-generator
   cd ui-generator
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Make sure Ollama is running:**
   ```bash
   ollama serve
   ```

4. **Start the server:**
   ```bash
   node server.js
   ```

5. **Open your browser at** `http://localhost:3000`

## Usage

Type a description of the UI you want to generate in the chat box. For best results, be specific:

**Good prompt:**
```
A to do list with a text input at the top, an add button next to it, 
and a list of three sample tasks with checkboxes. Light gray background, 
clean modern design.
```

**Too vague:**
```
to do list app
```

Once a mockup is generated, you can refine it:
- "Make it dark theme and add a sidebar"
- "Move the input field to the bottom"
- "Add a delete button to each task"

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/generate` | Generate UI from a prompt |
| POST | `/api/refine` | Refine existing design |
| DELETE | `/api/session` | Clear conversation history |
| GET | `/api/health` | Check Ollama connectivity |

## Configuration

- The app connects to Ollama at `localhost:11434` by default
- Generation timeout is set to 120 seconds to allow Code Llama enough time on consumer GPUs
- Rendered mockups use a viewport of 1200x800 pixels

## Troubleshooting

**"Code generation timed out"** — Make sure Ollama is running (`ollama serve`) and try a more specific, simpler prompt.

**"Ollama is not available"** — Start Ollama with `ollama serve` before running the app.

**"Model not found"** — Pull Code Llama with `ollama pull codellama`.

**npm install EBUSY error** — Delete `node_modules` and reinstall:
```bash
Remove-Item -Recurse -Force node_modules
npm install
```

## Testing

```bash
# Run all unit tests
npm test

# Run with coverage
npm test -- --coverage

# Run integration tests (requires Ollama running)
npm run test:integration

# Run end-to-end tests (requires full stack running)
npm run test:e2e
```

## Future Plans

- Fine-tune a custom model on UI generation examples using LoRA
- Export generated HTML code alongside the image
- Support multiple design themes and component libraries
- Add session persistence across browser refreshes

## License

MIT
