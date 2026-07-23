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
  FileText
} from 'lucide-react';
import { enhanceTextStream } from '../services/groq';
import { summarizeContent } from '../services/gemini';

export default function App() {
  const [clips, setClips] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [expandedClipIds, setExpandedClipIds] = useState({});
  const [selectedClipIds, setSelectedClipIds] = useState([]);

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
  const handleDeleteItem = (id) => {
    const updatedClips = clips.filter(clip => clip.id !== id);
    setSelectedClipIds(prev => prev.filter(x => x !== id));
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips });
    } else {
      setClips(updatedClips);
      localStorage.setItem('clips', JSON.stringify(updatedClips));
    }
  };

  // Clear all clips
  const handleClearAll = () => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: [] }, () => {
        setSelectedClipIds([]);
        setShowConfirmClear(false);
      });
    } else {
      setClips([]);
      setSelectedClipIds([]);
      setShowConfirmClear(false);
      localStorage.setItem('clips', JSON.stringify([]));
    }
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
  const handleDeleteSelected = () => {
    const updatedClips = clips.filter(clip => !selectedClipIds.includes(clip.id));
    setSelectedClipIds([]);
    setShowConfirmClear(false);
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips });
    } else {
      setClips(updatedClips);
      localStorage.setItem('clips', JSON.stringify(updatedClips));
    }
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
  const handleSaveSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ 
        groq_api_key: groqApiKey,
        groq_model: groqModel,
        gemini_api_key: geminiApiKey
      }, () => {
        setShowSettings(false);
      });
    } else {
      localStorage.setItem('groq_api_key', groqApiKey);
      localStorage.setItem('groq_model', groqModel);
      localStorage.setItem('gemini_api_key', geminiApiKey);
      setShowSettings(false);
    }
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
  const handlePushToStack = () => {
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

    const updatedClips = [newClip, ...clips];
    
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips }, () => {
        setPushedEnhanced(true);
        setTimeout(() => setPushedEnhanced(false), 2000);
      });
    } else {
      setClips(updatedClips);
      localStorage.setItem('clips', JSON.stringify(updatedClips));
      setPushedEnhanced(true);
      setTimeout(() => setPushedEnhanced(false), 2000);
    }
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
  const handlePushSummaryToStack = () => {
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

    const updatedClips = [newClip, ...clips];
    
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips }, () => {
        setPushedSummary(true);
        setTimeout(() => setPushedSummary(false), 2000);
      });
    } else {
      setClips(updatedClips);
      localStorage.setItem('clips', JSON.stringify(updatedClips));
      setPushedSummary(true);
      setTimeout(() => setPushedSummary(false), 2000);
    }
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
  };

  return (
    <div className="flex flex-col h-[550px] w-full bg-slate-950 text-slate-100 selection:bg-violet-500/30 selection:text-violet-200">
      
      {/* HEADER */}
      <header className="flex items-center justify-between px-4 py-3 bg-slate-900/60 border-b border-slate-800 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-violet-600/20 border border-violet-500/30 rounded-lg">
            <Clipboard className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
              OmniToolkit
            </h1>
            <p className="text-[10px] text-slate-400 leading-none">Multi-Clipboard</p>
          </div>
        </div>

        <div className="flex items-center space-x-1.5">
          {clips.length > 0 && currentTab === 'clipboard' && (
            <span className="text-xs bg-slate-800 text-slate-300 font-semibold px-2 py-0.5 rounded-full border border-slate-700 mr-1.5">
              {clips.length}
            </span>
          )}
          {typeof chrome !== 'undefined' && chrome.sidePanel && (
            <button 
              onClick={handleOpenSidePanel}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-violet-400 transition-colors"
              title="Open in Side Panel"
            >
              <Columns className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={() => setShowSettings(true)}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-violet-400 transition-colors"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* TABS SWITCHER */}
      <div className="flex border-b border-slate-900 bg-slate-950/40 p-1">
        <button
          onClick={() => setCurrentTab('clipboard')}
          className={`flex-1 flex items-center justify-center space-x-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            currentTab === 'clipboard'
              ? 'bg-slate-900 border border-slate-800 text-violet-400 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Clipboard className="w-3.5 h-3.5" />
          <span>Clipboard Stack</span>
        </button>
        <button
          onClick={() => setCurrentTab('ai')}
          className={`flex-1 flex items-center justify-center space-x-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            currentTab === 'ai'
              ? 'bg-slate-900 border border-slate-800 text-violet-400 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          <span>AI Text Enhancer</span>
        </button>
        <button
          onClick={() => setCurrentTab('summarizer')}
          className={`flex-1 flex items-center justify-center space-x-1.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            currentTab === 'summarizer'
              ? 'bg-slate-900 border border-slate-800 text-violet-400 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-violet-400" />
          <span>AI Summarizer</span>
        </button>
      </div>

      {/* TABS CONTENT */}
      {currentTab === 'clipboard' && (
        <>
          {/* SEARCH BAR */}
          <div className="px-4 py-2.5 bg-slate-955">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search clipboard stack..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/30 transition-all"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* MULTI-SELECT HEADER BAR */}
          {filteredClips.length > 0 && (
            <div className="px-4 pb-2 flex items-center justify-between text-xs text-slate-400">
              <button 
                onClick={handleToggleSelectAll}
                className="flex items-center space-x-2 hover:text-slate-200 transition-colors focus:outline-none"
              >
                <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${
                  selectedClipIds.length === filteredClips.length 
                    ? 'bg-violet-600 border-violet-500 text-white' 
                    : 'border-slate-700 bg-slate-900'
                }`}>
                  {selectedClipIds.length === filteredClips.length && <Check className="w-2.5 h-2.5" />}
                </div>
                <span>{selectedClipIds.length === filteredClips.length ? "Deselect All" : "Select All"}</span>
              </button>
              {selectedClipIds.length > 0 && (
                <span className="text-violet-400 font-medium">{selectedClipIds.length} selected</span>
              )}
            </div>
          )}

          {/* SCROLLABLE CLIPS AREA */}
          <main className="flex-1 overflow-y-auto px-4 pb-4">
            {filteredClips.length === 0 ? (
              /* EMPTY STATE */
              <div className="flex flex-col items-center justify-center h-full py-8 text-center bg-slate-900/20 border border-dashed border-slate-800/80 rounded-2xl p-6">
                <div className="p-3 bg-slate-900/50 rounded-full border border-slate-800 mb-3 animate-pulse">
                  <Sparkles className="w-6 h-6 text-violet-400/80" />
                </div>
                <h3 className="text-sm font-semibold text-slate-300">
                  {searchQuery ? "No matching clips" : "Clipboard stack is empty"}
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-[240px]">
                  {searchQuery 
                    ? "Try searching for a different term or keyword." 
                    : "Highlight text on any page and press Alt + C or right-click to clip."
                  }
                </p>
                {!searchQuery && (
                  <div className="mt-4 flex flex-col space-y-1.5 text-[10px] text-slate-400 bg-slate-900/40 px-3 py-2 rounded-lg border border-slate-850 max-w-[250px]">
                    <div className="flex items-center space-x-1.5">
                      <Info className="w-3 h-3 text-slate-400" />
                      <span><strong>Alt + C</strong> to clip selection</span>
                    </div>
                    <div className="flex items-center space-x-1.5 border-t border-slate-800/40 pt-1.5">
                      <Sparkles className="w-3 h-3 text-violet-400" />
                      <span><strong>Alt + Shift + E</strong> to enhance selection</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* CLIPS LIST */
              <div className="space-y-3">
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
                      className={`group relative border rounded-xl p-3 transition-all duration-200 flex items-start space-x-2.5 ${
                        isSelected 
                          ? 'bg-slate-900/80 border-violet-500/40 shadow-[0_0_15px_rgba(124,58,237,0.05)]' 
                          : 'bg-slate-900/50 hover:bg-slate-900 border-slate-900 hover:border-slate-800'
                      }`}
                    >
                      {/* Card Checkbox */}
                      <button
                        onClick={() => handleToggleSelectClip(clip.id)}
                        className="mt-1 flex-shrink-0 focus:outline-none"
                        title={isSelected ? "Deselect item" : "Select item"}
                      >
                        <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-violet-600 border-violet-500 text-white'
                            : 'border-slate-750 bg-slate-950 hover:border-slate-655'
                        }`}>
                          {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                        </div>
                      </button>

                      {/* Main card info */}
                      <div className="flex-1 min-w-0">
                        {/* Clip Header (badges, time, source link) */}
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[9px] bg-violet-500/10 text-violet-300 font-medium px-1.5 py-0.5 rounded-full border border-violet-500/20 max-w-[100px] truncate" title={domain}>
                              {domain}
                            </span>
                            <span className="text-[9px] text-slate-500">•</span>
                            <span className="text-[9px] text-slate-500 font-medium">
                              {formatTime(clip.timestamp)}
                            </span>
                          </div>

                          <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {clip.url && (
                              <a 
                                href={clip.url} 
                                target="_blank" 
                                rel="noreferrer"
                                className="p-1 text-slate-500 hover:text-slate-300 rounded hover:bg-slate-800 transition-colors"
                                title={`Source: ${clip.title}`}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Clip Text */}
                        <div className="text-xs text-slate-300 whitespace-pre-wrap break-words leading-relaxed select-text pr-1 mb-1.5">
                          {displayParagraph}
                        </div>

                        {/* Expand / Show More Toggle */}
                        {isLongText && (
                          <button 
                            onClick={() => toggleExpand(clip.id)}
                            className="flex items-center space-x-1 text-slate-500 hover:text-violet-400 text-[10px] font-semibold mb-1.5 mt-1 focus:outline-none transition-colors"
                          >
                            {isExpanded ? (
                              <>
                                <span>Show less</span>
                                <ChevronUp className="w-2.5 h-2.5" />
                              </>
                            ) : (
                              <>
                                <span>Show more</span>
                                <ChevronDown className="w-2.5 h-2.5" />
                              </>
                            )}
                          </button>
                        )}

                        {/* Hover Quick Actions inside card */}
                        <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-800/40">
                          <div className="text-[9px] text-slate-500 truncate max-w-[130px]" title={clip.title}>
                            {clip.title}
                          </div>

                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => handleSendToAI(clip.text)}
                              className="p-1 bg-slate-900 border border-slate-850 hover:border-violet-500/30 hover:bg-violet-500/10 text-slate-400 hover:text-violet-400 rounded transition-colors"
                              title="Enhance with AI"
                            >
                              <Sparkles className="w-3 h-3 text-violet-400" />
                            </button>
                            <button
                              onClick={() => handleCopyItem(clip)}
                              className={`p-1 rounded border transition-all ${
                                copiedId === clip.id 
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.1)]' 
                                  : 'bg-slate-900 border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200'
                              }`}
                              title="Copy Clip"
                            >
                              {copiedId === clip.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            </button>
                            <button
                              onClick={() => handleDeleteItem(clip.id)}
                              className="p-1 bg-slate-900 border border-slate-850 hover:border-red-955 hover:bg-red-500/10 text-slate-400 hover:text-red-400 rounded transition-colors"
                              title="Delete Clip"
                            >
                              <Trash2 className="w-3 h-3" />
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
            <footer className="px-4 py-2.5 bg-slate-900/60 border-t border-slate-800/80 backdrop-blur-md">
              {showConfirmClear ? (
                /* Confirm Clear/Delete Dialog */
                <div className="flex items-center justify-between bg-red-950/20 border border-red-500/30 rounded-xl p-2 flex-wrap gap-2">
                  <span className="text-[10px] text-red-300 font-semibold">
                    {selectedClipIds.length > 0 
                      ? `Delete ${selectedClipIds.length} selected clip(s)?` 
                      : "Delete all clips?"
                    }
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={selectedClipIds.length > 0 ? handleDeleteSelected : handleClearAll}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold rounded transition-colors"
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                /* Default Actions */
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleCopyAll}
                    disabled={filteredClips.length === 0}
                    className={`flex-1 flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      copiedAll 
                        ? 'bg-emerald-600 text-white shadow-[0_4px_12px_rgba(16,185,129,0.3)]' 
                        : 'bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40 disabled:hover:bg-violet-600 disabled:cursor-not-allowed shadow-[0_4px_12px_rgba(124,58,237,0.3)]'
                    }`}
                  >
                    {copiedAll ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {selectedClipIds.length > 0 ? "Copied Selection!" : "Copied Merged Stack!"}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {selectedClipIds.length > 0 
                            ? `Copy Selected (${selectedClipIds.length})` 
                            : `Copy All (${filteredClips.length})`
                          }
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowConfirmClear(true)}
                    className={`p-1.5 border rounded-lg transition-all ${
                      selectedClipIds.length > 0 
                        ? 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400' 
                        : 'border-slate-800 bg-slate-900/50 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 text-slate-400'
                    }`}
                    title={selectedClipIds.length > 0 ? "Delete Selected" : "Clear All"}
                  >
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </footer>
          )}
        </>
      )}

      {currentTab === 'ai' && (
        <main className="flex-1 overflow-y-auto px-4 py-3 flex flex-col space-y-3">
          {/* INPUT AREA */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-semibold text-slate-300">RAW TEXT / PROMPT</span>
              {clips.length > 0 && (
                <button
                  onClick={() => {
                    setAiInputText(clips[0].text);
                    setAiOutputText('');
                    setAiError(null);
                  }}
                  className="text-violet-400 hover:text-violet-300 transition-colors flex items-center space-x-1 focus:outline-none"
                  title="Load text from last clipped item"
                >
                  <Clipboard className="w-2.5 h-2.5" />
                  <span>Load Last Clip</span>
                </button>
              )}
            </div>
            <textarea
              value={aiInputText}
              onChange={(e) => setAiInputText(e.target.value)}
              placeholder="Type or paste text, or load a clip from your stack..."
              rows={3}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/30 transition-all resize-none"
            />
          </div>

          {/* AI MODE SELECTION & ENHANCE TRIGGER */}
          <div className="flex items-center space-x-2">
            <div className="flex-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5 flex space-x-0.5">
              <button
                onClick={() => setAiMode('grammar')}
                className={`flex-1 py-1 text-[10px] font-bold rounded transition-all ${
                  aiMode === 'grammar'
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/20 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Fix Grammar
              </button>
              <button
                onClick={() => setAiMode('prompt_enhancer')}
                className={`flex-1 py-1 text-[10px] font-bold rounded transition-all ${
                  aiMode === 'prompt_enhancer'
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/20 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Enhance Prompt
              </button>
            </div>

            <button
              onClick={handleEnhanceText}
              disabled={!aiInputText.trim() || isGenerating}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center space-x-1 ${
                !aiInputText.trim() || isGenerating
                  ? 'bg-slate-850 text-slate-500 cursor-not-allowed border border-slate-800'
                  : 'bg-violet-600 hover:bg-violet-500 text-white shadow-[0_4px_12px_rgba(124,58,237,0.2)] border border-violet-500'
              }`}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin text-violet-300" />
                  <span>Enhancing...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3 h-3 text-violet-300" />
                  <span>Enhance</span>
                </>
              )}
            </button>
          </div>

          {/* ERROR DISPLAY */}
          {aiError && (
            <div className="bg-red-950/20 border border-red-500/20 rounded-lg p-2.5 flex flex-col space-y-1.5">
              <p className="text-[10px] text-red-300 leading-normal">{aiError}</p>
              {aiError.includes("API key") && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="self-start text-[9px] bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-2 py-0.5 rounded transition-colors font-semibold"
                >
                  Configure API Key
                </button>
              )}
            </div>
          )}

          {/* OUTPUT AREA */}
          {(aiOutputText || isGenerating) && (
            <div className="flex-1 flex flex-col space-y-1.5 min-h-[140px]">
              <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">ENHANCED OUTPUT</span>
              <div className="flex-1 bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 overflow-y-auto whitespace-pre-wrap select-text leading-relaxed relative min-h-[90px] max-h-[180px]">
                {aiOutputText}
                {isGenerating && !aiOutputText && (
                  <div className="flex items-center space-x-1.5 text-slate-500 italic text-[10px] animate-pulse">
                    <span>Awaiting Groq stream...</span>
                  </div>
                )}
              </div>

              {/* OUTPUT ACTIONS */}
              {aiOutputText && (
                <div className="flex items-center space-x-1.5 pt-1">
                  <button
                    onClick={handleCopyEnhanced}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center space-x-1 ${
                      copiedEnhanced
                        ? 'bg-emerald-600/15 border-emerald-500/35 text-emerald-400'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {copiedEnhanced ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-slate-400" />
                        <span>Copy Output</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handlePushToStack}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center space-x-1 ${
                      pushedEnhanced
                        ? 'bg-emerald-600/15 border-emerald-500/35 text-emerald-400'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {pushedEnhanced ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Pushed to Stack!</span>
                      </>
                    ) : (
                      <>
                        <Clipboard className="w-3 h-3 text-slate-400" />
                        <span>Push to Stack</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {currentTab === 'summarizer' && (
        <main className="flex-1 overflow-y-auto px-4 py-3 flex flex-col space-y-3">
          {/* Format selector and action button */}
          <div className="flex items-end space-x-2">
            <div className="flex-1 flex flex-col space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Summary Format
              </label>
              <select
                value={summaryFormat}
                onChange={(e) => setSummaryFormat(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50 cursor-pointer"
              >
                <option value="bullets">Bullets (3-5 points)</option>
                <option value="executive">Executive TL;DR</option>
                <option value="actionable">Action Items</option>
              </select>
            </div>

            <button
              onClick={handleSummarizePage}
              disabled={isSummarizing}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center space-x-1 ${
                isSummarizing
                  ? 'bg-slate-850 text-slate-500 cursor-not-allowed border border-slate-800'
                  : 'bg-violet-600 hover:bg-violet-500 text-white shadow-[0_4px_12px_rgba(124,58,237,0.2)] border border-violet-500'
              }`}
            >
              {isSummarizing ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin text-violet-300" />
                  <span>Summarizing...</span>
                </>
              ) : (
                <>
                  <FileText className="w-3 h-3 text-violet-300" />
                  <span>Summarize Page</span>
                </>
              )}
            </button>
          </div>

          {/* Error display */}
          {summarizerError && (
            <div className="bg-red-950/20 border border-red-500/20 rounded-lg p-2.5 flex flex-col space-y-1.5">
              <p className="text-[10px] text-red-300 leading-normal">{summarizerError}</p>
              {summarizerError.includes("API key") && (
                <button
                  onClick={() => setShowSettings(true)}
                  className="self-start text-[9px] bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-2 py-0.5 rounded transition-colors font-semibold"
                >
                  Configure API Key
                </button>
              )}
            </div>
          )}

          {/* Metadata info */}
          {extractedMeta && (
            <div className="bg-slate-900/30 border border-slate-850 rounded-lg p-2 text-[10px] text-slate-400 space-y-0.5">
              <div className="font-semibold text-slate-350 truncate">Source: {extractedMeta.title}</div>
              <div className="truncate text-slate-500 text-[9px]">{extractedMeta.url}</div>
            </div>
          )}

          {/* Loading state skeleton */}
          {isSummarizing && (
            <div className="flex-1 flex flex-col space-y-2.5 min-h-[140px] animate-pulse">
              <div className="h-3 bg-slate-800/45 rounded w-1/3"></div>
              <div className="flex-1 bg-slate-900/40 border border-slate-850 rounded-lg p-3 space-y-2">
                <div className="h-2.5 bg-slate-800/30 rounded w-full"></div>
                <div className="h-2.5 bg-slate-800/30 rounded w-5/6"></div>
                <div className="h-2.5 bg-slate-800/30 rounded w-4/5"></div>
                <div className="h-2.5 bg-slate-800/30 rounded w-full"></div>
              </div>
            </div>
          )}

          {/* Summary output text */}
          {!isSummarizing && summaryOutput && (
            <div className="flex-1 flex flex-col space-y-1.5 min-h-[140px]">
              <span className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">AI Summary</span>
              <div className="flex-1 bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 overflow-y-auto whitespace-pre-wrap select-text leading-relaxed min-h-[90px] max-h-[180px]">
                {summaryOutput}
              </div>

              {/* Action buttons */}
              <div className="flex items-center space-x-1.5 pt-1">
                <button
                  onClick={handleCopySummary}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center space-x-1 ${
                    copiedSummary
                      ? 'bg-emerald-600/15 border-emerald-500/35 text-emerald-400'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied Summary!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-slate-400" />
                      <span>Copy Summary</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handlePushSummaryToStack}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all border flex items-center justify-center space-x-1 ${
                    pushedSummary
                      ? 'bg-emerald-600/15 border-emerald-500/35 text-emerald-400'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {pushedSummary ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Pushed to Stack!</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3 h-3 text-slate-400" />
                      <span>Push to Stack</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-[260px] p-4 shadow-2xl space-y-3.5 transform transition-all animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <h2 className="text-xs font-bold text-slate-200">OmniToolkit Settings</h2>
              <button 
                onClick={() => setShowSettings(false)}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* API Key Input */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                  Groq API Key
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={groqApiKey}
                    onChange={(e) => setGroqApiKey(e.target.value)}
                    placeholder="gsk_..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-2.5 pr-8 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                  >
                    {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[8px] text-slate-500 leading-normal">
                  Get a free key at{" "}
                  <a 
                    href="https://console.groq.com/keys" 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-violet-400 hover:underline"
                  >
                    console.groq.com
                  </a>
                </p>
              </div>

              {/* Model selection dropdown */}
              <div className="space-y-1 font-sans">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                  Groq LLM Model
                </label>
                <select
                  value={groqModel}
                  onChange={(e) => setGroqModel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50 cursor-pointer"
                >
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
                  <option value="llama3-8b-8192">llama3-8b-8192</option>
                </select>
              </div>

              {/* Gemini API Key Input */}
              <div className="space-y-1 pt-1.5 border-t border-slate-800/60">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                  Gemini API Key
                </label>
                <div className="relative">
                  <input
                    type={showGeminiApiKey ? "text" : "password"}
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-2.5 pr-8 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiApiKey(!showGeminiApiKey)}
                    className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                  >
                    {showGeminiApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[8px] text-slate-500 leading-normal">
                  Get a free key at{" "}
                  <a 
                    href="https://aistudio.google.com/app/apikey" 
                    target="_blank" 
                    rel="noreferrer"
                    className="text-violet-400 hover:underline"
                  >
                    aistudio.google.com
                  </a>
                </p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center space-x-2 pt-1.5">
              <button
                onClick={handleSaveSettings}
                className="flex-1 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-lg transition-colors border border-violet-500 shadow-sm"
              >
                Save
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-lg transition-colors border border-slate-750"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
