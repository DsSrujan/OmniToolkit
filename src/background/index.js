// background.js - OmniToolkit Service Worker

// 1. Register Context Menu on Installation
chrome.runtime.onInstalled.addListener(() => {
  // Clear existing context menus first to avoid duplicate ID errors on reload
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "clip-selection",
      title: "Clip selection to OmniToolkit",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "enhance-selection",
      title: "Enhance selection with AI",
      contexts: ["selection"]
    });
    console.log("OmniToolkit: Context menus registered.");
  });
});

// 2. Centralized Clip Handler with 15-second Auto-Merge Logic
function handleAddClip(text, url, title, tab) {
  chrome.storage.local.get({ clips: [] }, (result) => {
    const clips = result.clips || [];
    const timestamp = Date.now();
    
    // Check if the last clip in the stack is less than 15 seconds old
    const lastClip = clips.length > 0 ? clips[clips.length - 1] : null;
    const isRecent = lastClip && (timestamp - lastClip.timestamp < 15000);

    let isMerged = false;
    let toastMessage = "Clipped to stack!";

    if (isRecent) {
      lastClip.text = lastClip.text + "\n\n" + text;
      lastClip.timestamp = timestamp; // Reset the 15-second window on successful append
      isMerged = true;
      toastMessage = "Appended to last clip!";
    } else {
      const id = `clip_${timestamp}_${Math.random().toString(36).substring(2, 11)}`;
      clips.push({
        id,
        text,
        url,
        title,
        timestamp
      });
    }

    chrome.storage.local.set({ clips }, () => {
      console.log(isMerged ? "OmniToolkit: Clip auto-merged with last item." : "OmniToolkit: New clip added.");
      
      // Notify content script in the current active tab to show the DOM toast
      // Only send if the tab is a standard web page (http/https) to avoid "connection end does not exist" errors on internal chrome:// pages
      const isWebPage = tab?.url && (tab.url.startsWith("http://") || tab.url.startsWith("https://"));
      if (tab?.id && isWebPage) {
        chrome.tabs.sendMessage(tab.id, {
          action: "show-toast",
          count: clips.length,
          message: toastMessage,
          textToCopy: isMerged ? lastClip.text : text
        }).catch((err) => {
          console.log("OmniToolkit: Toast messaging failed:", err);
        });
      }
    });
  });
}

// 3. Listen for Context Menu Clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "clip-selection" && info.selectionText) {
    const text = info.selectionText;
    const url = info.pageUrl || tab?.url || "";
    const title = tab?.title || "Web Selection";
    
    handleAddClip(text, url, title, tab);
  } else if (info.menuItemId === "enhance-selection" && info.selectionText) {
    const text = info.selectionText;
    chrome.storage.local.set({ pendingEnhanceText: text }, () => {
      console.log("OmniToolkit: Selection text set for AI enhancement.");
      // Open the side panel if supported
      if (chrome.sidePanel && chrome.sidePanel.open && tab?.windowId) {
        chrome.sidePanel.open({ windowId: tab.windowId }).catch((err) => {
          console.log("OmniToolkit: Failed to open side panel via context menu:", err);
        });
      }
    });
  }
});

// 4. Listen for Messages from Content Scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "add-clip") {
    handleAddClip(message.clipText, message.url, message.title, sender.tab);
    sendResponse({ success: true });
  } else if (message.action === "enhance-text-request") {
    chrome.storage.local.set({ pendingEnhanceText: message.text }, () => {
      console.log("OmniToolkit: Keyboard request for AI enhancement saved.");
      // Open the side panel if supported
      if (chrome.sidePanel && chrome.sidePanel.open && sender.tab?.windowId) {
        chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch((err) => {
          console.log("OmniToolkit: Failed to open side panel via keyboard shortcut:", err);
        });
      }
      sendResponse({ success: true });
    });
  }
  return true; // Keep message channel open for response
});

// 5. Configure Side Panel Behavior
if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: false })
    .catch((error) => console.error("OmniToolkit: Failed to set side panel behavior:", error));
}
