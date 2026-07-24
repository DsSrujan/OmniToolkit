// src/services/cloudStorage.js
import { auth, db } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  deleteDoc,
  onSnapshot,
  query,
  orderBy
} from "firebase/firestore";

// Helper wrapper to handle both chrome.storage.local and localStorage for fallback development
export const storage = {
  get: (keys, cb) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(keys, cb);
    } else {
      const result = {};
      Object.keys(keys).forEach(k => {
        const val = localStorage.getItem(k);
        result[k] = val ? JSON.parse(val) : keys[k];
      });
      cb(result);
    }
  },
  set: (items, cb) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set(items, cb);
    } else {
      Object.keys(items).forEach(k => {
        localStorage.setItem(k, JSON.stringify(items[k]));
      });
      if (cb) cb();
    }
  },
  remove: (keys, cb) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.remove(keys, cb);
    } else {
      const keysArr = Array.isArray(keys) ? keys : [keys];
      keysArr.forEach(k => localStorage.removeItem(k));
      if (cb) cb();
    }
  }
};

let unsubPrompts = null;
let unsubClips = null;

// Auth Sync Observer
export function initializeAuthSync(onUserChanged) {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      const uid = user.uid;
      
      // 1. Fetch cloud settings and write to local storage
      try {
        const settingsDoc = await getDoc(doc(db, "users", uid, "settings", "preferences"));
        if (settingsDoc.exists()) {
          const s = settingsDoc.data();
          storage.set({
            groq_api_key: s.groqApiKey || "",
            gemini_api_key: s.geminiApiKey || "",
            summaryFormat: s.defaultSummaryFormat || "bullets"
          });
        }
      } catch (err) {
        console.error("Error fetching user settings on login:", err);
      }

      // 2. Merge local guest data into Firestore
      try {
        await mergeGuestData(uid);
      } catch (err) {
        console.error("Error merging guest data into Firestore:", err);
      }

      // 3. Clear guest flags
      storage.set({ guest_mode: false, is_guest: false });

      // 4. Bind real-time onSnapshot Firestore listeners to chrome.storage.local
      setupRealtimeListeners(uid);

      if (onUserChanged) onUserChanged(user);
    } else {
      // Logout clean up:
      // Clear Firestore listeners
      if (unsubPrompts) { unsubPrompts(); unsubPrompts = null; }
      if (unsubClips) { unsubClips(); unsubClips = null; }

      // Clear session references, revert settings to guest mode
      storage.remove(["groq_api_key", "gemini_api_key", "guest_mode", "is_guest"]);
      // Clear clips and prompts from local storage
      storage.set({ clips: [], prompts: [] });

      if (onUserChanged) onUserChanged(null);
    }
  });
}

// Bind Firestore collection changes to local storage
function setupRealtimeListeners(uid) {
  if (unsubPrompts) unsubPrompts();
  if (unsubClips) unsubClips();

  // Subscribe to Prompts
  const promptsQuery = query(collection(db, "users", uid, "prompt_vault"), orderBy("updatedAt", "desc"));
  unsubPrompts = onSnapshot(promptsQuery, (snapshot) => {
    const list = [];
    snapshot.forEach(doc => {
      list.push({ id: doc.id, ...doc.data() });
    });
    storage.set({ prompts: list });
  }, (err) => {
    console.error("Firestore prompts sync error:", err);
  });

  // Subscribe to Clips
  const clipsQuery = query(collection(db, "users", uid, "clipboard_history"), orderBy("timestamp", "desc"));
  unsubClips = onSnapshot(clipsQuery, (snapshot) => {
    const list = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      list.push({
        id: doc.id,
        text: data.text || "",
        url: data.sourceUrl || "",
        title: data.title || "",
        timestamp: data.timestamp || Date.now(),
        isPinned: data.isPinned || false
      });
    });
    // Auto-prune local cache to respect limit of 30
    storage.set({ clips: list.slice(0, 30) });
  }, (err) => {
    console.error("Firestore clips sync error:", err);
  });
}

