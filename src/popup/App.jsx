import React, { useState, useEffect } from 'react';
import {
  Clipboard,
  Copy,
  Trash2,
  ExternalLink,
  Search,
  Check,
  Trash,
  Sparkles,
  X,
  Columns,
  Info,
  ChevronDown,
  ChevronUp,
  Settings,
  Wand2,
  RefreshCw,
  Eye,
  EyeOff,
  FileText,
  Bookmark
} from 'lucide-react';
import { enhanceTextStream } from '../services/groq';
import { summarizeContent } from '../services/gemini';
import Header from '../components/Header';
import AuthModal from '../components/AuthModal';
import PromptVault from '../components/PromptVault';
import { auth } from '../services/firebase';
import { signOut } from 'firebase/auth';
import {
  initializeAuthSync,
  saveUserSettings,
  saveClip,
  deleteClip
} from '../services/cloudStorage';

// Single, restrained accent used throughout — a muted graphite-teal.
// One signal color for interactive/active states, neutrals for everything else.
const ACCENT = '#4FBDAE';

export default function App() {
  const [clips, setClips] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [expandedClipIds, setExpandedClipIds] = useState({});
  const [selectedClipIds, setSelectedClipIds] = useState([]);
  const [user, setUser] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Feature 2: AI Enhancer & Settings states
  const [currentTab, setCurrentTab] = useState('clipboard'); // 'clipboard', 'ai', or 'summarizer'
  const [aiInputText, setAiInputText] = useState('');
  const [aiOutputText, setAiOutputText] = useState('');
  const [aiMode, setAiMode] = useState('grammar'); // 'grammar' or 'prompt_enhancer'
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [copiedEnhanced, setCopiedEnhanced] = useState(false);
  const [pushedEnhanced, setPushedEnhanced] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [groqApiKey, setGroqApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [groqModel, setGroqModel] = useState('llama-3.3-70b-versatile');

  // Feature 3: Smart Summarizer states
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [showGeminiApiKey, setShowGeminiApiKey] = useState(false);
  const [summaryFormat, setSummaryFormat] = useState('bullets'); // 'bullets', 'executive', or 'actionable'
  const [summaryOutput, setSummaryOutput] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summarizerError, setSummarizerError] = useState(null);
  const [extractedMeta, setExtractedMeta] = useState(null); // { title, url }
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [pushedSummary, setPushedSummary] = useState(false);

  // Filter clips based on search query
  const filteredClips = clips.filter(clip =>
    clip.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
    clip.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    clip.url.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Initialize Auth Sync Observer
  useEffect(() => {
    const unsub = initializeAuthSync((currentUser) => {
      setUser(currentUser);
    });
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out failed:", err);
    }
  };

  // Sync clips and load settings on mount
  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      // Load clips, settings and any pending enhance request
      chrome.storage.local.get({ clips: [], groq_api_key: '', groq_model: 'llama-3.3-70b-versatile', gemini_api_key: '', pendingEnhanceText: '' }, (result) => {
        const sorted = (result.clips || []).sort((a, b) => b.timestamp - a.timestamp);
        setClips(sorted);
        if (result.groq_api_key) setGroqApiKey(result.groq_api_key);
        if (result.groq_model) setGroqModel(result.groq_model);
        if (result.gemini_api_key) setGeminiApiKey(result.gemini_api_key);

        if (result.pendingEnhanceText) {
          setAiInputText(result.pendingEnhanceText);
          setCurrentTab('ai');
          chrome.storage.local.remove('pendingEnhanceText');
        }
      });

      // Realtime listener for storage changes
      const handleStorageChange = (changes, areaName) => {
        if (areaName === 'local') {
          if (changes.clips) {
            const sorted = (changes.clips.newValue || []).sort((a, b) => b.timestamp - a.timestamp);
            setClips(sorted);
          }
          if (changes.groq_api_key) {
            setGroqApiKey(changes.groq_api_key.newValue || '');
          }
          if (changes.groq_model) {
            setGroqModel(changes.groq_model.newValue || 'llama-3.3-70b-versatile');
          }
          if (changes.gemini_api_key) {
            setGeminiApiKey(changes.gemini_api_key.newValue || '');
          }
          if (changes.pendingEnhanceText && changes.pendingEnhanceText.newValue) {
            setAiInputText(changes.pendingEnhanceText.newValue);
            setCurrentTab('ai');
            chrome.storage.local.remove('pendingEnhanceText');
          }
        }
      };

      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => {
        chrome.storage.onChanged.removeListener(handleStorageChange);
      };
    } else {
      // Fallback for development/testing outside Chrome extension
      const sorted = (JSON.parse(localStorage.getItem('clips') || '[]')).sort((a, b) => b.timestamp - a.timestamp);
      setClips(sorted);
      setGroqApiKey(localStorage.getItem('groq_api_key') || '');
      setGroqModel(localStorage.getItem('groq_model') || 'llama-3.3-70b-versatile');
      setGeminiApiKey(localStorage.getItem('gemini_api_key') || '');
    }
  }, []);

  // Individual copy to clipboard
  const handleCopyItem = async (clip) => {
    try {
      await navigator.clipboard.writeText(clip.text);
      setCopiedId(clip.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // Delete individual item
  const handleDeleteItem = async (id) => {
    setSelectedClipIds(prev => prev.filter(x => x !== id));
    await deleteClip(id);
  };

  // Clear all clips
  const handleClearAll = async () => {
    for (const clip of clips) {
      await deleteClip(clip.id);
    }
    setSelectedClipIds([]);
    setShowConfirmClear(false);
  };

  // Toggle selection of a single clip
  const handleToggleSelectClip = (id) => {
    setSelectedClipIds(prev =>
      prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  // Toggle select/deselect all active clips
  const handleToggleSelectAll = () => {
    if (selectedClipIds.length === filteredClips.length) {
      setSelectedClipIds([]);
    } else {
      setSelectedClipIds(filteredClips.map(c => c.id));
    }
  };

  // Delete all selected clips
  const handleDeleteSelected = async () => {
    for (const id of selectedClipIds) {
      await deleteClip(id);
    }
    setSelectedClipIds([]);
    setShowConfirmClear(false);
  };

  // Batch copy and merge selected or all clips (sorted chronologically - oldest first)
  const handleCopyAll = async () => {
    const clipsToCopy = selectedClipIds.length > 0
      ? clips.filter(clip => selectedClipIds.includes(clip.id))
      : filteredClips;

    if (clipsToCopy.length === 0) return;

    const mergedText = [...clipsToCopy]
      .sort((a, b) => a.timestamp - b.timestamp)
      .map(clip => clip.text)
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(mergedText);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (err) {
      console.error('Failed to copy merged text: ', err);
    }
  };

  // Dynamically open the side panel
  const handleOpenSidePanel = async () => {
    if (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.open) {
      try {
        const window = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: window.id });
      } catch (err) {
        console.error('Failed to open side panel:', err);
      }
    }
  };

  // Toggle content expansion (show more / show less)
  const toggleExpand = (id) => {
    setExpandedClipIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Save Settings
  const handleSaveSettings = async () => {
    await saveUserSettings({
      groqApiKey,
      groqModel,
      geminiApiKey,
      defaultSummaryFormat: summaryFormat
    });
    setShowSettings(false);
  };

  // Enhance Text with Groq API
  const handleEnhanceText = () => {
    if (!aiInputText.trim() || isGenerating) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAiError("No internet connection detected. Please check your network connection.");
      return;
    }
    setIsGenerating(true);
    setAiError(null);
    setAiOutputText('');
    setPushedEnhanced(false);

    enhanceTextStream(
      aiInputText,
      aiMode,
      (chunk) => {
        setAiOutputText(prev => prev + chunk);
      },
      (err) => {
        console.error("AI Enhancer Error:", err);
        setIsGenerating(false);
        if (err.message === "API_KEY_MISSING") {
          setAiError("Groq API key is missing. Please configure it in Settings.");
        } else if (err.message === "NO_INTERNET") {
          setAiError("No internet connection detected. Please check your network connection.");
        } else {
          setAiError(err.message || "Failed to connect to Groq. Please check your network and API key.");
        }
      },
      () => {
        setIsGenerating(false);
      }
    );
  };

  // Copy Enhanced Output
  const handleCopyEnhanced = async () => {
    if (!aiOutputText) return;
    try {
      await navigator.clipboard.writeText(aiOutputText);
      setCopiedEnhanced(true);
      setTimeout(() => setCopiedEnhanced(false), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  // Push Enhanced Output to Multi-Clipboard stack (Feature 1)
  const handlePushToStack = async () => {
    if (!aiOutputText.trim()) return;
    const timestamp = Date.now();
    const id = `clip_${timestamp}_${Math.random().toString(36).substring(2, 11)}`;
    const label = aiMode === 'grammar' ? 'Grammar Cleaned' : 'Enhanced Prompt';

    const newClip = {
      id,
      text: aiOutputText,
      url: '',
      title: `AI: ${label}`,
      timestamp
    };

    await saveClip(newClip);
    setPushedEnhanced(true);
    setTimeout(() => setPushedEnhanced(false), 2000);
  };

  // Quick Action to enhance stack item
  const handleSendToAI = (text) => {
    setAiInputText(text);
    setAiOutputText('');
    setAiError(null);
    setCurrentTab('ai');
  };

  // Smart Page & Article Summarizer
  const handleSummarizePage = () => {
    if (isSummarizing) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSummarizerError("No internet connection detected. Please check your network connection.");
      return;
    }

    setIsSummarizing(true);
    setSummarizerError(null);
    setSummaryOutput('');
    setExtractedMeta(null);
    setCopiedSummary(false);
    setPushedSummary(false);

    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) {
      // Fallback for development/testing outside Chrome extension
      setTimeout(() => {
        const mockText = "This is a mock article text simulated in development mode. In the actual chrome extension, this would scrape the webpage content and send it to the Gemini 1.5 Flash API for summarization.";
        setExtractedMeta({ title: "Mock Dev Article", url: "https://example.com/mock-article" });

        summarizeContent(mockText, summaryFormat)
          .then((summary) => {
            setSummaryOutput(summary);
            setIsSummarizing(false);
          })
          .catch((err) => {
            setIsSummarizing(false);
            if (err.message === "GEMINI_API_KEY_MISSING") {
              setSummarizerError("Gemini API key is missing. Please configure it in Settings.");
            } else {
              setSummarizerError(err.message || "Failed to generate summary.");
            }
          });
      }, 1000);
      return;
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab) {
        setIsSummarizing(false);
        setSummarizerError("No active tab found.");
        return;
      }

      // Check if URL is standard web page
      const isWebPage = activeTab.url && (activeTab.url.startsWith("http://") || activeTab.url.startsWith("https://"));
      if (!isWebPage) {
        setIsSummarizing(false);
        setSummarizerError("Extraction is only supported on standard web pages (http/https).");
        return;
      }

      chrome.tabs.sendMessage(activeTab.id, { action: "EXTRACT_PAGE_TEXT" }, (response) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          console.error("Scraping error:", lastError.message);
          setIsSummarizing(false);
          setSummarizerError("Could not connect to the page. Please refresh the tab and try again.");
          return;
        }

        if (!response || response.error) {
          setIsSummarizing(false);
          setSummarizerError(response?.error || "Failed to extract content from page.");
          return;
        }

        const { title, content, url } = response;
        if (!content || !content.trim()) {
          setIsSummarizing(false);
          setSummarizerError("No readable article content could be extracted from this page.");
          return;
        }

        setExtractedMeta({ title, url });

        // Let's summarize the content
        summarizeContent(content, summaryFormat)
          .then((summary) => {
            setSummaryOutput(summary);
            setIsSummarizing(false);
          })
          .catch((err) => {
            setIsSummarizing(false);
            if (err.message === "GEMINI_API_KEY_MISSING") {
              setSummarizerError("Gemini API key is missing. Please configure it in Settings.");
            } else if (err.message === "NO_INTERNET") {
              setSummarizerError("No internet connection detected. Please check your network connection.");
            } else {
              setSummarizerError(err.message || "Failed to summarize page content.");
            }
          });
      });
    });
  };

  // Copy Summary
  const handleCopySummary = async () => {
    if (!summaryOutput) return;
    try {
      await navigator.clipboard.writeText(summaryOutput);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch (err) {
      console.error('Failed to copy summary:', err);
    }
  };

  // Push Summary to Clipboard Stack
  const handlePushSummaryToStack = async () => {
    if (!summaryOutput.trim()) return;
    const timestamp = Date.now();
    const id = `clip_${timestamp}_${Math.random().toString(36).substring(2, 11)}`;
    const formatLabel = summaryFormat === 'bullets'
      ? 'Bullets'
      : summaryFormat === 'executive'
        ? 'Executive TL;DR'
        : 'Action Items';

    const pageTitle = extractedMeta?.title || "Web Page";
    const pageUrl = extractedMeta?.url || "";

    const newClip = {
      id,
      text: summaryOutput,
      url: pageUrl,
      title: `AI Summary (${formatLabel}): ${pageTitle}`,
      timestamp
    };

    await saveClip(newClip);
    setPushedSummary(true);
    setTimeout(() => setPushedSummary(false), 2000);
  };

  // Helpers
  const getDomain = (urlStr) => {
    try {
      const url = new URL(urlStr);
      return url.hostname.replace('www.', '');
    } catch (e) {
      return 'Web';
    }
  };

  const formatTime = (ts) => {
    const diff = Date.now() - ts;
    if (diff < 60000) return 'Just now';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };  return (
    <div className="flex flex-col w-[420px] max-h-[600px] h-[600px] bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-white/10 overflow-hidden">

      {/* HEADER */}
      <Header
        clipsCount={clips.length}
        currentTab={currentTab}
        onOpenSettings={() => setShowSettings(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        user={user}
        onSignOut={handleSignOut}
      />

      {/* TAB NAVIGATION */}
      <div className="flex items-stretch border-b border-neutral-700/60 bg-zinc-950 px-3 py-2 gap-1.5 flex-shrink-0">
        {[
          { key: 'clipboard', label: 'Clips' },
          { key: 'ai', label: 'Enhance' },
          { key: 'summarizer', label: 'Summary' },
          { key: 'vault', label: 'Vault' },
        ].map(({ key, label }) => {
          const isActive = currentTab === key;
          return (
            <button
              key={key}
              onClick={() => setCurrentTab(key)}
              className={`flex-1 py-1 text-[10px] font-bold tracking-wider uppercase rounded-lg transition-all duration-200 ease-out active:scale-95 ${isActive
                  ? 'bg-zinc-900 text-white border border-neutral-700 shadow-[0_1px_3px_rgba(0,0,0,0.4)]'
                  : 'text-zinc-500 hover:text-zinc-350 border border-transparent'
                }`}
            >
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>

      {/* TABS CONTENT */}
      {currentTab === 'clipboard' && (
        <>
          {/* SEARCH BAR */}
          <div className="px-3.5 pt-3 pb-2.5 flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" strokeWidth={1.2} />
              <input
                type="text"
                placeholder="Search your clips…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-8 pr-8 py-2 text-[12px] text-zinc-200 placeholder-zinc-550 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-550 hover:text-zinc-300 transition-colors"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.2} />
                </button>
              )}
            </div>
          </div>

          {/* MULTI-SELECT HEADER BAR */}
          {filteredClips.length > 0 && (
            <div className="px-3.5 pb-2 flex items-center justify-between text-[10px] text-zinc-550 flex-shrink-0">
              <button
                onClick={handleToggleSelectAll}
                className="flex items-center gap-1.5 hover:text-zinc-350 transition-colors focus:outline-none"
              >
                <div
                  className="w-3.5 h-3.5 rounded border flex items-center justify-center transition-all"
                  style={
                    selectedClipIds.length === filteredClips.length
                      ? { backgroundColor: '#F4F4F5', borderColor: '#F4F4F5' }
                      : { borderColor: '#404040', backgroundColor: '#171717' }
                  }
                >
                  {selectedClipIds.length === filteredClips.length && <Check className="w-2.5 h-2.5 text-zinc-950" strokeWidth={2.5} />}
                </div>
                <span className="font-medium">{selectedClipIds.length === filteredClips.length ? "Deselect all" : "Select all"}</span>
              </button>
              {selectedClipIds.length > 0 && (
                <span className="font-semibold text-zinc-300">{selectedClipIds.length} selected</span>
              )}
            </div>
          )}

          {/* SCROLLABLE CLIPS AREA */}
          <main className="flex-1 overflow-y-auto px-3.5 pb-3 min-h-0">
            {filteredClips.length === 0 ? (
              /* EMPTY STATE */
              <div className="flex flex-col items-center justify-center h-full text-center bg-zinc-900/10 border border-dashed border-neutral-700 rounded-xl p-6">
                <div className="p-3 bg-zinc-900/40 border border-neutral-700/80 rounded-full mb-3">
                  <Clipboard className="w-4.5 h-4.5 text-zinc-400" strokeWidth={1.2} />
                </div>
                <h3 className="text-xs font-semibold text-zinc-300">
                  {searchQuery ? "No matching clips" : "Your clip stack is empty"}
                </h3>
                <p className="text-[10px] text-zinc-500 mt-1.5 max-w-[240px] leading-relaxed">
                  {searchQuery
                    ? "Try a different search term."
                    : "Highlight text on any page and press Alt + C, or right-click, to save it here."
                  }
                </p>
                {!searchQuery && (
                  <div className="mt-4 flex flex-col gap-1 text-[9.5px] text-zinc-500 bg-zinc-900/40 px-3 py-2 rounded-lg border border-neutral-700 max-w-[250px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <kbd className="text-zinc-400">Alt+C</kbd>
                      <span>clip the current selection</span>
                    </div>
                    <div className="flex items-center gap-1.5 border-t border-neutral-700/50 pt-1">
                      <kbd className="text-zinc-400">Alt+Shift+E</kbd>
                      <span>enhance the selection</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* CLIPS LIST */
              <div className="space-y-2.5">
                {filteredClips.map((clip) => {
                  const domain = getDomain(clip.url);
                  const isExpanded = expandedClipIds[clip.id];
                  const textSnippet = clip.text;
                  const isLongText = textSnippet.length > 160;
                  const displayParagraph = isLongText && !isExpanded
                    ? `${textSnippet.substring(0, 160)}...`
                    : textSnippet;
                  const isSelected = selectedClipIds.includes(clip.id);

                  return (
                    <div
                      key={clip.id}
                      className={`group relative rounded-xl p-3.5 transition-all duration-300 ease-out flex items-start gap-3 border ${
                        isSelected 
                          ? 'bg-zinc-900/45 backdrop-blur-sm border-violet-500/30 shadow-[0_4px_16px_rgba(0,0,0,0.3)]'
                          : 'bg-zinc-900/10 backdrop-blur-sm border-neutral-700/80 hover:border-neutral-600 hover:bg-zinc-900/25 hover:shadow-[0_4px_16px_rgba(0,0,0,0.15)] hover:-translate-y-[0.5px]'
                      }`}
                    >
                      {/* Card Checkbox */}
                      <button
                        onClick={() => handleToggleSelectClip(clip.id)}
                        className="mt-0.5 flex-shrink-0 focus:outline-none"
                        title={isSelected ? "Deselect item" : "Select item"}
                      >
                        <div
                          className="w-3.5 h-3.5 rounded border flex items-center justify-center transition-all"
                          style={
                            isSelected
                              ? { backgroundColor: '#F4F4F5', borderColor: '#F4F4F5' }
                              : { borderColor: '#404040', backgroundColor: '#171717' }
                          }
                        >
                          {isSelected && <Check className="w-2.5 h-2.5 text-zinc-950" strokeWidth={2.5} />}
                        </div>
                      </button>

                      {/* Main card info */}
                      <div className="flex-1 min-w-0">
                        {/* Clip Header (badges, time, source link) */}
                        <div className="flex items-center justify-between mb-1.5 gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[8.5px] font-mono bg-zinc-900 text-zinc-400 font-semibold px-2 py-0.5 rounded border border-neutral-700/80 max-w-[110px] truncate" title={domain}>
                              {domain}
                            </span>
                            <span className="text-[9px] text-zinc-500 flex-shrink-0 font-mono">
                              {formatTime(clip.timestamp)}
                            </span>
                          </div>

                          {clip.url && (
                            <a
                              href={clip.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 text-zinc-500 hover:text-white rounded hover:bg-zinc-900 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0"
                              title={`Source: ${clip.title}`}
                            >
                              <ExternalLink className="w-3 h-3" strokeWidth={1.2} />
                            </a>
                          )}
                        </div>

                        {/* Clip Text */}
                        <div className="text-[12px] text-zinc-350 whitespace-pre-wrap break-words leading-relaxed select-text mb-1.5">
                          {displayParagraph}
                        </div>

                        {/* Expand / Show More Toggle */}
                        {isLongText && (
                          <button
                            onClick={() => toggleExpand(clip.id)}
                            className="flex items-center gap-1 text-zinc-500 hover:text-zinc-300 text-[9.5px] font-medium mb-1.5 focus:outline-none transition-colors"
                          >
                            <span>{isExpanded ? "Show less" : "Show more"}</span>
                            {isExpanded ? <ChevronUp className="w-2.5 h-2.5" strokeWidth={1.2} /> : <ChevronDown className="w-2.5 h-2.5" strokeWidth={1.2} />}
                          </button>
                        )}

                        {/* Hover Quick Actions inside card */}
                        <div className="flex items-center justify-between mt-1 pt-2 border-t border-neutral-700">
                          <div className="text-[9.5px] text-zinc-500 truncate max-w-[140px] font-medium" title={clip.title}>
                            {clip.title}
                          </div>

                          <div className="flex items-center gap-1 relative z-10">
                            <button
                              onClick={() => handleSendToAI(clip.text)}
                              className="p-1 bg-transparent hover:bg-zinc-900 text-zinc-500 hover:text-white rounded transition-colors"
                              title="Enhance with AI"
                            >
                              <Sparkles className="w-3 h-3" strokeWidth={1.2} />
                            </button>
                            <button
                              onClick={() => handleCopyItem(clip)}
                              className="p-1 rounded transition-colors hover:bg-zinc-900 text-zinc-500 hover:text-white"
                              title="Copy clip"
                            >
                              {copiedId === clip.id ? <Check className="w-3 h-3 text-emerald-400" strokeWidth={1.2} /> : <Copy className="w-3 h-3" strokeWidth={1.2} />}
                            </button>
                            <button
                              onClick={() => handleDeleteItem(clip.id)}
                              className="p-1 bg-transparent hover:bg-red-500/10 text-zinc-500 hover:text-red-400 rounded transition-colors"
                              title="Delete clip"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={1.2} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>

          {/* BOTTOM CONTROLS PANEL */}
          {clips.length > 0 && (
            <footer className="px-3.5 py-3 bg-zinc-950 border-t border-neutral-700 flex-shrink-0">
              {showConfirmClear ? (
                /* Confirm Clear/Delete Dialog */
                <div className="flex items-center justify-between bg-zinc-950 border border-red-800/50 rounded-lg p-2.5 flex-wrap gap-2">
                  <span className="text-[10px] text-red-400 font-medium">
                    {selectedClipIds.length > 0
                      ? `Delete ${selectedClipIds.length} selected clip${selectedClipIds.length > 1 ? 's' : ''}?`
                      : "Delete all clips?"
                    }
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={selectedClipIds.length > 0 ? handleDeleteSelected : handleClearAll}
                      className="px-2.5 py-1 bg-red-650 hover:bg-red-550 text-white text-[10px] font-semibold rounded transition-colors"
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 text-[10px] font-semibold rounded border border-neutral-700 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                /* Default Actions */
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyAll}
                    disabled={filteredClips.length === 0}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed active:scale-[0.98] ${
                      copiedAll 
                        ? 'bg-zinc-950 border border-emerald-500/30 text-emerald-400 shadow-sm' 
                        : 'tactile-button-primary text-zinc-950'
                    }`}
                  >
                    {copiedAll ? (
                      <>
                        <Check className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{selectedClipIds.length > 0 ? "Selection copied!" : "Merged stack copied!"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.2} />
                        <span>
                          {selectedClipIds.length > 0
                            ? `Copy selected (${selectedClipIds.length})`
                            : `Copy all (${filteredClips.length})`
                          }
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowConfirmClear(true)}
                    className={`p-2 rounded-lg border transition-colors ${selectedClipIds.length > 0
                        ? 'border-red-950 bg-red-950/20 hover:bg-red-950/40 text-red-400'
                        : 'border-neutral-700 bg-zinc-900/50 hover:bg-red-950/20 hover:border-red-950/30 text-zinc-500 hover:text-red-400'
                      }`}
                    title={selectedClipIds.length > 0 ? "Delete selected" : "Clear all"}
                  >
                    <Trash className="w-3.5 h-3.5" strokeWidth={1.2} />
                  </button>
                </div>
              )}
            </footer>
          )}
        </>
      )}

      {currentTab === 'ai' && (
        <main className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-3 min-h-0">
          {/* INPUT AREA */}
          <div className="space-y-1.5 flex-shrink-0">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-zinc-500 tracking-wider uppercase">Raw text or prompt</span>
              {clips.length > 0 && (
                <button
                  onClick={() => {
                    setAiInputText(clips[0].text);
                    setAiOutputText('');
                    setAiError(null);
                  }}
                  className="hover:text-white transition-colors flex items-center gap-1 focus:outline-none font-semibold text-zinc-400"
                  title="Load text from last clipped item"
                >
                  <Clipboard className="w-2.5 h-2.5" strokeWidth={1.2} />
                  <span>Load last clip</span>
                </button>
              )}
            </div>
            <textarea
              value={aiInputText}
              onChange={(e) => setAiInputText(e.target.value)}
              placeholder="Type or paste text, or load a clip from your stack…"
              rows={3}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-[12px] text-zinc-200 placeholder-zinc-550 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all resize-none font-sans"
            />
          </div>

          {/* AI MODE SELECTION & ENHANCE TRIGGER */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="flex-1 bg-zinc-900 border border-neutral-700 p-0.5 rounded-lg flex gap-1">
              <button
                onClick={() => setAiMode('grammar')}
                className={`flex-1 py-1.5 text-[10px] font-semibold rounded transition-colors ${aiMode === 'grammar'
                    ? 'bg-zinc-950 text-white border border-neutral-700 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-355'
                  }`}
              >
                Fix grammar
              </button>
              <button
                onClick={() => setAiMode('prompt_enhancer')}
                className={`flex-1 py-1.5 text-[10px] font-semibold rounded transition-colors ${aiMode === 'prompt_enhancer'
                    ? 'bg-zinc-950 text-white border border-neutral-700 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-355'
                  }`}
              >
                Enhance prompt
              </button>
            </div>

            <button
              onClick={handleEnhanceText}
              disabled={!aiInputText.trim() || isGenerating}
              className="px-3.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] tactile-button-primary text-zinc-950"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" strokeWidth={1.5} />
                  <span>Enhancing…</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3 h-3" strokeWidth={1.2} />
                  <span>Enhance</span>
                </>
              )}
            </button>
          </div>

          {/* ERROR DISPLAY */}
          {aiError && (
            <div className="bg-zinc-950 border border-red-800/80 rounded-lg p-2.5 flex flex-col gap-1.5 flex-shrink-0">
              <p className="text-[10px] text-red-400 leading-normal">{aiError}</p>
              {aiError.includes("API key") && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="self-start text-[9px] bg-red-950/20 hover:bg-red-950/40 text-red-300 border border-red-800/30 px-2 py-0.5 rounded transition-colors font-semibold"
                >
                  Configure API key
                </button>
              )}
            </div>
          )}

          {/* OUTPUT AREA */}
          {(aiOutputText || isGenerating) && (
            <div className="flex-1 flex flex-col gap-1.5 min-h-[140px]">
              <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider flex-shrink-0">Enhanced output</span>
              <div className="flex-1 bg-zinc-900/30 border border-neutral-700 rounded-lg p-2.5 text-[11.5px] text-zinc-250 font-mono overflow-y-auto whitespace-pre-wrap select-text leading-relaxed relative min-h-[90px] max-h-[180px]">
                {aiOutputText}
                {isGenerating && !aiOutputText && (
                  <div className="flex items-center gap-1.5 text-zinc-500 italic text-[10px]">
                    <span>Awaiting Groq stream…</span>
                  </div>
                )}
              </div>

              {/* OUTPUT ACTIONS */}
              {aiOutputText && (
                <div className="flex items-center gap-1.5 pt-1 flex-shrink-0">
                  <button
                    onClick={handleCopyEnhanced}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                      copiedEnhanced 
                        ? 'bg-zinc-950 border-emerald-500/30 text-emerald-400 shadow-sm'
                        : 'tactile-button-zinc text-zinc-300'
                    }`}
                  >
                    {copiedEnhanced ? (
                      <><Check className="w-3 h-3" strokeWidth={1.2} /><span>Copied!</span></>
                    ) : (
                      <><Copy className="w-3 h-3" strokeWidth={1.2} /><span>Copy output</span></>
                    )}
                  </button>

                  <button
                    onClick={handlePushToStack}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                      pushedEnhanced 
                        ? 'bg-zinc-950 border-emerald-500/30 text-emerald-400 shadow-sm'
                        : 'tactile-button-zinc text-zinc-300'
                    }`}
                  >
                    {pushedEnhanced ? (
                      <><Check className="w-3 h-3" strokeWidth={1.2} /><span>Pushed!</span></>
                    ) : (
                      <><Clipboard className="w-3 h-3" strokeWidth={1.2} /><span>Push to stack</span></>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {currentTab === 'summarizer' && (
        <main className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-3 min-h-0">
          {/* Format selector and action button */}
          <div className="flex items-end gap-2 flex-shrink-0">
            <div className="flex-1 flex flex-col gap-1">
              <label className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider">
                Summary format
              </label>
              <select
                value={summaryFormat}
                onChange={(e) => setSummaryFormat(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-[12px] text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 cursor-pointer transition-all"
              >
                <option value="bullets">Bullets (3–5 points)</option>
                <option value="executive">Executive TL;DR</option>
                <option value="actionable">Action items</option>
              </select>
            </div>

            <button
              onClick={handleSummarizePage}
              disabled={isSummarizing}
              className="px-3.5 py-1.5 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] tactile-button-primary text-zinc-950"
            >
              {isSummarizing ? (
                <><RefreshCw className="w-3 h-3 animate-spin" strokeWidth={1.5} /><span>Summarizing…</span></>
              ) : (
                <><FileText className="w-3 h-3" strokeWidth={1.2} /><span>Summarize page</span></>
              )}
            </button>
          </div>

          {/* Error display */}
          {summarizerError && (
            <div className="bg-zinc-950 border border-red-800/80 rounded-lg p-2.5 flex flex-col gap-1.5 flex-shrink-0">
              <p className="text-[10px] text-red-400 leading-normal">{summarizerError}</p>
              {summarizerError.includes("API key") && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="self-start text-[9px] bg-red-950/20 hover:bg-red-950/40 text-red-300 border border-red-800/30 px-2 py-0.5 rounded transition-colors font-semibold"
                >
                  Configure API key
                </button>
              )}
            </div>
          )}

          {/* Metadata info */}
          {extractedMeta && (
            <div className="bg-zinc-900/20 border border-neutral-700 rounded-lg p-2.5 text-[10px] text-zinc-500 space-y-0.5 flex-shrink-0">
              <div className="font-semibold text-zinc-350 truncate">Source: {extractedMeta.title}</div>
              <div className="truncate text-zinc-600 text-[9px] font-mono">{extractedMeta.url}</div>
            </div>
          )}

          {/* Loading state skeleton */}
          {isSummarizing && (
            <div className="flex-1 flex flex-col gap-2.5 min-h-[140px] animate-pulse">
              <div className="h-3 bg-zinc-900 rounded w-1/3"></div>
              <div className="flex-1 bg-zinc-900/20 border border-neutral-700 rounded-lg p-3 space-y-2">
                <div className="h-2 bg-zinc-900 rounded w-full"></div>
                <div className="h-2 bg-zinc-900 rounded w-5/6"></div>
                <div className="h-2 bg-zinc-900 rounded w-4/5"></div>
                <div className="h-2 bg-zinc-900 rounded w-full"></div>
              </div>
            </div>
          )}

          {/* Summary output text */}
          {!isSummarizing && summaryOutput && (
            <div className="flex-1 flex flex-col gap-1.5 min-h-[140px]">
              <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider flex-shrink-0">AI summary</span>
              <div className="flex-1 bg-zinc-900/30 border border-neutral-700 rounded-lg p-2.5 text-[11.5px] text-zinc-250 font-mono overflow-y-auto whitespace-pre-wrap select-text leading-relaxed min-h-[90px] max-h-[180px]">
                {summaryOutput}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5 pt-1 flex-shrink-0">
                <button
                  onClick={handleCopySummary}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                    copiedSummary 
                      ? 'bg-zinc-950 border-emerald-500/30 text-emerald-400 shadow-sm'
                      : 'tactile-button-zinc text-zinc-300'
                  }`}
                >
                  {copiedSummary ? (
                    <><Check className="w-3 h-3" strokeWidth={1.2} /><span>Copied summary!</span></>
                  ) : (
                    <><Copy className="w-3 h-3" strokeWidth={1.2} /><span>Copy summary</span></>
                  )}
                </button>

                <button
                  onClick={handlePushSummaryToStack}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center gap-1.5 active:scale-[0.98] ${
                    pushedSummary 
                      ? 'bg-zinc-950 border-emerald-500/30 text-emerald-400 shadow-sm'
                      : 'tactile-button-zinc text-zinc-300'
                  }`}
                >
                  {pushedSummary ? (
                    <><Check className="w-3 h-3" strokeWidth={1.2} /><span>Pushed!</span></>
                  ) : (
                    <><Clipboard className="w-3 h-3" strokeWidth={1.2} /><span>Push to stack</span></>
                  )}
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {currentTab === 'vault' && (
        <div className="flex-1 overflow-hidden min-h-0">
          <PromptVault onOpenAuth={() => setIsAuthModalOpen(true)} />
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-neutral-700 rounded-xl w-full max-w-[300px] p-5 shadow-2xl space-y-4 transform transition-all animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-neutral-700 pb-2">
              <h2 className="text-xs font-semibold text-zinc-200">Settings</h2>
              <button
                onClick={() => setShowSettings(false)}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.2} />
              </button>
            </div>

            {/* API Key Input */}
            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">
                  Groq API key
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={groqApiKey}
                    onChange={(e) => setGroqApiKey(e.target.value)}
                    placeholder="gsk_..."
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-2.5 pr-8 py-1.5 text-xs font-mono text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-550 hover:text-zinc-300"
                  >
                    {showApiKey ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.2} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.2} />}
                  </button>
                </div>
                <p className="text-[9px] text-zinc-500 leading-normal">
                  Get a free key at{" "}
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline text-zinc-400 font-medium"
                  >
                    console.groq.com
                  </a>
                </p>
              </div>

              {/* Model selection dropdown */}
              <div className="space-y-1">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">
                  Groq LLM model
                </label>
                <select
                  value={groqModel}
                  onChange={(e) => setGroqModel(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 cursor-pointer transition-all"
                >
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                  <option value="llama3-8b-8192">llama3-8b-8192</option>
                </select>
              </div>

              {/* Gemini API Key Input */}
              <div className="space-y-1 pt-2.5 border-t border-neutral-700">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">
                  Gemini API key
                </label>
                <div className="relative">
                  <input
                    type={showGeminiApiKey ? "text" : "password"}
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-2.5 pr-8 py-1.5 text-xs font-mono text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiApiKey(!showGeminiApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-550 hover:text-zinc-300"
                  >
                    {showGeminiApiKey ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.2} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.2} />}
                  </button>
                </div>
                <p className="text-[9px] text-zinc-500 leading-normal">
                  Get a free key at{" "}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline text-zinc-400 font-medium"
                  >
                    aistudio.google.com
                  </a>
                </p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={handleSaveSettings}
                className="flex-1 py-2 text-zinc-950 text-xs font-bold rounded-lg transition-all active:scale-[0.98] tactile-button-primary"
              >
                Save
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="flex-1 py-2 text-zinc-350 text-xs font-bold rounded-lg transition-all active:scale-[0.98] tactile-button-zinc"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUTH MODAL */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

    </div>
  );
}