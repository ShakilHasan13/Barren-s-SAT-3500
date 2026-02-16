
import React, { useState, useEffect, useMemo } from 'react';
import { VocabWord, UserStats, AppMode, NavigationOrder, QuizQuestion, User } from './types';
import VocabCard from './components/VocabCard';
import Dashboard from './components/Dashboard';
import Quiz from './components/Quiz';
import Login from './components/Login';
import { fetchWordsByLetter, generateDailyQuiz } from './services/geminiService';

const SESSION_KEY = 'sat_session_v1';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mode, setMode] = useState<AppMode>(AppMode.DASHBOARD);
  const [navOrder, setNavOrder] = useState<NavigationOrder>(NavigationOrder.SEQUENTIAL);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Quiz specific state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);

  // User Data Key
  const DB_KEY = useMemo(() => user ? `sat_progress_v1_${user.id}` : null, [user]);

  // Initial load
  useEffect(() => {
    // Check for existing session
    const session = localStorage.getItem(SESSION_KEY);
    if (session) {
      setUser(JSON.parse(session));
    }
    
    document.documentElement.classList.add('dark');

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Load user-specific data
  useEffect(() => {
    if (DB_KEY) {
      const saved = localStorage.getItem(DB_KEY);
      if (saved) {
        setWords(JSON.parse(saved));
      } else {
        setWords([]); // Reset for new user
      }
    }
  }, [DB_KEY]);

  // Save progress
  useEffect(() => {
    if (DB_KEY && words.length > 0) {
      localStorage.setItem(DB_KEY, JSON.stringify(words));
    }
  }, [words, DB_KEY]);

  const handleLogin = (newUser: User) => {
    setUser(newUser);
    localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem(SESSION_KEY);
    setWords([]);
    setMode(AppMode.DASHBOARD);
  };

  const handleLetterSelect = async (letter: string) => {
    setActiveLetter(letter);
    const existingForLetter = words.filter(w => w.word.toUpperCase().startsWith(letter));
    
    if (existingForLetter.length === 0) {
      setIsLoading(true);
      const newWords = await fetchWordsByLetter(letter);
      const formatted: VocabWord[] = newWords.map((w, idx) => ({
        ...w,
        id: `${letter}-${Date.now()}-${idx}`,
        isLearned: false,
        isBookmarked: false
      }));
      setWords(prev => [...prev, ...formatted]);
      setIsLoading(false);
    }
    
    setMode(AppMode.STUDY);
    setCurrentIndex(0);
  };

  const startQuiz = async () => {
    setIsLoading(true);
    setMode(AppMode.QUIZ);
    const questions = await generateDailyQuiz();
    if (questions && questions.length > 0) {
      setQuizQuestions(questions);
      setWords(prev => {
        const existingWords = new Set(prev.map(w => w.word.toLowerCase()));
        const newWordsFromQuiz = questions
          .filter(q => !existingWords.has(q.wordData.word.toLowerCase()))
          .map((q, idx) => ({
            ...q.wordData,
            id: `quiz-${Date.now()}-${idx}`,
            isLearned: false,
            isBookmarked: false
          })) as VocabWord[];
        return [...prev, ...newWordsFromQuiz];
      });
    }
    setIsLoading(false);
  };

  const filteredWords = useMemo(() => {
    let list = words;
    if (mode === AppMode.SEARCH && searchTerm) {
      return list.filter(w => w.word.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (activeLetter) {
      list = list.filter(w => w.word.toUpperCase().startsWith(activeLetter));
    }
    return list;
  }, [words, activeLetter, mode, searchTerm]);

  const currentWord = filteredWords[currentIndex] || null;

  const stats: UserStats = useMemo(() => ({
    totalWords: words.length,
    learnedCount: words.filter(w => w.isLearned).length,
    bookmarkedCount: words.filter(w => w.isBookmarked).length
  }), [words]);

  const handleNext = () => {
    if (navOrder === NavigationOrder.RANDOM) {
      setCurrentIndex(Math.floor(Math.random() * (filteredWords.length || 1)));
    } else {
      setCurrentIndex(prev => (prev + 1) % (filteredWords.length || 1));
    }
  };

  const handlePrev = () => {
    setCurrentIndex(prev => (prev - 1 + filteredWords.length) % (filteredWords.length || 1));
  };

  const updateWord = (id: string, updates: Partial<VocabWord>) => {
    setWords(prev => prev.map(w => w.id === id ? { ...w, ...updates } : w));
  };

  const exitToDashboard = () => {
    setMode(AppMode.DASHBOARD);
    setActiveLetter(null);
    setQuizQuestions([]);
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 transition-colors duration-300">
      {/* Offline Popup Overlay */}
      {!isOnline && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-6">
          <div className="bg-slate-900 border-2 border-indigo-500/50 p-10 rounded-[3rem] shadow-[0_0_50px_rgba(79,70,229,0.2)] max-w-md w-full text-center space-y-6 animate-in zoom-in-95 duration-300">
            <div className="relative mx-auto w-24 h-24 bg-slate-800 rounded-full flex items-center justify-center">
              <div className="absolute inset-0 bg-indigo-500/10 rounded-full animate-ping"></div>
              <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-indigo-400">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-white">No Connection</h2>
              <p className="text-slate-400 font-bold leading-relaxed">
                Turn on your Internet or connect your Wifi
              </p>
            </div>
          </div>
        </div>
      )}

      <nav className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div 
              className="flex items-center gap-3 cursor-pointer group" 
              onClick={exitToDashboard}
            >
              <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg transition-transform group-hover:scale-110">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
              </div>
              <span className="font-black text-xl tracking-tight text-white hidden sm:block">SAT 3500</span>
            </div>

            <div className="hidden md:flex items-center gap-2 pl-6 border-l border-slate-800">
              <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full border-2 border-indigo-500" />
              <div className="flex flex-col -space-y-1">
                <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Active User</span>
                <span className="text-sm font-bold text-white">{user.name}</span>
              </div>
              <button onClick={handleLogout} className="ml-2 text-slate-500 hover:text-red-500 transition-colors" title="Logout">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => setMode(AppMode.SEARCH)}
              className={`p-3 rounded-2xl transition-all ${mode === AppMode.SEARCH ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
              title="Search Vocabulary"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </button>
            <button 
              onClick={exitToDashboard}
              className={`px-5 py-2.5 rounded-2xl text-sm font-black transition-all ${mode === AppMode.DASHBOARD ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              Dashboard
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 py-10">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-500 font-bold animate-pulse tracking-widest uppercase text-xs text-center">
              {mode === AppMode.QUIZ ? 'Your Quiz is coming...' : 'Getting ready...'}
            </p>
          </div>
        ) : mode === AppMode.DASHBOARD ? (
          <Dashboard 
            words={words} 
            stats={stats} 
            onNavigateToStudySet={handleLetterSelect}
            onNavigateToRevision={() => { setMode(AppMode.STUDY); setActiveLetter(null); }}
            onStartQuiz={startQuiz}
          />
        ) : mode === AppMode.QUIZ ? (
          <Quiz 
            questions={quizQuestions} 
            onComplete={exitToDashboard} 
            onExit={exitToDashboard}
          />
        ) : mode === AppMode.SEARCH ? (
          <div className="space-y-6 animate-in slide-in-from-top-4 duration-500">
            <input 
              type="text" 
              placeholder="Search words..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full p-6 rounded-[2.5rem] bg-slate-900 border-2 border-slate-800 focus:border-indigo-500 outline-none transition-all shadow-xl text-white"
              autoFocus
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredWords.slice(0, 20).map(w => (
                <div 
                  key={w.id} 
                  onClick={() => { setMode(AppMode.STUDY); setActiveLetter(w.word[0].toUpperCase()); }}
                  className="p-5 bg-slate-900 rounded-3xl border border-slate-800 cursor-pointer hover:border-indigo-500 transition-all"
                >
                  <div className="font-bold text-lg text-white">{w.word}</div>
                  <div className="text-sm text-slate-400 truncate">{w.definition}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-8 animate-in zoom-in-95 duration-500">
            <div className="flex items-center justify-between px-4">
              <div className="flex flex-col">
                <span className="text-xs font-black text-slate-500 uppercase tracking-widest">Progress</span>
                <span className="text-lg font-black text-indigo-500">{currentIndex + 1} / {filteredWords.length}</span>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setNavOrder(NavigationOrder.SEQUENTIAL)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${navOrder === NavigationOrder.SEQUENTIAL ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  Sequential
                </button>
                <button 
                  onClick={() => setNavOrder(NavigationOrder.RANDOM)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${navOrder === NavigationOrder.RANDOM ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  Random
                </button>
              </div>
            </div>

            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
               <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${((currentIndex + 1) / (filteredWords.length || 1)) * 100}%` }} />
            </div>

            {currentWord ? (
              <VocabCard 
                word={currentWord} 
                onToggleLearned={(id) => updateWord(id, { isLearned: !currentWord.isLearned })} 
                onToggleBookmark={(id) => updateWord(id, { isBookmarked: !currentWord.isBookmarked })} 
                onUpdateAIInsights={(id, synonyms, tip) => updateWord(id, { synonyms, aiNotes: tip })} 
              />
            ) : (
              <div className="text-center py-32 bg-slate-900 rounded-[3rem] border-2 border-slate-800 shadow-2xl">
                 <h3 className="text-3xl font-black mb-4 text-white">Empty Set</h3>
                 <p className="text-slate-500 mb-10">No words found in this section.</p>
                 <button onClick={exitToDashboard} className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black text-lg">Back to Library</button>
              </div>
            )}

            <div className="flex justify-center gap-6">
              <button 
                onClick={handlePrev} 
                className="p-6 bg-slate-800 rounded-[2.5rem] shadow-xl text-indigo-400 hover:scale-110 active:scale-90 transition-all border border-slate-700"
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m15 18-6-6 6-6"/></svg>
              </button>
              <button 
                onClick={handleNext} 
                className="p-6 bg-indigo-600 text-white rounded-[2.5rem] shadow-2xl hover:scale-110 active:scale-90 transition-all"
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="py-20 text-center space-y-4">
        <div className="text-slate-600 text-[10px] font-black tracking-[0.5em] uppercase opacity-60">
          Barron's SAT 3500 Words • Powered by Md. Shakil Hasan
        </div>
        <div className="flex flex-col items-center gap-2">
          <a 
            href="https://wa.me/8801755133930" 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-slate-500 hover:text-green-500 transition-colors text-sm font-bold"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            Contact via WhatsApp: +8801755133930
          </a>
        </div>
      </footer>
    </div>
  );
};

export default App;
