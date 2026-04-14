<div align="center">

<br/>

```
  ██╗   ██╗██╗      ██████╗ ███████╗███╗   ██╗
  ██║   ██║██║     ██╔════╝ ██╔════╝████╗  ██║
  ██║   ██║██║     ██║  ███╗█████╗  ██╔██╗ ██║
  ██║   ██║██║     ██║   ██║██╔══╝  ██║╚██╗██║
  ╚██████╔╝██║     ╚██████╔╝███████╗██║ ╚████║
   ╚═════╝ ╚═╝      ╚═════╝ ╚══════╝╚═╝  ╚═══╝
```

### **UI Design Generator**
*Describe your app. See it come to life.*

<br/>

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-Local_AI-black?style=for-the-badge&logo=ollama&logoColor=white)
![Code Llama](https://img.shields.io/badge/Code_Llama-Powered-7C3AED?style=for-the-badge&logo=meta&logoColor=white)
![Puppeteer](https://img.shields.io/badge/Puppeteer-Renderer-40B5A4?style=for-the-badge&logo=googlechrome&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![GPU](https://img.shields.io/badge/RTX_3060-Tested-76B900?style=for-the-badge&logo=nvidia&logoColor=white)

<br/>

> **No cloud. No API keys. No limits.**
> Just describe your UI and watch it generate — right on your machine.

<br/>

[Getting Started](#-getting-started) · [How It Works](#-how-it-works) · [Usage](#-usage) · [API](#-api-reference) · [Troubleshooting](#-troubleshooting)

<br/>

</div>

---

## 🎯 Problem It Solves

Every developer has had this moment — you have a great idea for an app but no idea what it should *look* like. You either spend hours in Figma trying to design something from scratch, or you describe it to a designer and wait days for a mockup. Neither is fast enough when you're in the zone.

**UI Design Generator fixes this.**

| The Old Way | With UI Generator |
|---|---|
| Open Figma, drag components manually | Just type what you want |
| Wait for a designer to interpret your idea | Instant visual output |
| Pay for cloud AI tools per generation | Runs 100% free on your own GPU |
| Lose context switching between tools | Chat-based, iterative, stays in flow |
| Start over every time you change your mind | Refine conversationally, builds on previous |

It's built specifically for **developers** — not designers. The goal isn't pixel-perfect production UI. It's to get your idea out of your head and onto a screen in seconds, so you can think clearly and build faster.

---

## ✨ What Is This?

**UI Design Generator** is a local web app that turns plain English into visual UI mockups — instantly. Powered by **Code Llama** running on your own GPU via Ollama, it generates semantic HTML/CSS, renders it to a PNG screenshot using Puppeteer, and shows it in a chat interface.

No subscriptions. No internet required. Runs entirely on `localhost`.

```
You:  "A dashboard with a dark sidebar, top navbar, and 4 stat cards"
  ↓
Code Llama generates HTML + CSS
  ↓
Puppeteer renders it at 1200×800px
  ↓
You see a pixel-perfect mockup in the chat
  ↓
You:  "Make the sidebar purple and add a chart below the cards"
  ↓
Repeat forever.
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v18+
- [Ollama](https://ollama.com) installed
- NVIDIA GPU (tested on RTX 3060 12GB — CPU works too, just slower)

### Installation

```bash
# 1. Clone the repo
git clone https://github.com/your-username/ui-generator
cd ui-generator

# 2. Install dependencies
npm install

# 3. Pull the AI model (one time, ~4GB)
ollama pull codellama

# 4. Start Ollama
ollama serve

# 5. Start the app
node server.js
```

Open **http://localhost:3000** and start generating.

---

## ⚙️ How It Works

```
┌─────────────────────────────────────────────────────────┐
│                     Browser (Chat UI)                    │
│  You type a prompt → Send → See the generated mockup     │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP POST /api/generate
                       ▼
┌─────────────────────────────────────────────────────────┐
│                   Express Backend                        │
│                                                         │
│  conversationManager.js  →  keeps chat history          │
│  ollamaClient.js         →  calls Code Llama            │
│  htmlRenderer.js         →  Puppeteer → PNG             │
└──────────────┬──────────────────────┬───────────────────┘
               │                      │
               ▼                      ▼
     Ollama (localhost:11434)    Puppeteer (headless Chrome)
     Code Llama generates        Renders HTML at 1200×800
     HTML + CSS                  Returns base64 PNG
```

---

## 📁 Project Structure

```
ui-generator/
├── server.js                   ← Express server & API routes
├── package.json
├── public/                     ← Frontend (served as static files)
│   ├── index.html              ← Chat interface layout
│   ├── style.css               ← UI styles
│   └── app.js                  ← Frontend JS (sends prompts, shows images)
└── src/                        ← Backend logic
    ├── ollamaClient.js         ← Talks to Ollama API
    ├── htmlRenderer.js         ← HTML → PNG via Puppeteer
    └── conversationManager.js  ← Stores conversation history per session
```

---

## 💬 Usage

Type a description in the chat. **Be specific for best results.**

| Instead of... | Try this... |
|---|---|
| `login page` | `A login form with email, password, forgot password link, and a Google sign-in button. Clean white card on gray background.` |
| `dashboard` | `An analytics dashboard with a dark left sidebar, top navbar with avatar, and 4 metric cards showing revenue, users, orders, and growth.` |
| `to do list` | `A to-do list app with a text input and Add button at the top, and 3 sample tasks below with checkboxes and delete icons.` |

### Refining your design

Once a mockup is generated, just keep chatting:

```
"Make the sidebar dark purple"
"Add a chart below the cards"
"Change the font to something more modern"
"Show what the empty state looks like"
"Make it mobile-friendly"
```

Every refinement builds on the previous design — no need to describe the whole thing again.

---

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/generate` | Generate UI from a text prompt |
| `POST` | `/api/refine` | Refine existing design with follow-up |
| `DELETE` | `/api/session` | Clear conversation history |
| `GET` | `/api/health` | Check Ollama connectivity status |

**Example request:**
```json
POST /api/generate
{
  "prompt": "A login page with email and password fields"
}
```

**Example response:**
```json
{
  "image": "data:image/png;base64,...",
  "html": "<!DOCTYPE html>...",
  "timestamp": "2026-04-14T08:30:00Z"
}
```

---

## 🛠 Troubleshooting

<details>
<summary><strong>Code generation timed out</strong></summary>

- Make sure Ollama is running: `ollama serve`
- Try a more specific, detailed prompt — vague prompts confuse the model
- Timeout is set to 180 seconds. CPU users may need even longer

</details>

<details>
<summary><strong>Ollama is not available</strong></summary>

Start Ollama before running the app:
```bash
ollama serve
```

</details>

<details>
<summary><strong>Model not found</strong></summary>

Pull Code Llama:
```bash
ollama pull codellama
```

</details>

<details>
<summary><strong>npm install EBUSY error</strong></summary>

Puppeteer files are locked. Wipe and reinstall:
```bash
Remove-Item -Recurse -Force node_modules
npm install
```

</details>

---

## ⚠️ Known Limitations

Being honest about the current state of the project:

| Limitation | Why It Happens | Workaround |
|---|---|---|
| **Slow first generation (30–90s)** | Code Llama loads into GPU VRAM on first use — cold start penalty | Keep Ollama running between sessions |
| **Vague prompts give bad results** | Code Llama needs clear instructions to generate structured HTML | Be specific — describe layout, colors, components |
| **No persistent sessions** | Conversation history lives in memory, resets on server restart | Plan to add session storage in a future update |
| **Output quality varies** | Code Llama is a general model, not fine-tuned for UI | Fine-tuning with LoRA is on the roadmap |
| **CPU is very slow** | Code Llama is a 7B parameter model — needs GPU for real-time use | Use a dedicated NVIDIA GPU (8GB+ VRAM recommended) |
| **Complex layouts may timeout** | Large HTML generation takes more time than the 180s timeout allows | Break complex UIs into smaller components |
| **No export to Figma or code files** | Rendering pipeline only outputs PNG for now | HTML source is available in the API response |

> **Note on first-run speed:** The very first generation after starting the server will always be slower than subsequent ones. Code Llama needs to load its weights into VRAM (~3–5GB). After the first run, generations are significantly faster. This is normal behavior for any locally-hosted LLM.

---

## 🗺 Roadmap

- [ ] Fine-tune a custom model on UI generation examples using LoRA
- [ ] Export generated HTML + CSS source code
- [ ] Multiple design themes (dark, minimal, material, glassmorphism)
- [ ] Component library mode (generate individual components, not full pages)
- [ ] Session persistence across browser refreshes
- [ ] Image-to-refinement (upload a sketch, generate a polished version)

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| AI Model | Code Llama 7B via Ollama |
| Backend | Node.js + Express |
| Rendering | Puppeteer (headless Chromium) |
| Frontend | Vanilla JS + HTML/CSS |
| GPU | NVIDIA RTX 3060 12GB |

---

## 📄 License

MIT © 2026 Mohan

---

<div align="center">

Built with ❤️ using Code Llama · Ollama · Puppeteer · Node.js

*If this helped you, drop a ⭐ — it means a lot!*

</div>
