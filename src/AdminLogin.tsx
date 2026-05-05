import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { auth } from './firebase';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';

export default function AdminLogin() {
  const { user, isAdmin } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (username === 'mrsharma2006' && password !== '9593721745') {
      setError('Invalid credentials');
      return;
    }

    try {
      const email = username === 'mrsharma2006' ? 'mrsharma2006@bengaltracker.app' : username;
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      if ((err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') && username === 'mrsharma2006' && password === '9593721745') {
        try {
          const { createUserWithEmailAndPassword } = await import('firebase/auth');
          await createUserWithEmailAndPassword(auth, 'mrsharma2006@bengaltracker.app', password);
        } catch (createErr: any) {
          if (createErr.code === 'auth/operation-not-allowed') {
            setError('Error: Please enable "Email/Password" auth in Firebase.');
          } else {
            setError(createErr.message || 'Signup failed.');
          }
        }
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('Error: Please enable "Email/Password" auth in Firebase.');
      } else {
        setError(err.message || 'Invalid credentials');
      }
    }
  };

  if (user) {
    return (
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => signOut(auth)} className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white">
          Logout
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleLogin} className="flex flex-col sm:flex-row items-center gap-2 relative">
      <Input
        type="text"
        placeholder="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        className="w-32 bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-500 focus-visible:ring-slate-600"
      />
      <Input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="w-32 bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-500 focus-visible:ring-slate-600"
      />
      <Button type="submit" size="sm" className="w-full sm:w-auto bg-slate-800 text-slate-200 hover:bg-slate-700">Login</Button>
      {error && (
        <span className="absolute top-full mt-1 right-0 sm:left-0 sm:right-auto bg-red-900/90 text-red-100 text-xs py-1.5 px-3 rounded w-64 shadow-lg border border-red-800/50 z-50">
          {error}
        </span>
      )}
    </form>
  );
}
