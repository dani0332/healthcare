export type SearchResultType =
  | 'medication'
  | 'appointment'
  | 'document'
  | 'bill'
  | 'preventive_care'
  | 'contact'
  | 'checkin'
  | 'care_feed'
  | 'todo'
  | 'symptom'
  | 'vital';

export type SearchResult = {
  id: string;
  result_type: SearchResultType;
  title: string;
  snippet: string;
  profile_id: string;
  profile_name: string;
  updated_at: string;
  rank: number;
};

export type SearchResponse = {
  results: SearchResult[];
  grouped: Record<string, SearchResult[]>;
  total: number;
  query: string;
};

export const SEARCH_TYPE_ORDER: SearchResultType[] = [
  'medication',
  'appointment',
  'document',
  'bill',
  'preventive_care',
  'contact',
  'checkin',
  'care_feed',
  'todo',
  'symptom',
  'vital',
];
