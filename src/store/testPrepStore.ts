import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  QuestionWithResponse,
  TestPublic,
  TestSessionResponse,
  TestSubmissionResponse,
} from "@/types/test-prep";

interface QuestionsState {
  byId: Record<string, QuestionWithResponse>;
  allIds: string[];
  currentIndex: number;
  answeredIds: Record<string, boolean>;
  flaggedIds: Record<string, boolean>;
}

interface UIState {
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  showReviewPanel: boolean;
  timeRemaining: number | null;
}

interface TestModuleState {
  activeTest: TestPublic | null;
  sessionInfo: TestSessionResponse | null;
  currentQuestion: QuestionWithResponse | null;
  questions: QuestionsState;
  responses: Record<string, number[]>;
  results: TestSubmissionResponse | null;
  ui: UIState;

  setActiveTest: (test: TestPublic | null) => void;
  setSessionInfo: (session: TestSessionResponse | null) => void;
  setCurrentQuestion: (q: QuestionWithResponse | null) => void;
  setQuestionsIndex: (index: number) => void;
  setResponse: (questionId: string, answer: number[]) => void;
  setFlagged: (questionId: string, flagged: boolean) => void;
  setAnswered: (questionId: string, answered: boolean) => void;
  setTimeRemaining: (seconds: number | null) => void;
  setResults: (results: TestSubmissionResponse | null) => void;
  clearResponse: (questionId: string) => void;
  reset: () => void;
}

const initialState: Omit<
  TestModuleState,
  | "setActiveTest"
  | "setSessionInfo"
  | "setCurrentQuestion"
  | "setQuestionsIndex"
  | "setResponse"
  | "setFlagged"
  | "setAnswered"
  | "setTimeRemaining"
  | "setResults"
  | "clearResponse"
  | "reset"
> = {
  activeTest: null,
  sessionInfo: null,
  currentQuestion: null,
  questions: {
    byId: {},
    allIds: [],
    currentIndex: 0,
    answeredIds: {},
    flaggedIds: {},
  },
  responses: {},
  results: null,
  ui: {
    isLoading: false,
    isSaving: false,
    error: null,
    showReviewPanel: false,
    timeRemaining: null,
  },
};

export const useTestPrepStore = create<TestModuleState>()(
  persist(
    (set, get) => ({
      ...initialState,
      setActiveTest: (test) => set({ activeTest: test }),
      setSessionInfo: (session) => set({ sessionInfo: session }),
      setCurrentQuestion: (q) => set({ currentQuestion: q }),
      setQuestionsIndex: (index) =>
        set((state) => ({
          questions: { ...state.questions, currentIndex: index },
        })),
      setResponse: (questionId, answer) =>
        set((state) => {
          const hasAnswer = answer.length > 0;
          return {
            responses: { ...state.responses, [questionId]: answer },
            questions: {
              ...state.questions,
              answeredIds: {
                ...state.questions.answeredIds,
                [questionId]: hasAnswer,
              },
            },
          };
        }),
      setFlagged: (questionId, flagged) =>
        set((state) => ({
          questions: {
            ...state.questions,
            flaggedIds: {
              ...state.questions.flaggedIds,
              [questionId]: flagged,
            },
          },
        })),
      setAnswered: (questionId, answered) =>
        set((state) => ({
          questions: {
            ...state.questions,
            answeredIds: {
              ...state.questions.answeredIds,
              [questionId]: answered,
            },
          },
        })),
      setTimeRemaining: (seconds) =>
        set((state) => ({ ui: { ...state.ui, timeRemaining: seconds } })),
      setResults: (results) => set({ results }),
      clearResponse: (questionId) =>
        set((state) => {
          const newResponses = { ...state.responses };
          delete newResponses[questionId];
          return {
            responses: newResponses,
            questions: {
              ...state.questions,
              answeredIds: {
                ...state.questions.answeredIds,
                [questionId]: false,
              },
            },
          };
        }),
      reset: () => set({ ...initialState }),
    }),
    { name: "test-prep-store" }
  )
);
