/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { WelcomeCard } from './components/Home/WelcomeCard';
import { CategoryCard } from './components/Home/CategoryCard';
import { StatisticsSection } from './components/Home/StatisticsSection';
import { QuizSetup } from './components/QuizSetup';
import { QuizScreen } from './components/Quiz/QuizScreen';
import { ResultScreen } from './components/Result/ResultScreen';
import { ReviewScreen } from './components/Review/ReviewScreen';
import { QuestionBankModal } from './components/QuestionBankModal';
import { CATEGORIES } from './data/questionBank';
import { MASI_PISI_50_QUESTIONS, ATHARO_BOCHOR_50_QUESTIONS } from './data/bangla100Questions';
import { StorageService } from './services/storage';
import { Question, QuizConfig, QuizResult, UserStats } from './types/quiz';
import { Award, BookOpen, Layers } from 'lucide-react';

type Screen = 'home' | 'setup' | 'quiz' | 'result' | 'review';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [navTab, setNavTab] = useState<'home' | 'categories' | 'stats' | 'bank'>('home');
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [stats, setStats] = useState<UserStats>(StorageService.getUserStats());
  const [isBankOpen, setIsBankOpen] = useState(false);

  // Active Quiz State
  const [quizConfig, setQuizConfig] = useState<QuizConfig>({
    category: 'All Categories',
    questionCount: 10,
    difficulty: 'Mixed',
    timerMinutes: 40,
    instantFeedback: false,
  });
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<Question[]>([]);
  const [latestResult, setLatestResult] = useState<QuizResult | null>(null);

  // Initialize questions and user statistics
  useEffect(() => {
    // Clear any previous custom questions that belonged to preloaded categories
    try {
      const custom = StorageService.getCustomQuestions().filter(
        (q) =>
          q.category !== 'Biology' &&
          q.category !== 'ICT MCQ' &&
          q.category !== 'ICT' &&
          q.category !== 'ICT DBMS MCQ' &&
          q.category !== 'HSC ICT 200 MCQ' &&
          q.category !== 'Bangla 1st Paper'
      );
      localStorage.setItem('mcq_master_custom_questions_v1', JSON.stringify(custom));
    } catch {}

    const loadedQuestions = StorageService.getAllQuestions();
    setAllQuestions(loadedQuestions);
    setStats(StorageService.getUserStats());

    // Check if an uncompleted session was saved
    const savedSession = StorageService.getActiveSession();
    if (savedSession && savedSession.questions && savedSession.questions.length > 0) {
      // In case user refreshed during a quiz
      setActiveQuizQuestions(savedSession.questions);
      setQuizConfig(savedSession.config);
    }
  }, []);

  // Filter available count in a given category
  const totalAvailableInCategory = (catName: string) => {
    if (catName === 'All Categories' || catName === 'Custom Quiz') {
      return allQuestions.length;
    }
    return allQuestions.filter((q) => q.category === catName).length;
  };

  // Start Setup flow with specific category
  const handleSelectCategory = (categoryName: string) => {
    const count = totalAvailableInCategory(categoryName);
    const isSpecial200 = categoryName === 'HSC ICT 200 MCQ';
    const isSpecial100 = categoryName === 'Bangla 1st Paper';
    const isSpecial50 = categoryName === 'Biology' || categoryName === 'ICT MCQ';
    const isSpecial25 = categoryName === 'ICT DBMS MCQ';
    const qCount = isSpecial200 ? 200 : isSpecial100 ? 100 : isSpecial50 ? 50 : isSpecial25 ? 25 : Math.min(20, count);
    const tMinutes = isSpecial200 || isSpecial100 ? 100 : isSpecial50 ? 50 : isSpecial25 ? 25 : 30;

    setQuizConfig((prev) => ({
      ...prev,
      category: categoryName,
      questionCount: qCount,
      difficulty: 'Mixed',
      timerMinutes: tMinutes,
      shuffle: false,
    }));
    setCurrentScreen('setup');
  };

  // Start a specific preloaded subset of questions (e.g., Masi-Pisi 50 or Atharo Bochor 50)
  const handleStartDirectSet = (label: string, subset: Question[], timerMinutes: number) => {
    const config: QuizConfig = {
      category: label,
      questionCount: subset.length,
      difficulty: 'Mixed',
      timerMinutes,
      instantFeedback: false,
      shuffle: false,
    };
    setQuizConfig(config);
    setActiveQuizQuestions(subset);
    StorageService.saveActiveSession({
      questions: subset,
      config,
    });
    setCurrentScreen('quiz');
  };

  // Quick start all 100 Bangla 1st Paper questions (Masi-Pisi + Atharo Bochor Boyosh)
  const handleStartAllBangla100 = () => {
    const list = allQuestions.filter((q) => q.category === 'Bangla 1st Paper');
    const config: QuizConfig = {
      category: 'Bangla 1st Paper',
      questionCount: list.length > 0 ? list.length : 100,
      difficulty: 'Mixed',
      timerMinutes: 100,
      instantFeedback: false,
      shuffle: false,
    };
    handleStartQuiz(config);
  };

  // Quick start all 200 HSC ICT questions with 100 minutes timer
  const handleStartAllICT200 = () => {
    const list = allQuestions.filter((q) => q.category === 'HSC ICT 200 MCQ');
    const config: QuizConfig = {
      category: 'HSC ICT 200 MCQ',
      questionCount: list.length > 0 ? list.length : 200,
      difficulty: 'Mixed',
      timerMinutes: 100, // 100 minutes timed exam session (1h 40m)
      instantFeedback: false,
      shuffle: false,
    };
    handleStartQuiz(config);
  };

  // Quick start all 25 ICT DBMS MCQ questions with 25 minutes timer
  const handleStartAllICTDBMS = () => {
    const dbmsList = allQuestions.filter((q) => q.category === 'ICT DBMS MCQ');
    const config: QuizConfig = {
      category: 'ICT DBMS MCQ',
      questionCount: dbmsList.length > 0 ? dbmsList.length : 25,
      difficulty: 'Mixed',
      timerMinutes: 25, // 25 minutes timed exam session (1 min per question)
      instantFeedback: false, // Strict Exam Mode: Complete all 25 answers, reveal results at the end
      shuffle: false,
    };
    handleStartQuiz(config);
  };

  // Quick start all 50 ICT MCQ questions with 50 minutes timer
  const handleStartAllICT = () => {
    const ictList = allQuestions.filter((q) => q.category === 'ICT MCQ');
    const config: QuizConfig = {
      category: 'ICT MCQ',
      questionCount: ictList.length > 0 ? ictList.length : 50,
      difficulty: 'Mixed',
      timerMinutes: 50, // 50 minutes timed exam session (1 min per question)
      instantFeedback: false, // Strict Exam Mode: Complete all 50 answers, reveal results at the end
      shuffle: false,
    };
    handleStartQuiz(config);
  };

  // Quick start all 50 Biology questions with 50 minutes timer
  const handleStartAllBiology = () => {
    const bioList = allQuestions.filter((q) => q.category === 'Biology');
    const config: QuizConfig = {
      category: 'Biology',
      questionCount: bioList.length > 0 ? bioList.length : 50,
      difficulty: 'Mixed',
      timerMinutes: 50, // 50 minutes timed exam session (1 min per question)
      instantFeedback: false, // Strict Exam Mode: Take all 50 answers, reveal results at the end
      shuffle: false,
    };
    handleStartQuiz(config);
  };

  // Quick Start from Navbar
  const handleQuickStart = () => {
    setQuizConfig((prev) => ({
      ...prev,
      category: 'All Categories',
      questionCount: 10,
    }));
    setCurrentScreen('setup');
  };

  // Start the actual Quiz
  const handleStartQuiz = (config: QuizConfig) => {
    setQuizConfig(config);

    let eligible = [...allQuestions];
    if (config.category === 'মাসি-পিসি (বাংলা ১ম পত্র)') {
      eligible = [...MASI_PISI_50_QUESTIONS];
    } else if (config.category === 'আঠারো বছর বয়স (বাংলা ১ম পত্র)') {
      eligible = [...ATHARO_BOCHOR_50_QUESTIONS];
    } else if (config.category !== 'All Categories' && config.category !== 'Custom Quiz') {
      eligible = eligible.filter((q) => q.category === config.category);
    }

    // Only filter by difficulty if user requested fewer questions than the pool
    if (config.difficulty !== 'Mixed' && config.questionCount < eligible.length) {
      const diffEligible = eligible.filter((q) => q.difficulty === config.difficulty);
      if (diffEligible.length >= config.questionCount) {
        eligible = diffEligible;
      }
    }

    // Preserve sequential order 1 to 40 unless shuffle was specifically chosen
    const finalOrdered = config.shuffle
      ? [...eligible].sort(() => 0.5 - Math.random())
      : [...eligible];

    const selected = finalOrdered.slice(0, Math.min(config.questionCount, finalOrdered.length));

    setActiveQuizQuestions(selected);
    StorageService.saveActiveSession({
      questions: selected,
      config,
    });

    setCurrentScreen('quiz');
  };

  // Finish Quiz and save result
  const handleFinishQuiz = (result: QuizResult) => {
    setLatestResult(result);
    const updatedStats = StorageService.recordQuizResult(result);
    setStats(updatedStats);
    setCurrentScreen('result');
  };

  // Reset user stats
  const handleResetStats = () => {
    const fresh = StorageService.resetStats();
    setStats(fresh);
  };

  // Review a past quiz from history
  const handleReviewPastQuiz = (quizId: string) => {
    const found = stats.history.find((h) => h.id === quizId);
    if (found && found.questions && found.questions.length > 0) {
      setLatestResult(found);
      setCurrentScreen('review');
    }
  };

  // Add custom question
  const handleAddCustomQuestion = (newQ: Omit<Question, 'id'>) => {
    StorageService.addCustomQuestion(newQ);
    setAllQuestions(StorageService.getAllQuestions());
  };

  // Add multiple custom questions
  const handleAddMultipleQuestions = (newQs: Omit<Question, 'id'>[]) => {
    StorageService.addMultipleCustomQuestions(newQs);
    setAllQuestions(StorageService.getAllQuestions());
  };

  // Delete custom question
  const handleDeleteCustomQuestion = (id: string | number) => {
    StorageService.deleteCustomQuestion(id);
    setAllQuestions(StorageService.getAllQuestions());
  };

  // Navbar tab selector
  const handleNavSelect = (tab: 'home' | 'categories' | 'stats' | 'bank') => {
    setNavTab(tab);
    if (tab === 'bank') {
      setIsBankOpen(true);
      return;
    }

    if (currentScreen === 'quiz') {
      if (!window.confirm('Leave active quiz? Your current progress will be lost.')) {
        return;
      }
      StorageService.clearActiveSession();
    }

    setCurrentScreen('home');

    // Smooth scroll to sections if on home
    setTimeout(() => {
      if (tab === 'categories') {
        const el = document.getElementById('categories-section');
        el?.scrollIntoView({ behavior: 'smooth' });
      } else if (tab === 'stats') {
        const el = document.getElementById('stats-section');
        el?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 50);
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#2D2640] flex flex-col font-sans">
      {/* Navbar with 3-Zone Contract (hidden during active quiz for distraction-free focus mode) */}
      {currentScreen !== 'quiz' && (
        <Navbar
          currentTab={navTab}
          onSelectTab={handleNavSelect}
          onQuickStart={handleQuickStart}
          onOpenQuestionBank={() => setIsBankOpen(true)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1">
        {/* SCREEN 1: HOME */}
        {currentScreen === 'home' && (
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-10 space-y-7 sm:space-y-10 pb-24 md:pb-10">
            {/* Top Brand Subtitle & Welcome Card */}
            <div>
              <div className="text-center mb-6 sm:mb-8">
                <span className="text-[11px] sm:text-xs font-bold text-[#7C5CFC] uppercase tracking-widest block mb-1">
                  Interactive Knowledge Hub
                </span>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-[#34245C] tracking-tight">
                  MCQ MASTER
                </h1>
                <p className="text-xs sm:text-base font-medium text-[#817A91] mt-0.5 sm:mt-1">
                  Test your knowledge. Learn something new.
                </p>
              </div>

              <WelcomeCard
                onStartQuiz={handleQuickStart}
                onExploreCategories={() => {
                  const el = document.getElementById('categories-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                totalAvailableQuestions={allQuestions.length}
              />
            </div>

            {/* Featured Exams Section */}
            <div className="space-y-4">
              {/* Featured: Bangla 1st Paper 100 MCQ (Masi-Pisi & Atharo Bochor Boyosh) */}
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#FDF1F1] via-[#FFFDF7] to-[#F0EBFF] border-2 border-[#E87575]/35 shadow-md flex flex-col gap-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-36 h-36 bg-[#FFF4C2]/40 rounded-full blur-2xl pointer-events-none" />
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
                  <div className="flex items-start sm:items-center gap-3 sm:gap-3.5">
                    <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#7C5CFC] to-[#E87575] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#7C5CFC]/25">
                      <span className="text-2xl sm:text-3xl">📖</span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 sm:mb-0.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EBF8F2] text-[#1E4D38] border border-[#55B88A]/35 text-[10px] sm:text-[11px] font-bold">
                          নতুন পরীক্ষা (New Exam) · ১০০টি প্রশ্ন
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4C2] text-[#34245C] border border-[#FFD84D]/40 text-[10px] sm:text-[11px] font-bold font-mono-numbers flex items-center gap-1">
                          ⏱ ১০০ মিনিট (100 Mins)
                        </span>
                        <span className="text-[11px] sm:text-xs font-bold text-[#7C5CFC]">
                          বাংলা ১ম পত্র · HSC বোর্ড প্রস্তুতি
                        </span>
                      </div>
                      <h3 className="text-base sm:text-xl font-extrabold text-[#34245C] leading-snug">
                        বাংলা ১ম পত্র: মাসি-পিসি ও আঠারো বছর বয়স (১০০টি MCQ)
                      </h3>
                      <p className="text-xs text-[#5B5569] mt-0.5 line-clamp-2 sm:line-clamp-none">
                        মাসি-পিসি — মানিক বন্দ্যোপাধ্যায় (৫০টি MCQ) এবং আঠারো বছর বয়স — সুকান্ত ভট্টাচার্য (৫০টি MCQ)। জ্ঞানমূলক, অনুধাবনমূলক ও বিশ্লেষণধর্মী প্রশ্নসহ উত্তর ও ব্যাখ্যা।
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
                    <button
                      onClick={handleStartAllBangla100}
                      className="px-5 py-3 rounded-xl bg-[#7C5CFC] hover:bg-[#6949EB] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#7C5CFC]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                    >
                      <span>Start 100 Qs Exam</span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button
                      onClick={() => handleSelectCategory('Bangla 1st Paper')}
                      className="px-4 py-3 rounded-xl bg-white hover:bg-[#F0EBFF] text-[#34245C] border border-[#7C5CFC]/20 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                    >
                      <span>Customize</span>
                    </button>
                  </div>
                </div>

                {/* Quick single-chapter practice buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#7C5CFC]/10 relative z-10">
                  <span className="text-[11px] font-bold text-[#817A91] mr-1">আলাদা অনুশীলন:</span>
                  <button
                    onClick={() =>
                      handleStartDirectSet('মাসি-পিসি (বাংলা ১ম পত্র)', MASI_PISI_50_QUESTIONS, 50)
                    }
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#FFF4C2] text-[#34245C] border border-[#7C5CFC]/20 text-xs font-bold transition-all cursor-pointer active:scale-95"
                  >
                    মাসি-পিসি (৫০টি MCQ · ৫০ মি.) →
                  </button>
                  <button
                    onClick={() =>
                      handleStartDirectSet('আঠারো বছর বয়স (বাংলা ১ম পত্র)', ATHARO_BOCHOR_50_QUESTIONS, 50)
                    }
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#FFF4C2] text-[#34245C] border border-[#7C5CFC]/20 text-xs font-bold transition-all cursor-pointer active:scale-95"
                  >
                    আঠারো বছর বয়স (৫০টি MCQ · ৫০ মি.) →
                  </button>
                </div>
              </div>

              {/* Featured: HSC ICT 200 MCQ Mega Board Exam */}
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#FFF4C2]/60 via-[#FDF8EA] to-[#F0EBFF] border-2 border-[#7C5CFC]/40 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#FFD84D]/20 rounded-full blur-2xl pointer-events-none" />
                <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 relative z-10">
                  <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#7C5CFC] to-[#4F2FD4] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#7C5CFC]/30">
                    <span className="text-2xl sm:text-3xl">🏆</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 sm:mb-0.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EBF8F2] text-[#1E4D38] border border-[#55B88A]/35 text-[10px] sm:text-[11px] font-bold">
                        বোর্ড পরীক্ষার সম্পূর্ণ সেট (200 MCQs)
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4C2] text-[#34245C] border border-[#FFD84D]/40 text-[10px] sm:text-[11px] font-bold font-mono-numbers flex items-center gap-1">
                        ⏱ ১ ঘণ্টা ৪০ মিনিট (1h 40m / 100 Mins)
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-[#7C5CFC]">
                        অধ্যায় ২, ৪, ৫ ও ৬
                      </span>
                    </div>
                    <h3 className="text-base sm:text-xl font-extrabold text-[#34245C] leading-snug">
                      এইচএসসি আইসিটি: ২০০ গুরুত্বপূর্ণ বহুনির্বাচনি প্রশ্ন (বোর্ড স্পেশাল টেস্ট)
                    </h3>
                    <p className="text-xs text-[#5B5569] mt-0.5 line-clamp-2 sm:line-clamp-none">
                      কমিউনিকেশন সিস্টেম ও নেটওয়ার্কিং (৫০টি), ওয়েব ডিজাইন ও HTML (৫০টি), C প্রোগ্রামিং ভাষা (৫০টি), এবং ডেটাবেজ ম্যানেজমেন্ট সিস্টেম - DBMS (৫০টি)।
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0 relative z-10">
                  <button
                    onClick={handleStartAllICT200}
                    className="px-5 py-3 rounded-xl bg-[#7C5CFC] hover:bg-[#6949EB] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#7C5CFC]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Start 200 Questions Exam (1h 40m)</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    onClick={() => handleSelectCategory('HSC ICT 200 MCQ')}
                    className="px-4 py-3 rounded-xl bg-white hover:bg-[#F0EBFF] text-[#34245C] border border-[#7C5CFC]/20 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Customize</span>
                  </button>
                </div>
              </div>

              {/* Featured 0: ICT DBMS MCQ Exam (25 Questions) */}
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#E6F9F0] via-white to-[#F0EBFF] border-2 border-[#55B88A]/35 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3 sm:gap-3.5">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#1E4D38] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#1E4D38]/20">
                    <span className="text-xl sm:text-2xl">🗄️</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 sm:mb-0.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EBF8F2] text-[#1E4D38] border border-[#55B88A]/30 text-[10px] sm:text-[11px] font-bold">
                        নতুন পরীক্ষা (New Exam) · ২৫টি প্রশ্ন
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4C2] text-[#34245C] border border-[#FFD84D]/40 text-[10px] sm:text-[11px] font-bold font-mono-numbers flex items-center gap-1">
                        ⏱ ২৫ মিনিট (25 Mins)
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold text-[#55B88A]">
                        এইচএসসি আইসিটি · অধ্যায় ৬: ডেটাবেজ (DBMS)
                      </span>
                    </div>
                    <h3 className="text-base sm:text-xl font-extrabold text-[#34245C] leading-snug">
                      ICT DBMS MCQ: ডেটাবেজ ম্যানেজমেন্ট সিস্টেম (২৫টি গুরুত্বপূর্ণ প্রশ্ন)
                    </h3>
                    <p className="text-xs text-[#817A91] mt-0.5 line-clamp-2 sm:line-clamp-none">
                      ডেটা ও ইনফরমেশন, প্রাইমারি কি, ফরেন কি ও কম্পোজিট কি, রিলেশনশিপ (1:1, M:M), হায়ারার্কিক্যাল ও নেটওয়ার্ক মডেল, SQL DDL ও DML (CREATE, SELECT, DROP, INSERT), ফিল্ড ও ডেটা টাইপ।
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
                  <button
                    onClick={handleStartAllICTDBMS}
                    className="px-5 py-3 rounded-xl bg-[#55B88A] hover:bg-[#469e76] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#55B88A]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Start DBMS Exam (25m)</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    onClick={() => handleSelectCategory('ICT DBMS MCQ')}
                    className="px-4 py-3 rounded-xl bg-white hover:bg-[#F0EBFF] text-[#34245C] border border-[#55B88A]/25 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Customize</span>
                  </button>
                </div>
              </div>

              {/* Featured 1: ICT MCQ Exam */}
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#E8F1FF] via-white to-[#F0EBFF] border-2 border-[#7C5CFC]/30 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3 sm:gap-3.5">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#7C5CFC] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#7C5CFC]/25">
                    <span className="text-xl sm:text-2xl">💻</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 sm:mb-0.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EBF8F2] text-[#1E4D38] border border-[#55B88A]/30 text-[10px] sm:text-[11px] font-bold">
                        নতুন পরীক্ষা (New Exam) · ৫০টি প্রশ্ন
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4C2] text-[#34245C] border border-[#FFD84D]/40 text-[10px] sm:text-[11px] font-bold font-mono-numbers flex items-center gap-1">
                        ⏱ ৫০ মিনিট (50 Mins)
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold text-[#7C5CFC]">
                        এইচএসসি আইসিটি · অধ্যায় ৫
                      </span>
                    </div>
                    <h3 className="text-base sm:text-xl font-extrabold text-[#34245C] leading-snug">
                      ICT MCQ: প্রোগ্রামিং ভাষা ও সি প্রোগ্রামিং (৫০টি গুরুত্বপূর্ণ বহুনির্বাচনী প্রশ্ন)
                    </h3>
                    <p className="text-xs text-[#817A91] mt-0.5 line-clamp-2 sm:line-clamp-none">
                      মেশিন ভাষা, অনুবাদক প্রোগ্রাম (কম্পাইলার, ইন্টারপ্রেটার, অ্যাসেম্বলার), ফ্লোচার্ট প্রতীক, C ভাষার বৈশিষ্ট্য, চলক ও ডেটা টাইপ, অপারেটর, লুপ, অ্যারে, এবং ফাংশন।
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
                  <button
                    onClick={handleStartAllICT}
                    className="px-5 py-3 rounded-xl bg-[#7C5CFC] hover:bg-[#6949EB] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#7C5CFC]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Start ICT MCQ Exam (50m)</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    onClick={() => handleSelectCategory('ICT MCQ')}
                    className="px-4 py-3 rounded-xl bg-white hover:bg-[#F0EBFF] text-[#34245C] border border-[#7C5CFC]/20 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Customize</span>
                  </button>
                </div>
              </div>

              {/* Featured 2: Biology 50-Question Set Card */}
              <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#FFF4C2]/50 via-white to-[#F0EBFF]/60 border-2 border-[#7C5CFC]/20 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3 sm:gap-3.5">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-[#7C5CFC] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#7C5CFC]/20">
                    <span className="text-xl sm:text-2xl">🧬</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1 sm:mb-0.5">
                      <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-[#EBF8F2] text-[#1E4D38] border border-[#55B88A]/30 text-[10px] sm:text-[11px] font-bold">
                        সেরা ৫০টি প্রশ্ন (50 MCQs)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF4C2] text-[#34245C] border border-[#FFD84D]/40 text-[10px] sm:text-[11px] font-bold font-mono-numbers flex items-center gap-1">
                        ⏱ ৫০ মিনিট (50 Mins)
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#817A91] hidden sm:inline">আবুল হাসান স্যার · অধ্যায় ১</span>
                    </div>
                    <h3 className="text-base sm:text-xl font-bold text-[#34245C] leading-snug">
                      জীববিজ্ঞান ১ম পত্র: কোষ ও এর গঠন (সাইটোপ্লাজম ও অঙ্গাণু - ৫০টি MCQ)
                    </h3>
                    <p className="text-xs text-[#817A91] mt-0.5 line-clamp-2 sm:line-clamp-none">
                      সাইটোপ্লাজম ও সাইটসল, রাইবোজোম, গলগি বডি, লাইসোজোম, এন্ডোপ্লাজমীয় রেটিকুলাম, মাইটোকন্ড্রিয়া, ক্লোরোপ্লাস্ট ও প্লাষ্টিড, সেন্ট্রিওল ও সাইটোস্কেলেটন, পারঅক্সিজোম ও নিউক্লিয়াস।
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
                  <button
                    onClick={handleStartAllBiology}
                    className="px-5 py-3 rounded-xl bg-[#7C5CFC] hover:bg-[#6949EB] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#7C5CFC]/25 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Start Biology Exam (50m)</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    onClick={() => handleSelectCategory('Biology')}
                    className="px-4 py-3 rounded-xl bg-white hover:bg-[#F0EBFF] text-[#34245C] border border-[#7C5CFC]/20 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap touch-manipulation min-h-[44px]"
                  >
                    <span>Customize</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Category Cards Section */}
            <section id="categories-section" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#7C5CFC] tracking-wider uppercase mb-1">
                    <Layers className="w-4 h-4 text-[#FFD84D]" />
                    <span>Choose a Topic</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#34245C]">
                    Quiz Categories
                  </h2>
                </div>
                <span className="text-xs text-[#817A91]">
                  Click any card to customize questions & timer
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CATEGORIES.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    questionCount={totalAvailableInCategory(category.name)}
                    onSelect={handleSelectCategory}
                  />
                ))}
              </div>
            </section>

            {/* Statistics Section */}
            <div id="stats-section">
              <StatisticsSection
                stats={stats}
                onResetStats={handleResetStats}
                onReviewPastQuiz={handleReviewPastQuiz}
              />
            </div>
          </div>
        )}

        {/* SCREEN 2: QUIZ SETUP */}
        {currentScreen === 'setup' && (
          <QuizSetup
            initialCategory={quizConfig.category}
            totalAvailableInCategory={totalAvailableInCategory}
            onStartQuiz={handleStartQuiz}
            onBack={() => setCurrentScreen('home')}
          />
        )}

        {/* SCREEN 3: ACTIVE QUIZ */}
        {currentScreen === 'quiz' && (
          <QuizScreen
            questions={activeQuizQuestions}
            config={quizConfig}
            onFinishQuiz={handleFinishQuiz}
            onQuitQuiz={() => {
              StorageService.clearActiveSession();
              setCurrentScreen('home');
            }}
          />
        )}

        {/* SCREEN 4: RESULT */}
        {currentScreen === 'result' && latestResult && (
          <ResultScreen
            result={latestResult}
            onReviewAnswers={() => setCurrentScreen('review')}
            onTryAgain={() => handleStartQuiz(quizConfig)}
            onBackToHome={() => setCurrentScreen('home')}
          />
        )}

        {/* SCREEN 5: REVIEW */}
        {currentScreen === 'review' && latestResult && (
          <ReviewScreen
            result={latestResult}
            onTryAgain={() => handleStartQuiz(quizConfig)}
            onBackToHome={() => setCurrentScreen('home')}
          />
        )}
      </main>

      {/* Question Bank Modal */}
      <QuestionBankModal
        questions={allQuestions}
        isOpen={isBankOpen}
        onClose={() => setIsBankOpen(false)}
        onAddQuestion={handleAddCustomQuestion}
        onAddMultipleQuestions={handleAddMultipleQuestions}
        onDeleteCustomQuestion={handleDeleteCustomQuestion}
        defaultCategory="Biology"
      />

      {/* Quiet, Clean Footer */}
      <footer className="mt-16 border-t border-[#7C5CFC]/10 py-6 bg-white/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#817A91]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#34245C]">MCQ MASTER</span>
            <span aria-hidden="true">·</span>
            <span>Eye-friendly educational quiz app</span>
          </div>
          <div>
            <span>4 Options · Instant Feedback · Progress Analytics</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