// Merge guest data logic
async function mergeGuestData(uid) {
  const localData = await new Promise((resolve) => {
    storage.get({ clips: [], prompts: [] }, resolve);
  });

  // --- MERGE CLIPS ---
  const dbClips = [];
  try {
    const clipsColRef = collection(db, "users", uid, "clipboard_history");
    const clipsSnapshot = await getDocs(clipsColRef);
    clipsSnapshot.forEach(doc => {
      dbClips.push({ id: doc.id, ...doc.data() });
    });
  } catch (err) {
    console.error("Error reading db clips during merge:", err);
  }

  // Combine and deduplicate clips using ID
  const allClipsMap = new Map();
  dbClips.forEach(c => allClipsMap.set(c.id, c));
  localData.clips.forEach(c => {
    allClipsMap.set(c.id, {
      id: c.id,
      text: c.text || "",
      sourceUrl: c.url || c.sourceUrl || "",
      timestamp: c.timestamp || Date.now(),
      isPinned: c.isPinned || false,
      title: c.title || ""
    });
  });

  // Sort and slice to 30 items
  const mergedClips = Array.from(allClipsMap.values())
    .sort((a, b) => b.timestamp - a.timestamp);
  
  const keepClips = mergedClips.slice(0, 30);
  const deleteClips = mergedClips.slice(30);

  // Sync to Firestore
  for (const clip of keepClips) {
    const { id, ...data } = clip;
    await setDoc(doc(db, "users", uid, "clipboard_history", id), data);
  }
  for (const clip of deleteClips) {
    await deleteDoc(doc(db, "users", uid, "clipboard_history", clip.id));
  }

  // --- MERGE PROMPTS ---
  const dbPrompts = [];
  try {
    const promptsColRef = collection(db, "users", uid, "prompt_vault");
    const promptsSnapshot = await getDocs(promptsColRef);
    promptsSnapshot.forEach(doc => {
      dbPrompts.push({ id: doc.id, ...doc.data() });
    });
  } catch (err) {
    console.error("Error reading db prompts during merge:", err);
  }

  // Merge prompts. Rule: If duplicate prompt titles exist, keep the newer updated version.
  const titlePromptMap = new Map();
  dbPrompts.forEach(p => {
    titlePromptMap.set(p.title, p);
  });

  localData.prompts.forEach(lp => {
    const existing = titlePromptMap.get(lp.title);
    if (existing) {
      const lpTime = lp.updatedAt || lp.timestamp || 0;
      const existingTime = existing.updatedAt || existing.timestamp || 0;
      if (lpTime > existingTime) {
        titlePromptMap.set(lp.title, {
          ...lp,
          id: existing.id, // reuse firestore document ID
          updatedAt: lpTime
        });
      }
    } else {
      titlePromptMap.set(lp.title, lp);
    }
  });

  // Write final prompts to Firestore
  for (const prompt of titlePromptMap.values()) {
    const promptId = prompt.id || `prompt_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    const promptData = {
      title: prompt.title || "",
      content: prompt.content || "",
      category: prompt.category || "General",
      tags: prompt.tags || [],
      updatedAt: prompt.updatedAt || Date.now()
    };
    await setDoc(doc(db, "users", uid, "prompt_vault", promptId), promptData);
  }
}

// Save Prompt
export async function savePrompt(promptData) {
  const promptId = promptData.id || `prompt_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  const fullPrompt = {
    ...promptData,
    id: promptId,
    updatedAt: promptData.updatedAt || Date.now()
  };

  // Local write
  storage.get({ prompts: [] }, (result) => {
    const list = result.prompts || [];
    const index = list.findIndex(p => p.id === promptId);
    if (index >= 0) {
      list[index] = fullPrompt;
    } else {
      list.unshift(fullPrompt);
    }
    storage.set({ prompts: list });
  });

  // Firestore write if logged in
  const user = auth.currentUser;
  if (user) {
    const { id, ...data } = fullPrompt;
    await setDoc(doc(db, "users", user.uid, "prompt_vault", promptId), data);
  }
}

// Delete Prompt
export async function deletePrompt(promptId) {
  // Local delete
  storage.get({ prompts: [] }, (result) => {
    const updated = (result.prompts || []).filter(p => p.id !== promptId);
    storage.set({ prompts: updated });
  });

  // Firestore delete if logged in
  const user = auth.currentUser;
  if (user) {
    await deleteDoc(doc(db, "users", user.uid, "prompt_vault", promptId));
  }
}

// Subscribe to Prompts
export function subscribeToPrompts(callback) {
  const user = auth.currentUser;
  if (user) {
    // Realtime live syncing from firestore
    const promptsQuery = query(collection(db, "users", user.uid, "prompt_vault"), orderBy("updatedAt", "desc"));
    return onSnapshot(promptsQuery, (snapshot) => {
      const list = [];
      snapshot.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() });
      });
      // also keep local storage updated
      storage.set({ prompts: list });
      callback(list);
    }, (err) => {
      console.error("Firestore subscribeToPrompts error:", err);
    });
  } else {
    // Fall back to local storage
    storage.get({ prompts: [] }, (res) => {
      callback(res.prompts || []);
    });
    const handleStorage = (changes, areaName) => {
      if (areaName === 'local' && changes.prompts) {
        callback(changes.prompts.newValue || []);
      }
    };
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(handleStorage);
      return () => chrome.storage.onChanged.removeListener(handleStorage);
    } else {
      const handleWebStorage = (e) => {
        if (e.key === 'prompts') {
          callback(JSON.parse(e.newValue || '[]'));
        }
      };
      window.addEventListener('storage', handleWebStorage);
      return () => window.removeEventListener('storage', handleWebStorage);
    }
  }
}

