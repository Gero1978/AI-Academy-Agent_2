
export type Severity = 'Not classified' | 'Information' | 'Warning' | 'Average' | 'High' | 'Disaster';

export interface TriggerSuggestion {
  name: string;
  expression: string;
  description: string;
  severity: Severity;
  recovery_expression?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestions?: TriggerSuggestion[];
  timestamp: Date;
}

export enum AppStatus {
  IDLE = 'idle',
  LOADING = 'loading',
  ERROR = 'error'
}
