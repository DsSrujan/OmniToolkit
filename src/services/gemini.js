// gemini.js - Google Gemini 1.5 Flash API integration service

/**
 * Perform article/text summarization using Google Gemini 1.5 Flash
 * @param {string} text - The input text to summarize
 * @param {string} formatMode - 'bullets', 'executive', or 'actionable'
 * @returns {Promise<string>} - The summarized text response in Markdown
 */
export async function summarizeContent(text, formatMode) {
  return new Promise((resolve, reject) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get({ gemini_api_key: '' }, (result) => {
        callGeminiApi(result.gemini_api_key, text, formatMode, resolve, reject);
      });
    } else {
      const apiKey = localStorage.getItem('gemini_api_key') || '';
      callGeminiApi(apiKey, text, formatMode, resolve, reject);
    }
  });
}

/**
 * Make API request directly to Gemini endpoint
 */
async function callGeminiApi(apiKey, text, formatMode, resolve, reject) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reject(new Error("NO_INTERNET"));
    return;
  }

  if (!apiKey) {
    reject(new Error("GEMINI_API_KEY_MISSING"));
    return;
  }

  if (!text || !text.trim()) {
    reject(new Error("No text provided to summarize."));
    return;
  }

  // Set system prompts based on formatMode
  let systemPrompt = "";
  switch (formatMode) {
    case 'bullets':
      systemPrompt = "You are an expert summarizer. Analyze the text provided and generate a quick summary consisting of 3 to 5 clear, high-impact bullet points. Use clean Markdown for formatting. Output only the bullets, nothing else.";
      break;
    case 'executive':
      systemPrompt = "You are an executive assistant. Generate an executive summary of the provided text. Start with a brief, high-level TL;DR paragraph (1-2 sentences). Followed by a section titled '### Key Takeaways' with a few bullet points of the main ideas. Use clean Markdown.";
      break;
    case 'actionable':
      systemPrompt = "You are an actionable analyst. Analyze the provided text and identify the key actionable insights, next steps, or practical applications. Format as a bulleted list under the heading '### Actionable Insights'. Use clean Markdown.";
      break;
    default:
      systemPrompt = "You are an expert summarizer. Analyze the provided text and create a concise summary. Use clean Markdown.";
  }

  const modelsToTry = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-flash-latest'];
  let lastError = null;

  for (const model of modelsToTry) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Please summarize the following text:\n\n${text}`
                }
              ]
            }
          ],
          systemInstruction: {
            parts: [
              {
                text: systemPrompt
              }
            ]
          },
          generationConfig: {
            temperature: 0.2
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error?.message || `HTTP error ${response.status}`;
        
        // If the model is not found/supported, record the error and try the next fallback model
        if (response.status === 404 || errorMessage.includes("not found") || errorMessage.includes("not supported")) {
          lastError = new Error(errorMessage);
          continue;
        }
        
        reject(new Error(errorMessage));
        return;
      }

      const data = await response.json();
      const summaryText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!summaryText) {
        reject(new Error("Empty response from Gemini API. Check if your input violates safety guidelines or is too short."));
        return;
      }

      resolve(summaryText.trim());
      return; // Success!
    } catch (err) {
      lastError = err;
    }
  }

  reject(lastError || new Error("Failed to connect to any Gemini models."));
}
