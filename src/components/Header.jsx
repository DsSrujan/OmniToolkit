import React, { useState, useRef, useEffect } from 'react';
import { Clipboard, Columns, Settings, LogIn, LogOut } from 'lucide-react';

export default function Header({
  clipsCount,
  currentTab,
  onOpenSettings,
  onOpenAuth,
  user,
  onSignOut
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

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

  return (
    <header className="flex items-center justify-between px-4 py-3 bg-slate-900/60 border-b border-slate-800 backdrop-blur-md sticky top-0 z-10">
      
      {/* Brand Logo & Name */}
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

      {/* Right Controls Panel */}
      <div className="flex items-center space-x-1.5 relative">
        
        {/* Clips Count Badge */}
        {clipsCount > 0 && currentTab === 'clipboard' && (
          <span className="text-[10px] bg-slate-800 text-slate-350 font-bold px-2 py-0.5 rounded-full border border-slate-700 mr-1">
            {clipsCount}
          </span>
        )}

        {/* Side Panel Toggle */}
        {typeof chrome !== 'undefined' && chrome.sidePanel && (
          <button 
            onClick={handleOpenSidePanel}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-violet-400 transition-colors"
            title="Open in Side Panel"
          >
            <Columns className="w-4 h-4" />
          </button>
        )}

        {/* Settings Toggle */}
        <button 
          onClick={onOpenSettings}
          className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-violet-400 transition-colors"
          title="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Vertical Divider */}
        <div className="h-5 w-px bg-slate-800 mx-1"></div>

        {user ? (
          /* Logged In: Avatar / Profile Dropdown */
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center justify-center p-0.5 rounded-full hover:ring-2 hover:ring-violet-500/50 transition-all focus:outline-none"
              title="User Account"
            >
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt="avatar" 
                  className="w-5 h-5 rounded-full object-cover border border-violet-500/40"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-violet-650/30 border border-violet-500/40 flex items-center justify-center text-[10px] font-bold text-violet-300">
                  {user.email ? user.email.substring(0, 2).toUpperCase() : 'US'}
                </div>
              )}
            </button>

            {/* Quick Sign Out Dropdown */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-2 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-2.5 min-w-[140px] z-50 space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-1 py-0.5 border-b border-slate-850 pb-1.5">
                  <p className="text-[8px] text-slate-550 font-bold uppercase tracking-wider">Signed In As</p>
                  <p className="text-[10px] text-slate-350 font-medium truncate max-w-[120px] mt-0.5" title={user.email}>
                    {user.email}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center space-x-1.5 px-2 py-1 hover:bg-red-500/10 hover:text-red-400 text-slate-400 text-[10px] font-bold rounded-lg transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Guest: Sign In Button */
          <button
            onClick={onOpenAuth}
            className="flex items-center space-x-1 px-2.5 py-1 hover:bg-slate-800 text-slate-350 hover:text-violet-400 text-[10px] font-bold rounded-lg border border-slate-800 hover:border-violet-500/30 transition-all"
            title="Sign In"
          >
            <LogIn className="w-3.5 h-3.5 text-violet-400" />
            <span>Sign In</span>
          </button>
        )}

      </div>
    </header>
  );
}
