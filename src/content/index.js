// content.js - OmniToolkit Content Script

// 1. Toast Notification system using Shadow DOM for style isolation
function showToast(messageText, count) {
  // Find or create toast container
  let container = document.getElementById("omnitoolkit-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "omnitoolkit-toast-container";
    container.style.position = "fixed";
    container.style.top = "24px";
    container.style.right = "24px";
    container.style.zIndex = "2147483647"; // Max z-index to overlay everything
    document.body.appendChild(container);
  }

  // Use Shadow DOM to prevent host site CSS from breaking our design
  const shadowRoot = container.shadowRoot || container.attachShadow({ mode: "open" });
  
  // Clear any existing element in shadow DOM (or keep style)
  shadowRoot.innerHTML = "";

  // Add styles
  const style = document.createElement("style");
  style.textContent = `
    .toast {
      display: flex;
      align-items: center;
      background: rgba(15, 23, 42, 0.95);
      color: #f8fafc;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      font-size: 14px;
      padding: 12px 20px;
      border-radius: 12px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.4);
      border: 1px solid rgba(139, 92, 246, 0.4);
      margin-bottom: 10px;
      transform: translateY(-20px) scale(0.95);
      opacity: 0;
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      backdrop-filter: blur(8px);
    }
    .toast.show {
      transform: translateY(0) scale(1);
      opacity: 1;
    }
    .toast.hide {
      transform: translateY(-20px) scale(0.95);
      opacity: 0;
    }
    .icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-right: 10px;
      color: #a78bfa;
      font-size: 16px;
      animation: pulse 1.5s infinite;
    }
    .badge {
      background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%);
      color: #ffffff;
      padding: 3px 10px;
      border-radius: 9999px;
      font-size: 11px;
      margin-left: 12px;
      font-weight: 600;
      box-shadow: 0 2px 4px rgba(124, 58, 237, 0.3);
    }
    @keyframes pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.15); }
    }
  `;
  shadowRoot.appendChild(style);

  // Toast item
  const toast = document.createElement("div");
  toast.className = "toast";

  const icon = document.createElement("span");
  icon.className = "icon";
  icon.innerHTML = "⚡";
  toast.appendChild(icon);

  const textNode = document.createElement("span");
  textNode.textContent = messageText;
  toast.appendChild(textNode);

  if (count !== undefined) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = `${count} clip${count > 1 ? 's' : ''}`;
    toast.appendChild(badge);
  }

  shadowRoot.appendChild(toast);

  // Animate Entrance
  setTimeout(() => {
    toast.classList.add("show");
  }, 10);

  // Animate Exit & Cleanup
  setTimeout(() => {
    toast.classList.remove("show");
    toast.classList.add("hide");
    setTimeout(() => {
      toast.remove();
      // If there are no toasts left, remove the container
      if (shadowRoot.querySelectorAll(".toast").length === 0) {
        container.remove();
      }
    }, 300);
  }, 2500);
}

// 2. Keyboard combinations Alt + C and Alt + Shift + E listener
window.addEventListener("keydown", (e) => {
  if (e.altKey && (e.key === "c" || e.key === "C")) {
    const selectedText = window.getSelection().toString().trim();
    
    if (!selectedText) {
      showToast("Highlight text to clip!", undefined);
      return;
    }

    // Safely send selection to background script, handling context invalidation gracefully
    try {
      if (!chrome.runtime || !chrome.runtime.id) {
        showToast("Extension updated. Please refresh the page!", undefined);
        return;
      }

      chrome.runtime.sendMessage({
        action: "add-clip",
        clipText: selectedText,
        url: window.location.href,
        title: document.title || "Web Selection"
      }, (response) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          console.warn("OmniToolkit: message warning -", lastError.message);
          if (lastError.message.includes("context invalidated") || lastError.message.includes("Extension context invalidated")) {
            showToast("Extension updated. Please refresh this page!", undefined);
          }
        }
      });
    } catch (err) {
      console.warn("OmniToolkit: Context invalidation caught -", err.message);
      showToast("Extension updated. Please refresh this page!", undefined);
    }
  } else if (e.altKey && e.shiftKey && (e.key === "e" || e.key === "E")) {
    const selectedText = window.getSelection().toString().trim();
    
    if (!selectedText) {
      showToast("Highlight text to enhance!", undefined);
      return;
    }

    try {
      if (!chrome.runtime || !chrome.runtime.id) {
        showToast("Extension updated. Please refresh the page!", undefined);
        return;
      }

      chrome.runtime.sendMessage({
        action: "enhance-text-request",
        text: selectedText
      }, (response) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          console.warn("OmniToolkit: message warning -", lastError.message);
          if (lastError.message.includes("context invalidated") || lastError.message.includes("Extension context invalidated")) {
            showToast("Extension updated. Please refresh this page!", undefined);
          }
        } else {
          showToast("Sending text to AI Enhancer...", undefined);
        }
      });
    } catch (err) {
      console.warn("OmniToolkit: Context invalidation caught -", err.message);
      showToast("Extension updated. Please refresh this page!", undefined);
    }
  }
});

// 3. Clipboard copy utilities
function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch((err) => {
      console.warn("OmniToolkit: Async clipboard write failed, falling back. Error:", err);
      fallbackCopyToClipboard(text);
    });
  } else {
    fallbackCopyToClipboard(text);
  }
}

function fallbackCopyToClipboard(text) {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed"; // Avoid scrolling to bottom
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const successful = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (!successful) {
      console.error("OmniToolkit: Fallback copy failed.");
    }
  } catch (err) {
    console.error("OmniToolkit: Fallback copy error:", err);
  }
}

// 4. Background Message listener (for context menu clipping and auto-copy trigger)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "show-toast") {
    if (request.textToCopy) {
      copyToClipboard(request.textToCopy);
    }
    showToast(request.message, request.count);
    sendResponse({ success: true });
  } else if (request.action === "EXTRACT_PAGE_TEXT") {
    try {
      const textContent = extractMainContent();
      sendResponse({
        title: document.title || "Web Page",
        content: textContent,
        url: window.location.href
      });
    } catch (err) {
      console.error("OmniToolkit content script extraction error:", err);
      sendResponse({ error: err.message });
    }
  }
});

// 5. DOM scraper helper for selective article/body content extraction
function extractMainContent() {
  const ignoredTags = ['nav', 'footer', 'script', 'style', 'noscript', 'iframe', 'aside', 'header'];
  
  // Try to find standard containers
  let container = document.querySelector('article') || document.querySelector('main') || document.querySelector('[role="main"]');
  if (!container) {
    container = document.body;
  }
  
  const texts = [];
  
  function walk(node) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const tagName = node.tagName.toLowerCase();
      
      // Skip ignored tags
      if (ignoredTags.includes(tagName)) {
        return;
      }
      
      // Skip hidden elements
      const style = window.getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return;
      }
      
      // If it is a leaf block element or contains text directly
      if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'td', 'blockquote'].includes(tagName)) {
        const text = node.innerText || node.textContent;
        const cleanText = text.trim();
        if (cleanText) {
          texts.push(cleanText);
        }
        return; // Don't descend further to avoid duplicate text
      }
    }
    
    // Descend into child nodes
    for (let child = node.firstChild; child; child = child.nextSibling) {
      walk(child);
    }
  }
  
  walk(container);
  
  return texts.join('\n\n');
}
