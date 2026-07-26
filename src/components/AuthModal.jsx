import React, { useState } from 'react';
import { X, Mail, Lock, ShieldAlert, Sparkles, Check } from 'lucide-react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword 
} from 'firebase/auth/web-extension';
import { 
  auth, 
  handleGoogleSignIn 
} from '../services/firebase';

export default function AuthModal({ isOpen, onClose }) {
  const [activeTab, setActiveTab] = useState('signin'); // 'signin' or 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Toast notification state
  const [toast, setToast] = useState(null); // { type: 'success'|'error', message: '' }

  if (!isOpen) return null;

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('error', 'Please fill in all fields.');
      return;
    }
    if (activeTab === 'signup' && password !== confirmPassword) {
      showToast('error', 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (activeTab === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('success', 'Logged in successfully!');
        setTimeout(() => onClose(), 1200);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast('success', 'Account created successfully!');
        setTimeout(() => onClose(), 1200);
      }
    } catch (err) {
      console.error(err);
      let errMsg = err.message;
      if (err.code === 'auth/invalid-credential') {
        errMsg = 'Invalid email or password.';
      } else if (err.code === 'auth/email-already-in-use') {
        errMsg = 'Email is already in use.';
      } else if (err.code === 'auth/weak-password') {
        errMsg = 'Password must be at least 6 characters.';
      } else if (err.code === 'auth/invalid-email') {
        errMsg = 'Invalid email address format.';
      }
      showToast('error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    try {
      await handleGoogleSignIn();
      showToast('success', 'Signed in with Google!');
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      console.error("Google sign-in error in modal:", err);
      showToast('error', err.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-neutral-700 rounded-xl w-full max-w-[300px] p-5 shadow-2xl space-y-4 transform transition-all animate-in fade-in zoom-in-95 duration-200 relative overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center space-x-1.5">
            <Lock className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.2} />
            <h2 className="text-[12px] font-semibold text-white">
              {activeTab === 'signin' ? 'Sign In to Cloud Sync' : 'Create Account'}
            </h2>
          </div>
          <button 
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300 p-1 rounded-lg hover:bg-zinc-900 transition-colors"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.2} />
          </button>
        </div>

        {/* Tabs */}
        <div className="bg-zinc-900 border border-neutral-700 p-0.5 rounded-lg flex relative z-10">
          <button
            onClick={() => { setActiveTab('signin'); setToast(null); }}
            className={`flex-1 py-1 text-[10px] font-medium rounded transition-all ${
              activeTab === 'signin'
                ? 'bg-zinc-950 text-white border border-neutral-700 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => { setActiveTab('signup'); setToast(null); }}
            className={`flex-1 py-1 text-[10px] font-medium rounded transition-all ${
              activeTab === 'signup'
                ? 'bg-zinc-950 text-white border border-neutral-700 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleEmailAuth} className="space-y-3 relative z-10">
          <div className="space-y-1">
            <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" strokeWidth={1.2} />
              <input
                type="email"
                placeholder="name@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" strokeWidth={1.2} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                required
              />
            </div>
          </div>

          {activeTab === 'signup' && (
            <div className="space-y-1">
              <label className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" strokeWidth={1.2} />
                 <input
                  type="password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-zinc-100 hover:bg-zinc-200 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-950 text-xs font-semibold rounded-lg transition-all mt-1 active:scale-[0.98]"
          >
            {loading ? 'Processing...' : activeTab === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center my-2 relative z-10">
          <div className="flex-1 border-t border-neutral-700"></div>
          <span className="px-2 text-[8px] text-zinc-600 font-bold uppercase tracking-widest">Or</span>
          <div className="flex-1 border-t border-neutral-700"></div>
        </div>

        {/* Google Authentication */}
        <button
          onClick={handleGoogleAuth}
          disabled={loading}
          className="w-full flex items-center justify-center space-x-2 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-zinc-200 text-xs font-medium rounded-lg transition-all active:scale-[0.98]"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
            <g transform="matrix(1, 0, 0, 1, 0, 0)">
              <path d="M21.35,11.1H12v2.7h5.38C17.15,14.9 16.27,15.77 15.22,16.4l2.42,1.88c2.05,-1.89 3.23,-4.68 3.23,-7.9C20.85,10.6 20.62,10.1 21.35,11.1z" fill="#4285F4" />
              <path d="M12,20.4c2.56,0 4.72,-0.85 6.29,-2.3l-2.42,-1.88c-0.67,0.45 -1.53,0.72 -2.57,0.72 -1.98,0 -3.66,-1.34 -4.26,-3.14l-2.5,1.93c1.24,2.46 3.79,4.17 6.76,4.17z" fill="#34A853" />
              <path d="M7.74,13.8c-0.15,-0.45 -0.24,-0.93 -0.24,-1.43 0,-0.5 0.09,-0.98 0.24,-1.43l-2.5,-1.93c-0.51,1.01 -0.8,2.15 -0.8,3.36 0,1.21 0.29,2.35 0.8,3.36l2.5,-1.93z" fill="#FBBC05" />
              <path d="M12,6.78c1.39,0 2.64,0.48 3.63,1.42l2.72,-2.72C16.71,4.04 14.55,3.2 12,3.2c-2.97,0 -5.52,1.71 -6.76,4.17l2.5,1.93C8.34,8.12 10.02,6.78 12,6.78z" fill="#EA4335" />
            </g>
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Success/Error Toast notification */}
        {toast && (
          <div className={`absolute bottom-2 left-2 right-2 border rounded-lg p-2 flex items-center space-x-1.5 z-20 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            toast.type === 'success' 
              ? 'bg-zinc-950 border-emerald-800/80 text-emerald-400' 
              : 'bg-zinc-950 border-red-900/80 text-red-400'
          }`}>
            {toast.type === 'success' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" strokeWidth={1.2} />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-red-400 flex-shrink-0" strokeWidth={1.2} />
            )}
            <span className="text-[10px] leading-snug">{toast.message}</span>
          </div>
        )}

      </div>
    </div>
  );
}
