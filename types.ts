
export interface User {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

export interface VocabWord {
  id: string;
  word: string;
  definition: string;
  example: string;
  isLearned: boolean;
  isBookmarked: boolean;
  synonyms?: string[];
  aiNotes?: string;
  lastReviewed?: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  wordData: Partial<VocabWord>;
}

export interface UserStats {
  totalWords: number;
  learnedCount: number;
  bookmarkedCount: number;
}

export enum AppMode {
  STUDY = 'study',
  QUIZ = 'quiz',
  DASHBOARD = 'dashboard',
  SETTINGS = 'settings',
  SEARCH = 'search'
}

export enum NavigationOrder {
  SEQUENTIAL = 'sequential',
  RANDOM = 'random'
}
