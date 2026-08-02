# ⚡ OmniToolkit

An all-in-one, highly polished, browser workspace extension that elevates web research, text editing, productivity, and developer workflows. OmniToolkit integrates a persistent multi-clipboard stack with advanced AI generation tools (powered by Google Gemini and Groq Cloud) and secure cloud-synchronization using Firebase.

---

## 📖 Table of Contents

1. [Key Features](#-key-features)
   - [Smart Clipboard Manager](#1-smart-clipboard-manager)
   - [AI Text Enhancer](#2-ai-text-enhancer)
   - [Smart Page & Article Summarizer](#3-smart-page--article-summarizer)
   - [Interactive Prompt Vault](#4-interactive-prompt-vault)
   - [Firebase Cloud Synchronization](#5-firebase-cloud-synchronization)
2. [Project Architecture](#%EF%B8%8F-project-architecture)
3. [File Structure Overview](#-file-structure-overview)
4. [Installation & Setup](#%EF%B8%8F-installation--setup)
5. [Configuration & API Setup](#%EF%B8%8F-configuration--api-setup)
6. [Keyboard Shortcuts Reference](#-keyboard-shortcuts-reference)
7. [Development & Commands](#%EF%B8%8F-development--commands)
8. [License](#-license)

---

## 🌟 Key Features

### 1. Smart Clipboard Manager
An advanced multi-clipboard container available as a browser extension popup or persistent side panel.
* **15-Second Auto-Merge Logic:** Consecutive copy/highlight actions on the same page within a 15-second window are automatically appended to the last saved clip (separated by double newlines) instead of cluttering your stack.
* **Hotkey Selection:** Instantly clip highlighted page text by pressing `Alt + C` or using the context menu (right-click -> *Clip selection to OmniToolkit*).
* **Fuzzy Filtering:** Instantly search through your clips stack matching by text snippet, webpage title, or domain name.
* **Interactive Expandable Cards:** Cards collapse automatically beyond 160 characters. Click "Show more" to view the full text and copy/delete/edit individually.
* **Batch Operations:** Multi-select checklist capability. Select specific clips or all filtered clips to merge chronologically (oldest-to-newest) or batch-delete.
* **Metadata Badges:** Every card shows the domain origin badge (e.g., `github.com`), the exact time elapsed (e.g., `2m ago`), and an external link icon redirecting to the exact tab URL source where the snippet was copied.

### 2. AI Text Enhancer
Refine and optimize raw snippets into clean text or professional prompts using Groq Cloud API's streaming endpoints.
* **Dual Execution Modes:**
  * **Grammar Cleaned:** Corrects spelling, improves syntax, and guarantees formatting clarity while fully preserving original semantic meaning.
  * **Enhanced Prompt:** Transforms basic, raw prompt requests into highly optimized, context-rich prompts ready for large language models.
* **Streaming Responses:** Output loads in real-time, block-by-block, rather than blocking the UI during generation.
* **Quick Stack Action:** Push optimized outputs back onto your Clipboard stack or copy directly to the browser clipboard in one click.
* **Quick Access:** Send any clipboard clip straight to the AI Enhancer tab via a one-click quick action icon inside the clip card.

### 3. Smart Page & Article Summarizer
Extract and condense lengthy articles, web documents, or documentation using the Google Gemini 1.5 Flash API.
* **Advanced DOM Scraper:** A content parsing script that isolates primary content containers (`article`, `main`, etc.) and filters out site navigation, headers, footers, sidebars, hidden layout styles, and tracking scripts to guarantee clean text feeds.
* **Three Summary Formats:**
  * **Quick Bullets:** Generates 3 to 5 clear, high-impact bullet points summarizing the text.
  * **Executive TL;DR:** Provides a high-level 1-2 sentence overview followed by a "Key Takeaways" header list.
  * **Actionable Insights:** Structures the summary into concrete next steps and practical insights.
* **Internet Offline Guard:** Detects connection status and aborts cleanly if offline, preventing broken API requests.

### 4. Interactive Prompt Vault
A templates vault to store, search, and quickly compile custom AI prompts.
* **Dynamic Placeholder Variables:** Define templates using double curly braces (e.g., `Write a code snippet in {{language}} that implements {{algorithm}}`).
* **Variable Filler Form:** Clicking "Copy" on a prompt containing variables triggers a dynamic popup form that auto-extracts variable names and provides input fields. Click "Copy Template" to copy the fully compiled text.
* **Structured Tagging:** Categorize prompts (e.g. `Coding`, `Writing`, `General`) and assign tags for quick filtering.

### 5. Firebase Cloud Synchronization
Securely back up your settings and workspace assets to the cloud.
* **Google SSO & Credentials:** Sign in using Google Single Sign-On (via `chrome.identity.launchWebAuthFlow`) or via traditional email/password credentials.
* **Guest-to-Account Migration Logic:** Local guest data (clips and prompt templates) is automatically merged into Firebase Firestore upon login:
  * Prompts with identical titles are merged, preserving the latest updated timestamps.
  * Clips are combined, deduplicated, sorted chronologically, and capped at 30 items.
* **Offline Fallback Mode:** Operates locally on Chrome local storage when logged out, instantly switching to real-time sync listeners (`onSnapshot`) once logged in.

---

## 🖥️ Project Architecture

```mermaid
flowchart TB
    subgraph Web Page Tab
        CS[Content Script: index.js]
        Selection[Text Selection] -->|Alt + C / Alt + Shift + E| CS
    end

    subgraph Browser Extension Background
        SW[Service Worker: src/background/index.js]
        ContextMenus[Context Menus] --> SW
        CS -->|chrome.runtime.sendMessage| SW
    end

    subgraph User Popup/SidePanel UI
        App[React App: src/popup/App.jsx]
        Header[Header Component]
        Vault[Prompt Vault Component]
        Auth[Auth Modal Component]
        App --> Header
        App --> Vault
        App --> Auth
    end

    subgraph Services & Connectors
        CloudStorage[cloudStorage.js - Sync Wrapper]
        Firebase[firebase.js - Auth & Firestore]
        GeminiService[gemini.js - Gemini API]
        GroqService[groq.js - Groq API]
    end

    SW -->|chrome.storage.local| App
    App -->|Reads/Writes| CloudStorage
    CloudStorage --> Firebase
    Firebase -->|Firestore Sync| DB[(Firebase Cloud)]
    App -->|Requests| GeminiService
    App -->|Requests| GroqService
    GeminiService -->|fetch| GeminiAPI[Google Gemini API]
    GroqService -->|fetch SSE| GroqAPI[Groq Chat API]
```

---

## 📂 File Structure Overview

```bash
OmniToolkit/
├── icons/                  # Extension browser icons (16px, 48px, 128px)
├── src/
│   ├── background/
│   │   └── index.js        # Service worker handling context menus, background sync, and hotkey actions
│   ├── content/
│   │   └── index.js        # Content script injected on pages for text extraction, shortcuts, and toasts
│   ├── components/
│   │   ├── AuthModal.jsx   # Handles user Registration, Email sign-in, and Google Web Auth flow
│   │   ├── Header.jsx      # Title bar, clips count, side-panel launch button, and user dropdown
│   │   └── PromptVault.jsx # Vault interface supporting variable parsing and clipboard injection
│   ├── popup/
│   │   ├── App.jsx         # Core app routing/layout coordinating Clips, Enhancer, Summarizer tabs
│   │   ├── index.css       # Tailwind entry point and custom tactile transitions/styles
│   │   └── main.jsx        # App mounting point
│   └── services/
│       ├── firebase.js     # Firebase connection setup and WebAuthFlow wrapper
│       ├── cloudStorage.js # Universal browser-local / Firestore synchronization manager
│       ├── gemini.js       # Integration layer for Google Gemini API models
│       └── groq.js         # SSE streaming client for Groq completion models
├── index.html              # Core popup / side-panel HTML index layout
├── manifest.json           # Extension Manifest V3 configuration settings
├── package.json            # Scripts, dependency listings, and manifest declarations
├── postcss.config.js       # CSS processing configuration
├── tailwind.config.js      # Styling configuration for modern dark-mode layouts
└── vite.config.js          # Vite HMR bundler setup with crxjs extension builder
```

---

## 🛠️ Installation & Setup

### Prerequisites
* **Node.js** (v18 or higher recommended)
* **npm** or **yarn**
* A **Google Gemini API Key** and a **Groq Cloud API Key**
* A **Firebase Project** with Firestore Database and Authentication (Email/Password and Google Provider) enabled.

### 1. Clone & Install Dependencies
Clone the repository and run install inside the directory:
```bash
git clone <repository-url>
cd OmniToolkit
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory and add your Firebase configuration parameters:
```env
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-auth-domain.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-storage-bucket.appspot.com"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-messaging-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
```

### 3. Build the Extension
Compile the source code using Vite:
```bash
# Build production bundle
npm run build
```
This command compiles the React components, Tailwind CSS, service worker, and content scripts, placing the output directory in `dist/`.

### 4. Load in Google Chrome
1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** using the toggle switch in the top-right corner.
3. Click the **Load unpacked** button in the top-left corner.
4. Select the output **`dist`** folder located in your project directory.
5. The extension is now loaded and available in your browser!

---

## ⚙️ Configuration & API Setup

### Groq and Gemini API Keys
To use the AI tools, click the **Settings** icon (gear) in the header of the popup:
1. **Groq API Key:** Generate a key on the [Groq Console](https://console.groq.com/keys) and paste it here. You can also configure the desired Groq model (default: `llama-3.3-70b-versatile`).
2. **Gemini API Key:** Generate a key on the [Google AI Studio Console](https://aistudio.google.com/) and paste it.
3. Click **Save Settings** to save these locally. If logged in, they are synchronized to Firestore automatically.

### Firebase Google Authentication Flow
To support Google Sign-In, the extension uses `chrome.identity.launchWebAuthFlow`.
1. Go to your **Firebase Console** -> **Authentication** -> **Sign-in method** and enable **Google**.
2. Find the Chrome extension ID from `chrome://extensions/` once loaded (e.g. `abcdefghijklmnopqrstuvwxyzabcdef`).
3. Set the redirect URL in Google Cloud Console Credentials page under Authorized Redirect URIs:
   `https://<extension-id>.chromiumapp.org/`
4. Confirm the `oauth2` Client ID inside your `manifest.json` matches the credentials generated in your Google Console.

---

## ⌨️ Keyboard Shortcuts Reference

The extension registers global browser-level shortcuts that trigger immediate operations on any page:

| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Alt + C` | Text selected on webpage | Clips selection directly to stack. Shows a toast notification. |
| `Alt + Shift + E` | Text selected on webpage | Saves text and opens AI Enhancer side panel with pre-filled content. |

---

## 🛠️ Development & Commands

Run these command-line scripts to build or debug the project:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs the Vite builder. HMR is supported on your popup window. |
| `npm run build` | Compiles the workspace and creates the `dist` production bundle. |

---

## 📄 License

This project is licensed under the MIT License.
