import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Copy, 
  Plus, 
  Trash2, 
  Edit3, 
  Cloud, 
  CloudOff, 
  Check, 
  X, 
  Tag,
  AlertCircle
} from 'lucide-react';
import { savePrompt, deletePrompt, subscribeToPrompts } from '../services/cloudStorage';
import { auth } from '../services/firebase';

export default function PromptVault({ onOpenAuth }) {
  const [prompts, setPrompts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  
  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState(null); // null means "+ New Prompt"
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('General');
  const [tagsString, setTagsString] = useState('');

  // Variable filling state
  const [fillingPrompt, setFillingPrompt] = useState(null);
  const [variables, setVariables] = useState({}); // { name: value }

  const isLoggedIn = !!auth.currentUser;

  // Real-time subscribe to prompts from cloudStorage
  useEffect(() => {
    const unsubscribe = subscribeToPrompts((updatedPrompts) => {
      setPrompts(updatedPrompts || []);
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isLoggedIn]);

  // Extract unique variables like {{topic}} from text
  const getVariables = (text) => {
    const matches = text.match(/\{\{([^}]+)\}\}/g) || [];
    return [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '').trim()))];
  };

  const handleCopy = async (prompt) => {
    const vars = getVariables(prompt.content);
    if (vars.length > 0) {
      // Prompt has variables, show the filler form
      setFillingPrompt(prompt);
      const initialVars = {};
      vars.forEach(v => {
        initialVars[v] = '';
      });
      setVariables(initialVars);
      return;
    }

    // No variables, copy immediately
    try {
      await navigator.clipboard.writeText(prompt.content);
      setCopiedId(prompt.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (err) {
      console.error("Failed to copy prompt:", err);
    }
  };

  const handleCopyCompiled = async () => {
    if (!fillingPrompt) return;
    let compiledContent = fillingPrompt.content;
    
    Object.keys(variables).forEach(v => {
      const regex = new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`, 'g');
      compiledContent = compiledContent.replace(regex, variables[v] || `{{${v}}}`);
    });

    try {
      await navigator.clipboard.writeText(compiledContent);
      setCopiedId(fillingPrompt.id);
      setFillingPrompt(null);
      setTimeout(() => setCopiedId(null), 1500);
    } catch (err) {
      console.error("Failed to copy compiled prompt:", err);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const tags = tagsString
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    const promptData = {
      title: title.trim(),
      content: content.trim(),
      category: category.trim() || 'General',
      tags,
      updatedAt: Date.now()
    };

    if (editingPrompt) {
      promptData.id = editingPrompt.id;
    }

    await savePrompt(promptData);
    
    // Reset form
    setTitle('');
    setContent('');
    setCategory('General');
    setTagsString('');
    setEditingPrompt(null);
    setIsFormOpen(false);
  };

  const handleEdit = (prompt) => {
    setEditingPrompt(prompt);
    setTitle(prompt.title || '');
    setContent(prompt.content || '');
    setCategory(prompt.category || 'General');
    setTagsString((prompt.tags || []).join(', '));
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (confirm("Delete this prompt template?")) {
      await deletePrompt(id);
    }
  };

  // Filter prompts
  const filteredPrompts = prompts.filter(p => {
    const matchesSearch = p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.tags && p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())));
    return matchesSearch;
  });

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      
      {/* Sync Status Banner */}
      <div className={`px-4 py-1.5 flex items-center justify-between text-[10px] border-b ${
        isLoggedIn 
          ? 'bg-emerald-950/20 border-emerald-900/30 text-emerald-400' 
          : 'bg-amber-950/20 border-amber-900/30 text-amber-400'
      }`}>
        <div className="flex items-center space-x-1.5">
          {isLoggedIn ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span className="font-semibold">Cloud Synced</span>
            </>
          ) : (
            <>
              <CloudOff className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-semibold">Upgrade / Sign In to Sync</span>
            </>
          )}
        </div>
        {!isLoggedIn && (
          <button 
            onClick={onOpenAuth}
            className="text-[9px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded border border-amber-500/20 transition-colors"
          >
            Sign In
          </button>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-4 py-2 flex items-center space-x-2 bg-slate-950">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-850 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-505 focus:outline-none focus:border-violet-500/50"
          />
        </div>
        <button
          onClick={() => {
            setEditingPrompt(null);
            setTitle('');
            setContent('');
            setCategory('General');
            setTagsString('');
            setIsFormOpen(true);
          }}
          className="p-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-lg border border-violet-500 flex items-center justify-center transition-colors"
          title="New Prompt Template"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Prompts Grid */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
        {filteredPrompts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center bg-slate-900/15 border border-dashed border-slate-850 rounded-2xl p-6">
            <AlertCircle className="w-6 h-6 text-slate-500 mb-2" />
            <h3 className="text-xs font-semibold text-slate-300">No prompt templates</h3>
            <p className="text-[10px] text-slate-500 mt-1 max-w-[200px]">
              {searchQuery ? "Try refining your search query." : "Click the + button to save your first AI prompt template."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {filteredPrompts.map(prompt => {
              const hasVars = getVariables(prompt.content).length > 0;
              return (
                <div 
                  key={prompt.id}
                  className="bg-slate-900/40 border border-slate-850 rounded-xl p-3 hover:border-slate-750 hover:bg-slate-900/60 transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center space-x-1.5 min-w-0">
                        <span className="text-[8px] bg-violet-500/10 text-violet-300 font-semibold px-1.5 py-0.5 rounded border border-violet-500/20">
                          {prompt.category || 'General'}
                        </span>
                        <h4 className="text-xs font-bold text-slate-200 truncate" title={prompt.title}>
                          {prompt.title}
                        </h4>
                      </div>

                      <div className="flex items-center space-x-0.5">
                        <button
                          onClick={() => handleEdit(prompt)}
                          className="p-1 hover:bg-slate-850 text-slate-400 hover:text-slate-200 rounded transition-colors"
                          title="Edit Template"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(prompt.id)}
                          className="p-1 hover:bg-slate-850 text-slate-400 hover:text-red-400 rounded transition-colors"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Content Preview */}
                    <p className="text-xs text-slate-350 line-clamp-2 leading-relaxed mb-2.5 break-words">
                      {prompt.content}
                    </p>
                  </div>

                  {/* Tags & Action */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-850/80">
                    <div className="flex flex-wrap gap-1 max-w-[170px] overflow-hidden max-h-5">
                      {prompt.tags && prompt.tags.map((tag, i) => (
                        <span 
                          key={i} 
                          className="flex items-center space-x-0.5 text-[8px] bg-slate-950 text-slate-400 px-1 py-0.2 rounded border border-slate-850"
                        >
                          <Tag className="w-1.5 h-1.5 text-slate-500" />
                          <span>{tag}</span>
                        </span>
                      ))}
                    </div>

                    <button
                      onClick={() => handleCopy(prompt)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all flex items-center space-x-1 ${
                        copiedId === prompt.id
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.1)]'
                          : 'bg-violet-600/10 hover:bg-violet-600/20 border-violet-500/20 text-violet-300'
                      }`}
                    >
                      {copiedId === prompt.id ? (
                        <>
                          <Check className="w-2.5 h-2.5" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-2.5 h-2.5" />
                          <span>{hasVars ? 'Fill & Copy' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* NEW/EDIT PROMPT MODAL */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-[280px] p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <h3 className="text-xs font-bold text-slate-200">
                {editingPrompt ? 'Edit Template' : 'New Template'}
              </h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-slate-500 hover:text-slate-300 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">Template Title</label>
                <input
                  type="text"
                  placeholder="e.g. Code Reviewer"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">Category</label>
                <input
                  type="text"
                  placeholder="e.g. Coding, Writing"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">Prompt Content</label>
                  <span className="text-[8px] text-violet-400 font-bold">Use {"{{variable}}"}</span>
                </div>
                <textarea
                  placeholder="e.g. Review the following code for {{language}}:\n\n{{code}}"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50 resize-none font-sans"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">Tags (comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. swift, debug, reviewer"
                  value={tagsString}
                  onChange={(e) => setTagsString(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-lg transition-colors border border-violet-500"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 py-1.5 bg-slate-850 hover:bg-slate-800 text-slate-350 text-xs font-bold rounded-lg transition-colors border border-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DYNAMIC VARIABLE FILLER MODAL */}
      {fillingPrompt && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-[280px] p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <div>
                <h3 className="text-xs font-bold text-slate-200">Compile Template</h3>
                <p className="text-[8.5px] text-slate-500 leading-none mt-0.5">{fillingPrompt.title}</p>
              </div>
              <button 
                onClick={() => setFillingPrompt(null)}
                className="text-slate-500 hover:text-slate-350 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {getVariables(fillingPrompt.content).map(v => (
                <div key={v} className="space-y-1">
                  <label className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">{v}</label>
                  <input
                    type="text"
                    placeholder={`Enter value for ${v}`}
                    value={variables[v] || ''}
                    onChange={(e) => setVariables({
                      ...variables,
                      [v]: e.target.value
                    })}
                    className="w-full bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-violet-500/50"
                  />
                </div>
              ))}

              <div className="flex items-center space-x-2 pt-1">
                <button
                  onClick={handleCopyCompiled}
                  className="flex-1 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-lg transition-colors border border-violet-500 shadow-sm flex items-center justify-center space-x-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Compiled</span>
                </button>
                <button
                  onClick={() => setFillingPrompt(null)}
                  className="flex-1 py-1.5 bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-lg transition-colors border border-slate-800"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
