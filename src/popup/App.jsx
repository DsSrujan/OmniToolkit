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
  ChevronUp
} from 'lucide-react';

export default function App() {
  const [clips, setClips] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [expandedClipIds, setExpandedClipIds] = useState({});
  const [selectedClipIds, setSelectedClipIds] = useState([]);

  // Filter clips based on search query
  const filteredClips = clips.filter(clip => 
    clip.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
    clip.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    clip.url.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 1. Sync clips state with chrome.storage.local
  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      // Initial Load
      chrome.storage.local.get({ clips: [] }, (result) => {
        // Sort descending by timestamp (newest first)
        const sorted = (result.clips || []).sort((a, b) => b.timestamp - a.timestamp);
        setClips(sorted);
      });

      // Realtime listener for storage changes
      const handleStorageChange = (changes, areaName) => {
        if (areaName === 'local' && changes.clips) {
          const sorted = (changes.clips.newValue || []).sort((a, b) => b.timestamp - a.timestamp);
          setClips(sorted);
        }
      };

      chrome.storage.onChanged.addListener(handleStorageChange);
      return () => {
        chrome.storage.onChanged.removeListener(handleStorageChange);
      };
    }
  }, []);

  // 2. Individual copy to clipboard
  const handleCopyItem = async (clip) => {
    try {
      await navigator.clipboard.writeText(clip.text);
      setCopiedId(clip.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // 3. Delete individual item
  const handleDeleteItem = (id) => {
    const updatedClips = clips.filter(clip => clip.id !== id);
    setSelectedClipIds(prev => prev.filter(x => x !== id));
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips });
    } else {
      setClips(updatedClips);
    }
  };

  // 4. Clear all clips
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
    }
  };

  // 4b. Toggle selection of a single clip
  const handleToggleSelectClip = (id) => {
    setSelectedClipIds(prev => 
      prev.includes(id) 
        ? prev.filter(x => x !== id) 
        : [...prev, id]
    );
  };

  // 4c. Toggle select/deselect all active clips
  const handleToggleSelectAll = () => {
    if (selectedClipIds.length === filteredClips.length) {
      setSelectedClipIds([]);
    } else {
      setSelectedClipIds(filteredClips.map(c => c.id));
    }
  };

  // 4d. Delete all selected clips
  const handleDeleteSelected = () => {
    const updatedClips = clips.filter(clip => !selectedClipIds.includes(clip.id));
    setSelectedClipIds([]);
    setShowConfirmClear(false);
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ clips: updatedClips });
    } else {
      setClips(updatedClips);
    }
  };

  // 5. Batch copy and merge selected or all clips (sorted chronologically - oldest first)
  const handleCopyAll = async () => {
    const clipsToCopy = selectedClipIds.length > 0
      ? clips.filter(clip => selectedClipIds.includes(clip.id))
      : filteredClips;

    if (clipsToCopy.length === 0) return;

    // Merge clips with double newlines, sorting oldest clips first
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

  // 6. Dynamically open the side panel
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

  // 7. Toggle content expansion (show more / show less)
  const toggleExpand = (id) => {
    setExpandedClipIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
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

        <div className="flex items-center space-x-2">
          {clips.length > 0 && (
            <span className="text-xs bg-slate-800 text-slate-300 font-semibold px-2 py-0.5 rounded-full border border-slate-700">
              {clips.length}
            </span>
          )}
          {typeof chrome !== 'undefined' && chrome.sidePanel && (
            <button 
              onClick={handleOpenSidePanel}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-violet-400 transition-colors"
              title="Open in Side Panel"
            >
              <Columns className="w-4.5 h-4.5" />
            </button>
          )}
        </div>
      </header>

      {/* SEARCH BAR */}
      <div className="px-4 py-3 bg-slate-950">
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
              <div className="mt-4 flex items-center space-x-1 text-[10px] text-slate-400 bg-slate-900/40 px-3 py-1 rounded-lg border border-slate-800">
                <Info className="w-3 h-3 text-slate-400" />
                <span>Hotkey: <strong>Alt + C</strong> to clip selection</span>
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
                  className={`group relative border rounded-xl p-3.5 transition-all duration-200 flex items-start space-x-3 ${
                    isSelected 
                      ? 'bg-slate-900/80 border-violet-500/40 shadow-[0_0_15px_rgba(124,58,237,0.05)]' 
                      : 'bg-slate-900/50 hover:bg-slate-900 border-slate-850 hover:border-slate-800'
                  }`}
                >
                  {/* Card Checkbox */}
                  <button
                    onClick={() => handleToggleSelectClip(clip.id)}
                    className="mt-1 flex-shrink-0 focus:outline-none"
                    title={isSelected ? "Deselect item" : "Select item"}
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                      isSelected
                        ? 'bg-violet-600 border-violet-500 text-white'
                        : 'border-slate-750 bg-slate-950 hover:border-slate-600'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </div>
                  </button>

                  {/* Main card info */}
                  <div className="flex-1 min-w-0">
                    {/* Clip Header (badges, time, source link) */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] bg-violet-500/10 text-violet-300 font-medium px-2 py-0.5 rounded-full border border-violet-500/20 max-w-[120px] truncate" title={domain}>
                          {domain}
                        </span>
                        <span className="text-[10px] text-slate-500">•</span>
                        <span className="text-[10px] text-slate-500 font-medium">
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
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Clip Text */}
                    <div className="text-sm text-slate-300 whitespace-pre-wrap break-words leading-relaxed select-text pr-1 mb-2">
                      {displayParagraph}
                    </div>

                    {/* Expand / Show More Toggle */}
                    {isLongText && (
                      <button 
                        onClick={() => toggleExpand(clip.id)}
                        className="flex items-center space-x-1 text-slate-500 hover:text-violet-400 text-xs font-semibold mb-2 mt-1 focus:outline-none transition-colors"
                      >
                        {isExpanded ? (
                          <>
                            <span>Show less</span>
                            <ChevronUp className="w-3 h-3" />
                          </>
                        ) : (
                          <>
                            <span>Show more</span>
                            <ChevronDown className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    )}

                    {/* Hover Quick Actions inside card */}
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/40">
                      <div className="text-[10px] text-slate-500 truncate max-w-[150px] sm:max-w-[200px]" title={clip.title}>
                        {clip.title}
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleCopyItem(clip)}
                          className={`p-1.5 rounded-lg border transition-all ${
                            copiedId === clip.id 
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.1)]' 
                              : 'bg-slate-900 border-slate-850 hover:border-slate-700 text-slate-400 hover:text-slate-200'
                          }`}
                          title="Copy Clip"
                        >
                          {copiedId === clip.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => handleDeleteItem(clip.id)}
                          className="p-1.5 bg-slate-900 border border-slate-850 hover:border-red-950 hover:bg-red-500/10 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                          title="Delete Clip"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
        <footer className="px-4 py-3 bg-slate-900/60 border-t border-slate-800/80 backdrop-blur-md">
          {showConfirmClear ? (
            /* Confirm Clear/Delete Dialog */
            <div className="flex items-center justify-between bg-red-950/20 border border-red-500/30 rounded-xl p-2.5">
              <span className="text-xs text-red-300 font-medium">
                {selectedClipIds.length > 0 
                  ? `Delete ${selectedClipIds.length} selected clip(s)?` 
                  : "Delete all clips?"
                }
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={selectedClipIds.length > 0 ? handleDeleteSelected : handleClearAll}
                  className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  Yes, delete
                </button>
                <button
                  onClick={() => setShowConfirmClear(false)}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-lg transition-colors"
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
                className={`flex-1 flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  copiedAll 
                    ? 'bg-emerald-600 text-white shadow-[0_4px_12px_rgba(16,185,129,0.3)]' 
                    : 'bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40 disabled:hover:bg-violet-600 disabled:cursor-not-allowed shadow-[0_4px_12px_rgba(124,58,237,0.3)]'
                }`}
              >
                {copiedAll ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>
                      {selectedClipIds.length > 0 ? "Copied Selection!" : "Copied Merged Stack!"}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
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
                className={`p-2 border rounded-xl transition-all ${
                  selectedClipIds.length > 0 
                    ? 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400' 
                    : 'border-slate-800 bg-slate-900/50 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400 text-slate-400'
                }`}
                title={selectedClipIds.length > 0 ? "Delete Selected" : "Clear All"}
              >
                <Trash className="w-4 h-4" />
              </button>
            </div>
          )}
        </footer>
      )}

    </div>
  );
}
