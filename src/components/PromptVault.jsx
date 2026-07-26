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
      <div className="px-4 py-1.5 flex items-center justify-between text-[10px] bg-zinc-950/40 border-b border-neutral-700/80 text-zinc-400">
        <div className="flex items-center space-x-2">
          {isLoggedIn ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 text-emerald-500 animate-indicator-pulse" />
              <span className="font-medium text-zinc-400">Cloud Synced</span>
            </>
          ) : (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 text-amber-500" />
              <span className="font-medium text-zinc-500">Local Mode (Sign in to sync)</span>
            </>
          )}
        </div>
        {!isLoggedIn && (
          <button 
            onClick={onOpenAuth}
            className="text-[9.5px] bg-zinc-900 hover:bg-zinc-850 text-zinc-350 font-medium px-2 py-0.5 rounded border border-neutral-700 transition-colors"
          >
            Sign In
          </button>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-4 py-2.5 flex items-center space-x-2 bg-zinc-950/40 border-b border-neutral-700/60">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" strokeWidth={1.2} />
          <input
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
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
          className="p-1.5 text-zinc-950 rounded-lg flex items-center justify-center transition-all active:scale-[0.98] tactile-button-primary"
          title="New Prompt Template"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      </div>

      {/* Prompts Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {filteredPrompts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center bg-zinc-900/10 border border-dashed border-neutral-700/80 rounded-xl p-6">
            <AlertCircle className="w-5 h-5 text-zinc-500 mb-2" strokeWidth={1.2} />
            <h3 className="text-xs font-medium text-zinc-300">No prompt templates</h3>
            <p className="text-[10px] text-zinc-500 mt-1 max-w-[200px] leading-relaxed">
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
                  className="bg-zinc-900/10 backdrop-blur-sm border border-neutral-700/80 rounded-xl p-3.5 hover:border-neutral-600 hover:bg-zinc-900/20 hover:shadow-[0_4px_16px_rgba(0,0,0,0.2)] hover:-translate-y-[0.5px] transition-all duration-300 flex flex-col justify-between group"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center space-x-1.5 min-w-0">
                        <span className="text-[8px] font-mono bg-zinc-900 text-zinc-500 font-semibold px-1.5 py-0.5 rounded border border-neutral-700/60 tracking-wider uppercase">
                          {prompt.category || 'General'}
                        </span>
                        <h4 className="text-[11.5px] font-medium text-zinc-200 truncate" title={prompt.title}>
                          {prompt.title}
                        </h4>
                      </div>

                      <div className="flex items-center space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEdit(prompt)}
                          className="p-1 hover:bg-zinc-900 text-zinc-500 hover:text-zinc-200 rounded transition-colors"
                          title="Edit Template"
                        >
                          <Edit3 className="w-3 h-3" strokeWidth={1.2} />
                        </button>
                        <button
                          onClick={() => handleDelete(prompt.id)}
                          className="p-1 hover:bg-zinc-900 text-zinc-500 hover:text-red-450 rounded transition-colors"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.2} />
                        </button>
                      </div>
                    </div>

                    {/* Content Preview */}
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed mb-2.5 break-words">
                      {prompt.content}
                    </p>
                  </div>

                  {/* Tags & Action */}
                  <div className="flex items-center justify-between pt-2.5 border-t border-neutral-700">
                    <div className="flex flex-wrap gap-1 max-w-[170px] overflow-hidden max-h-5">
                      {prompt.tags && prompt.tags.map((tag, i) => (
                        <span 
                          key={i} 
                          className="text-[8.5px] font-mono bg-zinc-900/40 text-zinc-500 px-1.5 py-0.2 rounded border border-neutral-700/80"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <button
                      onClick={() => handleCopy(prompt)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-all flex items-center space-x-1 active:scale-[0.98] ${
                        copiedId === prompt.id
                          ? 'bg-zinc-950 border-emerald-850/80 text-emerald-400 shadow-sm'
                          : 'tactile-button-zinc text-zinc-350 hover:text-white'
                      }`}
                    >
                      {copiedId === prompt.id ? (
                        <>
                          <Check className="w-3 h-3" strokeWidth={1.2} />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" strokeWidth={1.2} />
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-neutral-700 rounded-xl w-full max-w-[300px] p-5 shadow-2xl space-y-4 transform transition-all animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-neutral-700 pb-2">
              <h3 className="text-xs font-semibold text-zinc-200">
                {editingPrompt ? 'Edit Template' : 'New Template'}
              </h3>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.2} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Template Title</label>
                <input
                  type="text"
                  placeholder="e.g. Code Reviewer"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Category</label>
                <input
                  type="text"
                  placeholder="e.g. Coding, Writing"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Prompt Content</label>
                  <span className="text-[8px] text-zinc-500 font-medium">Use {"{{variable}}"}</span>
                </div>
                <textarea
                  placeholder="e.g. Review the following code for {{language}}:\n\n{{code}}"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all resize-none font-sans"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Tags (comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. swift, debug, reviewer"
                  value={tagsString}
                  onChange={(e) => setTagsString(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1.5">
                <button
                  type="submit"
                  className="flex-1 py-2 text-zinc-950 text-xs font-bold rounded-lg transition-all active:scale-[0.98] tactile-button-primary"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 py-2 text-zinc-350 text-xs font-bold rounded-lg transition-all active:scale-[0.98] tactile-button-zinc"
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-neutral-700 rounded-xl w-full max-w-[300px] p-5 shadow-2xl space-y-4 transform transition-all animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-neutral-700 pb-2">
              <div>
                <h3 className="text-xs font-semibold text-zinc-200">Compile Template</h3>
                <p className="text-[9px] text-zinc-500 font-medium mt-0.5">{fillingPrompt.title}</p>
              </div>
              <button 
                onClick={() => setFillingPrompt(null)}
                className="text-zinc-500 hover:text-zinc-355 transition-colors"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.2} />
              </button>
            </div>

            <div className="space-y-4">
              {getVariables(fillingPrompt.content).map(v => (
                <div key={v} className="space-y-1">
                  <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">{v}</label>
                  <input
                    type="text"
                    placeholder={`Enter value for ${v}`}
                    value={variables[v] || ''}
                    onChange={(e) => setVariables({
                      ...variables,
                      [v]: e.target.value
                    })}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  />
                </div>
              ))}

              <div className="flex items-center space-x-2 pt-1.5">
                <button
                  onClick={handleCopyCompiled}
                  className="flex-1 py-2 text-zinc-950 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-1 active:scale-[0.98] tactile-button-primary"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.2} />
                  <span>Copy Template</span>
                </button>
                <button
                  onClick={() => setFillingPrompt(null)}
                  className="flex-1 py-2 text-zinc-300 text-xs font-bold rounded-lg transition-all active:scale-[0.98] tactile-button-zinc"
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
