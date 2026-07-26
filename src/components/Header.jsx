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
    <header className="flex items-center justify-between px-4 py-2.5 bg-zinc-950/60 border-b border-neutral-700/80 backdrop-blur-md sticky top-0 z-10">
      
      {/* Brand Logo & Name */}
      <div className="flex items-center space-x-2">
        <div className="p-1.5 bg-zinc-900 border border-neutral-700 rounded-lg">
          <Clipboard className="w-4 h-4 text-zinc-350" strokeWidth={1.2} />
        </div>
        <div>
          <h1 className="text-[13px] font-bold tracking-tight bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent leading-none">
            OmniToolkit
          </h1>
          <p className="text-[8px] text-zinc-550 font-bold uppercase tracking-widest leading-none mt-1">Multi-Clipboard</p>
        </div>
      </div>

      {/* Right Controls Panel */}
      <div className="flex items-center space-x-1.5 relative">
        
        {/* Clips Count Badge */}
        {clipsCount > 0 && currentTab === 'clipboard' && (
          <span className="text-[9px] font-mono bg-zinc-900 text-zinc-400 font-semibold px-2 py-0.5 rounded-full border border-neutral-700 mr-1">
            {clipsCount}
          </span>
        )}

        {/* Side Panel Toggle */}
        {typeof chrome !== 'undefined' && chrome.sidePanel && (
          <button 
            onClick={handleOpenSidePanel}
            className="p-1.5 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-white transition-colors"
            title="Open in Side Panel"
          >
            <Columns className="w-3.5 h-3.5" strokeWidth={1.2} />
          </button>
        )}

        {/* Settings Toggle */}
        <button 
          onClick={onOpenSettings}
          className="p-1.5 hover:bg-zinc-900 rounded-lg text-zinc-400 hover:text-white transition-colors group/settings"
          title="Settings"
        >
          <Settings className="w-3.5 h-3.5 group-hover/settings:rotate-45 transition-transform duration-300 ease-out" strokeWidth={1.2} />
        </button>

        {/* Vertical Divider */}
        <div className="h-4 w-px bg-neutral-700 mx-1"></div>

        {user ? (
          /* Logged In: Avatar / Profile Dropdown */
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center justify-center p-0.5 rounded-full hover:ring-1 hover:ring-zinc-700 transition-all focus:outline-none"
              title="User Account"
            >
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt="avatar" 
                  className="w-5 h-5 rounded-full object-cover border border-neutral-700"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-zinc-900 border border-neutral-700 flex items-center justify-center text-[9px] font-bold text-zinc-350">
                  {user.email ? user.email.substring(0, 2).toUpperCase() : 'US'}
                </div>
              )}
            </button>

            {/* Quick Sign Out Dropdown */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-2 bg-zinc-950 border border-neutral-700 rounded-lg shadow-2xl p-2 min-w-[130px] z-50 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-1 py-0.5 border-b border-neutral-700 pb-1.5">
                  <p className="text-[7px] text-zinc-500 font-bold uppercase tracking-wider">Signed In As</p>
                  <p className="text-[9.5px] text-zinc-350 font-mono truncate max-w-[110px] mt-0.5" title={user.email}>
                    {user.email}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setDropdownOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center space-x-1.5 px-2 py-1 hover:bg-red-500/10 hover:text-red-400 text-zinc-400 text-[10px] font-medium rounded-md transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.2} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Guest: Sign In Button */
          <button
            onClick={onOpenAuth}
            className="flex items-center space-x-1 px-2.5 py-1 text-zinc-200 hover:text-white text-[10px] font-semibold rounded-md border border-neutral-700 transition-all tactile-button-zinc"
            title="Sign In"
          >
            <LogIn className="w-3 h-3 text-zinc-400" strokeWidth={1.2} />
            <span>Sign In</span>
          </button>
        )}

      </div>
    </header>
  );
}
