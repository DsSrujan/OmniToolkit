// groq.js - Groq Cloud API integration service

/**
 * Perform a simple text enhancement request without streaming
 * @param {string} text - The input text to enhance
 * @param {string} mode - 'grammar' or 'prompt_enhancer'
 * @returns {Promise<string>} - The enhanced text response
 */
export async function enhanceText(text, mode) {
  return new Promise((resolve, reject) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get({ groq_api_key: '', groq_model: 'llama-3.3-70b-versatile' }, (result) => {
        callGroqApi(result.groq_api_key, result.groq_model, text, mode, resolve, reject);
      });
    } else {
      const apiKey = localStorage.getItem('groq_api_key') || '';
      const model = localStorage.getItem('groq_model') || 'llama-3.3-70b-versatile';
      callGroqApi(apiKey, model, text, mode, resolve, reject);
    }
  });
}

/**
 * Call Groq completions endpoint directly
 */
async function callGroqApi(apiKey, model, text, mode, resolve, reject) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reject(new Error("NO_INTERNET"));
    return;
  }

  if (!apiKey) {
    reject(new Error("API_KEY_MISSING"));
    return;
  }

  const systemPrompt = mode === 'grammar' 
    ? "You are an expert editor. Fix spelling, grammar, and improve sentence clarity while keeping the original meaning concise. Respond only with the corrected text, no explanations, no chat preamble, and no quotes unless part of the correction."
    : "You are a professional AI Prompt Optimizer. Your task is to take the user's raw or basic prompt request and rewrite it into a concise, highly effective, ready-to-run prompt (typically 1-3 sentences or a short, punchy paragraph). Add essential context, specific instructions, and target output format based on the user's intent. Do NOT write meta-instructions about how to write the prompt, do NOT write templates with placeholders, and do NOT give meta-suggestions or advice. Output ONLY the optimized, ready-to-use prompt directly.";

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text }
        ],
        temperature: 0.3
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || `HTTP error ${response.status}`;
      reject(new Error(errorMessage));
      return;
    }

    const data = await response.json();
    const enhancedText = data.choices?.[0]?.message?.content;
    if (!enhancedText) {
      reject(new Error("Empty response from AI model."));
      return;
    }

    resolve(enhancedText.trim());
  } catch (err) {
    reject(err);
  }
}

/**
 * Perform a streaming text enhancement request
 * @param {string} text - The input text
 * @param {string} mode - 'grammar' or 'prompt_enhancer'
 * @param {Function} onChunk - (chunkText: string) => void callback
 * @param {Function} onError - (error: Error) => void callback
 * @param {Function} onDone - () => void callback
 */
export async function enhanceTextStream(text, mode, onChunk, onError, onDone) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ groq_api_key: '', groq_model: 'llama-3.3-70b-versatile' }, (result) => {
      callGroqApiStream(result.groq_api_key, result.groq_model, text, mode, onChunk, onError, onDone);
    });
  } else {
    const apiKey = localStorage.getItem('groq_api_key') || '';
    const model = localStorage.getItem('groq_model') || 'llama-3.3-70b-versatile';
    callGroqApiStream(apiKey, model, text, mode, onChunk, onError, onDone);
  }
}

/**
 * Handle streaming SSE response from Groq completions endpoint
 */
async function callGroqApiStream(apiKey, model, text, mode, onChunk, onError, onDone) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    onError(new Error("NO_INTERNET"));
    return;
  }

  if (!apiKey) {
    onError(new Error("API_KEY_MISSING"));
    return;
  }

  const systemPrompt = mode === 'grammar' 
    ? "You are an expert editor. Fix spelling, grammar, and improve sentence clarity while keeping the original meaning concise. Respond only with the corrected text, no explanations, no chat preamble, and no quotes unless part of the correction."
    : "You are a professional AI Prompt Optimizer. Your task is to take the user's raw or basic prompt request and rewrite it into a concise, highly effective, ready-to-run prompt (typically 1-3 sentences or a short, punchy paragraph). Add essential context, specific instructions, and target output format based on the user's intent. Do NOT write meta-instructions about how to write the prompt, do NOT write templates with placeholders, and do NOT give meta-suggestions or advice. Output ONLY the optimized, ready-to-use prompt directly.";

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text }
        ],
        temperature: 0.3,
        stream: true
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || `HTTP error ${response.status}`;
      onError(new Error(errorMessage));
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      // Keep the last partial line in the buffer
      buffer = lines.pop();
      
      for (const line of lines) {
        const cleanLine = line.trim();
        if (cleanLine === "") continue;
        if (cleanLine === "data: [DONE]") continue;
        
        if (cleanLine.startsWith("data: ")) {
          try {
            const parsed = JSON.parse(cleanLine.slice(6));
            const content = parsed.choices?.[0]?.delta?.content || "";
            if (content) {
              onChunk(content);
            }
          } catch (e) {
            // Ignore parse errors for partial lines
          }
        }
      }
    }
    
    // Process any remaining data in the buffer
    if (buffer && buffer.trim().startsWith("data: ")) {
      try {
        const parsed = JSON.parse(buffer.trim().slice(6));
        const content = parsed.choices?.[0]?.delta?.content || "";
        if (content) {
          onChunk(content);
        }
      } catch (e) {
        // Ignore parse errors
      }
    }
    
    onDone();
  } catch (err) {
    onError(err);
  }
}