// Save Clip
export async function saveClip(clipData) {
  const clipId = clipData.id || `clip_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  const fullClip = {
    ...clipData,
    id: clipId,
    timestamp: clipData.timestamp || Date.now()
  };

  // Local write with auto-pruning to max 30 items
  await new Promise((resolve) => {
    storage.get({ clips: [] }, (result) => {
      let list = result.clips || [];
      const index = list.findIndex(c => c.id === clipId);
      if (index >= 0) {
        list[index] = fullClip;
      } else {
        list.unshift(fullClip);
      }
      list.sort((a, b) => b.timestamp - a.timestamp);
      
      const keptClips = list.slice(0, 30);
      const prunedClips = list.slice(30);

      storage.set({ clips: keptClips }, async () => {
        // Firestore sync if logged in
        const user = auth.currentUser;
        if (user) {
          const firestoreClip = {
            text: fullClip.text || "",
            sourceUrl: fullClip.url || fullClip.sourceUrl || "",
            timestamp: fullClip.timestamp,
            isPinned: fullClip.isPinned || false,
            title: fullClip.title || ""
          };
          await setDoc(doc(db, "users", user.uid, "clipboard_history", clipId), firestoreClip);

          // Prune Firestore collection beyond 30 items
          for (const item of prunedClips) {
            await deleteDoc(doc(db, "users", user.uid, "clipboard_history", item.id));
          }
        }
        resolve();
      });
    });
  });
}

// Delete Clip
export async function deleteClip(clipId) {
  // Local delete
  storage.get({ clips: [] }, (result) => {
    const updated = (result.clips || []).filter(c => c.id !== clipId);
    storage.set({ clips: updated });
  });

  // Firestore delete if logged in
  const user = auth.currentUser;
  if (user) {
    await deleteDoc(doc(db, "users", user.uid, "clipboard_history", clipId));
  }
}

// Settings Sync
export async function saveUserSettings(settingsObj) {
  // Update local storage instantly
  storage.set({
    groq_api_key: settingsObj.groqApiKey || settingsObj.groq_api_key || "",
    groq_model: settingsObj.groqModel || settingsObj.groq_model || "llama-3.3-70b-versatile",
    gemini_api_key: settingsObj.geminiApiKey || settingsObj.gemini_api_key || "",
    summaryFormat: settingsObj.defaultSummaryFormat || settingsObj.summaryFormat || "bullets"
  });

  // Firestore write if logged in
  const user = auth.currentUser;
  if (user) {
    const firestoreSettings = {
      groqApiKey: settingsObj.groqApiKey || settingsObj.groq_api_key || "",
      geminiApiKey: settingsObj.geminiApiKey || settingsObj.gemini_api_key || "",
      defaultSummaryFormat: settingsObj.defaultSummaryFormat || settingsObj.summaryFormat || "bullets"
    };
    await setDoc(doc(db, "users", user.uid, "settings", "preferences"), firestoreSettings, { merge: true });
  }
}
