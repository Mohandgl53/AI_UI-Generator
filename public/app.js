// State Management (Task 10.1)
let state = {
    sessionId: null,
    messages: [],
    isLoading: false,
    error: null
};

// DOM Elements
const chatContainer = document.getElementById('chatContainer');
const messageInput = document.getElementById('messageInput');
const submitButton = document.getElementById('submitButton');
const clearButton = document.getElementById('clearButton');
const loadingIndicator = document.getElementById('loadingIndicator');
const healthStatus = document.getElementById('healthStatus');
const statusIndicator = document.getElementById('statusIndicator');
const statusText = document.getElementById('statusText');

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    checkHealth();
    setupEventHandlers();
});

// Task 10.9: Wire up event handlers
function setupEventHandlers() {
    submitButton.addEventListener('click', handleSubmit);
    clearButton.addEventListener('click', handleClear);
    
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !state.isLoading) {
            handleSubmit();
        }
    });
}

async function handleSubmit() {
    const message = messageInput.value.trim();
    
    if (!message || state.isLoading) {
        return;
    }

    // Clear input
    messageInput.value = '';

    // Display user message
    displayMessage(message, 'user');

    // Determine if this is initial generation or refinement
    if (state.sessionId === null) {
        await generateDesign(message);
    } else {
        await refineDesign(message);
    }
}

async function handleClear() {
    if (state.isLoading) {
        return;
    }

    await clearSession();
}

// Task 10.2: generateDesign() function
async function generateDesign(message) {
    setLoading(true);
    state.error = null;

    try {
        const response = await fetch('/api/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                sessionId: state.sessionId
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || 'Failed to generate design');
        }

        // Update session ID
        state.sessionId = data.sessionId;

        // Display assistant response with image
        displayMessage(data.message || 'Here\'s your design:', 'assistant', data.image);

        // Store message in state
        state.messages.push({
            role: 'assistant',
            content: data.message || 'Here\'s your design:',
            image: data.image,
            timestamp: new Date(data.timestamp)
        });

    } catch (error) {
        displayError(error.message);
        state.error = error.message;
    } finally {
        setLoading(false);
    }
}

// Task 10.3: refineDesign() function
async function refineDesign(message) {
    setLoading(true);
    state.error = null;

    try {
        const response = await fetch('/api/refine', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message,
                sessionId: state.sessionId
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || 'Failed to refine design');
        }

        // Display assistant response with updated image
        displayMessage(data.message || 'Here\'s the updated design:', 'assistant', data.image);

        // Store message in state
        state.messages.push({
            role: 'assistant',
            content: data.message || 'Here\'s the updated design:',
            image: data.image,
            timestamp: new Date(data.timestamp)
        });

    } catch (error) {
        displayError(error.message);
        state.error = error.message;
    } finally {
        setLoading(false);
    }
}

// Task 10.4: clearSession() function
async function clearSession() {
    try {
        if (state.sessionId) {
            await fetch('/api/session', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    sessionId: state.sessionId
                })
            });
        }

        // Reset state
        state.sessionId = null;
        state.messages = [];
        state.error = null;

        // Clear chat container
        chatContainer.innerHTML = '';

    } catch (error) {
        console.error('Failed to clear session:', error);
        // Still clear local state even if API call fails
        state.sessionId = null;
        state.messages = [];
        state.error = null;
        chatContainer.innerHTML = '';
    }
}

// Task 10.5: checkHealth() function
async function checkHealth() {
    try {
        const response = await fetch('/api/health');
        const data = await response.json();

        if (data.status === 'healthy' && data.ollama?.connected) {
            statusIndicator.className = 'status-indicator healthy';
            statusText.textContent = 'Connected';
        } else {
            statusIndicator.className = 'status-indicator unhealthy';
            statusText.textContent = 'Ollama Unavailable';
        }
    } catch (error) {
        statusIndicator.className = 'status-indicator unhealthy';
        statusText.textContent = 'Server Offline';
    }
}

// Task 10.6: displayMessage() function
function displayMessage(message, role, imageData = null) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = message;
    contentDiv.appendChild(textDiv);

    // Add image if provided (for assistant messages)
    if (imageData && role === 'assistant') {
        const imageContainer = document.createElement('div');
        imageContainer.className = 'message-image';
        
        const img = document.createElement('img');
        img.src = `data:image/png;base64,${imageData}`;
        img.alt = 'Generated UI Design';
        
        imageContainer.appendChild(img);
        contentDiv.appendChild(imageContainer);
    }

    messageDiv.appendChild(contentDiv);
    chatContainer.appendChild(messageDiv);

    // Auto-scroll to bottom
    chatContainer.scrollTop = chatContainer.scrollHeight;

    // Store user message in state
    if (role === 'user') {
        state.messages.push({
            role: 'user',
            content: message,
            image: null,
            timestamp: new Date()
        });
    }
}

// Task 10.8: Error display functionality
function displayError(errorMessage) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content error-message';

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = errorMessage;
    contentDiv.appendChild(textDiv);

    messageDiv.appendChild(contentDiv);
    chatContainer.appendChild(messageDiv);

    // Auto-scroll to bottom
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Task 10.7: setLoading() function
function setLoading(visible) {
    state.isLoading = visible;

    if (visible) {
        loadingIndicator.classList.add('visible');
        submitButton.disabled = true;
        messageInput.disabled = true;
    } else {
        loadingIndicator.classList.remove('visible');
        submitButton.disabled = false;
        messageInput.disabled = false;
        messageInput.focus();
    }
}
