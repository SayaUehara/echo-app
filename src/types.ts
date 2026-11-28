import mfaAlignments from '../echo-v2.7-mfa-alignments.json';

export type SentenceCategory =
  | 'Statement'
  | 'Yes–no question'
  | 'Wh-question';

export type WeekId = 1 | 2 | 3 | 4;
export type SessionId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface WordTiming {
  word: string;
  start: number; // in seconds
  end: number;   // in seconds
}

const MFA_ALIGNMENTS: Record<string, WordTiming[]> = mfaAlignments;

export interface WeekInfo {
  id: WeekId;
  title: string;
  sessionIds: [SessionId, SessionId];
}

export const WEEKS: WeekInfo[] = [
  { id: 1, title: 'Week 1', sessionIds: [1, 2] },
  { id: 2, title: 'Week 2', sessionIds: [3, 4] },
  { id: 3, title: 'Week 3', sessionIds: [5, 6] },
  { id: 4, title: 'Week 4', sessionIds: [7, 8] },
];

export interface SessionInfo {
  id: SessionId;
  weekId: WeekId;
  title: string;
  theme: string;
  statementCount: number;
  yesnoCount: number;
  whCount: number;
}

export const SESSIONS: SessionInfo[] = [
  {
    id: 1,
    weekId: 1,
    title: 'Session 1',
    theme: 'People and Actions',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 2,
    weekId: 1,
    title: 'Session 2',
    theme: 'Objects and Locations',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 3,
    weekId: 2,
    title: 'Session 3',
    theme: 'At Home',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 4,
    weekId: 2,
    title: 'Session 4',
    theme: 'Outdoors',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 5,
    weekId: 3,
    title: 'Session 5',
    theme: 'School and Work',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 6,
    weekId: 3,
    title: 'Session 6',
    theme: 'Shopping and Restaurants',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 7,
    weekId: 4,
    title: 'Session 7',
    theme: 'More Detailed Scenes',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
  {
    id: 8,
    weekId: 4,
    title: 'Session 8',
    theme: 'Review and Mixed Scenes',
    statementCount: 9,
    yesnoCount: 3,
    whCount: 3,
  },
];

export interface SentenceItem {
  id: string;
  weekId: WeekId;
  sessionId: SessionId;
  number: number;
  category: SentenceCategory;
  text: string;
  words?: WordTiming[];
}

const BASE_SENTENCES: SentenceItem[] = [
  // ==========================================
  // Week 1 — Session 1: People and Actions
  // ==========================================
  // Statements (1–9)
  {
    id: 's1_01',
    weekId: 1,
    sessionId: 1,
    number: 1,
    category: 'Statement',
    text: 'A woman is reading a book.',
  },
  {
    id: 's1_02',
    weekId: 1,
    sessionId: 1,
    number: 2,
    category: 'Statement',
    text: 'The boy is playing with a ball.',
  },
  {
    id: 's1_03',
    weekId: 1,
    sessionId: 1,
    number: 3,
    category: 'Statement',
    text: 'Two children are walking together.',
  },
  {
    id: 's1_04',
    weekId: 1,
    sessionId: 1,
    number: 4,
    category: 'Statement',
    text: 'A man is drinking some coffee.',
  },
  {
    id: 's1_05',
    weekId: 1,
    sessionId: 1,
    number: 5,
    category: 'Statement',
    text: 'The girl is looking out the window.',
  },
  {
    id: 's1_06',
    weekId: 1,
    sessionId: 1,
    number: 6,
    category: 'Statement',
    text: 'A woman is talking on the phone.',
  },
  {
    id: 's1_07',
    weekId: 1,
    sessionId: 1,
    number: 7,
    category: 'Statement',
    text: 'The dog is sleeping on the floor.',
  },
  {
    id: 's1_08',
    weekId: 1,
    sessionId: 1,
    number: 8,
    category: 'Statement',
    text: 'A young man is riding a bicycle.',
  },
  {
    id: 's1_09',
    weekId: 1,
    sessionId: 1,
    number: 9,
    category: 'Statement',
    text: 'The children are playing in the park.',
  },
  // Yes–no questions (10–12)
  {
    id: 's1_10',
    weekId: 1,
    sessionId: 1,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the woman reading a book?',
  },
  {
    id: 's1_11',
    weekId: 1,
    sessionId: 1,
    number: 11,
    category: 'Yes–no question',
    text: 'Are the children playing outside?',
  },
  {
    id: 's1_12',
    weekId: 1,
    sessionId: 1,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the dog sleeping on the floor?',
  },
  // Wh-questions (13–15)
  {
    id: 's1_13',
    weekId: 1,
    sessionId: 1,
    number: 13,
    category: 'Wh-question',
    text: 'What is the boy doing?',
  },
  {
    id: 's1_14',
    weekId: 1,
    sessionId: 1,
    number: 14,
    category: 'Wh-question',
    text: 'Where are the children playing?',
  },
  {
    id: 's1_15',
    weekId: 1,
    sessionId: 1,
    number: 15,
    category: 'Wh-question',
    text: 'Who is talking on the phone?',
  },

  // ==========================================
  // Week 1 — Session 2: Objects and Locations
  // ==========================================
  // Statements (1–9)
  {
    id: 's2_01',
    weekId: 1,
    sessionId: 2,
    number: 1,
    category: 'Statement',
    text: 'The bag is under the table.',
  },
  {
    id: 's2_02',
    weekId: 1,
    sessionId: 2,
    number: 2,
    category: 'Statement',
    text: 'There are three books on the desk.',
  },
  {
    id: 's2_03',
    weekId: 1,
    sessionId: 2,
    number: 3,
    category: 'Statement',
    text: 'A bicycle is standing near the wall.',
  },
  {
    id: 's2_04',
    weekId: 1,
    sessionId: 2,
    number: 4,
    category: 'Statement',
    text: 'The woman is sitting beside the window.',
  },
  {
    id: 's2_05',
    weekId: 1,
    sessionId: 2,
    number: 5,
    category: 'Statement',
    text: 'There is a clock above the door.',
  },
  {
    id: 's2_06',
    weekId: 1,
    sessionId: 2,
    number: 6,
    category: 'Statement',
    text: 'The cat is hiding behind the chair.',
  },
  {
    id: 's2_07',
    weekId: 1,
    sessionId: 2,
    number: 7,
    category: 'Statement',
    text: 'A small box is lying on the floor.',
  },
  {
    id: 's2_08',
    weekId: 1,
    sessionId: 2,
    number: 8,
    category: 'Statement',
    text: 'Two cups are sitting on the table.',
  },
  {
    id: 's2_09',
    weekId: 1,
    sessionId: 2,
    number: 9,
    category: 'Statement',
    text: 'The boy is standing next to his father.',
  },
  // Yes–no questions (10–12)
  {
    id: 's2_10',
    weekId: 1,
    sessionId: 2,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the bag under the table?',
  },
  {
    id: 's2_11',
    weekId: 1,
    sessionId: 2,
    number: 11,
    category: 'Yes–no question',
    text: 'Are there two cups on the table?',
  },
  {
    id: 's2_12',
    weekId: 1,
    sessionId: 2,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the cat hiding behind the chair?',
  },
  // Wh-questions (13–15)
  {
    id: 's2_13',
    weekId: 1,
    sessionId: 2,
    number: 13,
    category: 'Wh-question',
    text: 'Where is the bicycle?',
  },
  {
    id: 's2_14',
    weekId: 1,
    sessionId: 2,
    number: 14,
    category: 'Wh-question',
    text: 'What is above the door?',
  },
  {
    id: 's2_15',
    weekId: 1,
    sessionId: 2,
    number: 15,
    category: 'Wh-question',
    text: 'Who is standing next to the boy?',
  },

  // ==========================================
  // Week 2 — Session 3: At Home
  // ==========================================
  // Statements (1–9)
  {
    id: 's3_01',
    weekId: 2,
    sessionId: 3,
    number: 1,
    category: 'Statement',
    text: 'A woman is cooking dinner.',
  },
  {
    id: 's3_02',
    weekId: 2,
    sessionId: 3,
    number: 2,
    category: 'Statement',
    text: 'The children are watching television.',
  },
  {
    id: 's3_03',
    weekId: 2,
    sessionId: 3,
    number: 3,
    category: 'Statement',
    text: 'A man is washing the dishes.',
  },
  {
    id: 's3_04',
    weekId: 2,
    sessionId: 3,
    number: 4,
    category: 'Statement',
    text: 'The baby is sleeping in the bedroom.',
  },
  {
    id: 's3_05',
    weekId: 2,
    sessionId: 3,
    number: 5,
    category: 'Statement',
    text: 'Someone is opening the refrigerator.',
  },
  {
    id: 's3_06',
    weekId: 2,
    sessionId: 3,
    number: 6,
    category: 'Statement',
    text: 'The girl is drawing a picture.',
  },
  {
    id: 's3_07',
    weekId: 2,
    sessionId: 3,
    number: 7,
    category: 'Statement',
    text: 'A father is helping his daughter.',
  },
  {
    id: 's3_08',
    weekId: 2,
    sessionId: 3,
    number: 8,
    category: 'Statement',
    text: 'The family is sitting around the table.',
  },
  {
    id: 's3_09',
    weekId: 2,
    sessionId: 3,
    number: 9,
    category: 'Statement',
    text: 'The mother is carrying a basket.',
  },
  // Yes–no questions (10–12)
  {
    id: 's3_10',
    weekId: 2,
    sessionId: 3,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the woman cooking dinner?',
  },
  {
    id: 's3_11',
    weekId: 2,
    sessionId: 3,
    number: 11,
    category: 'Yes–no question',
    text: 'Are the children watching television?',
  },
  {
    id: 's3_12',
    weekId: 2,
    sessionId: 3,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the girl drawing a picture?',
  },
  // Wh-questions (13–15)
  {
    id: 's3_13',
    weekId: 2,
    sessionId: 3,
    number: 13,
    category: 'Wh-question',
    text: 'What is the father doing?',
  },
  {
    id: 's3_14',
    weekId: 2,
    sessionId: 3,
    number: 14,
    category: 'Wh-question',
    text: 'Where is the baby sleeping?',
  },
  {
    id: 's3_15',
    weekId: 2,
    sessionId: 3,
    number: 15,
    category: 'Wh-question',
    text: 'Who is carrying the basket?',
  },

  // ==========================================
  // Week 2 — Session 4: Outdoors
  // ==========================================
  // Statements (1–9)
  {
    id: 's4_01',
    weekId: 2,
    sessionId: 4,
    number: 1,
    category: 'Statement',
    text: 'A man is walking across the street.',
  },
  {
    id: 's4_02',
    weekId: 2,
    sessionId: 4,
    number: 2,
    category: 'Statement',
    text: 'The children are running in the park.',
  },
  {
    id: 's4_03',
    weekId: 2,
    sessionId: 4,
    number: 3,
    category: 'Statement',
    text: 'A woman is waiting for the bus.',
  },
  {
    id: 's4_04',
    weekId: 2,
    sessionId: 4,
    number: 4,
    category: 'Statement',
    text: 'Two people are sitting on a bench.',
  },
  {
    id: 's4_05',
    weekId: 2,
    sessionId: 4,
    number: 5,
    category: 'Statement',
    text: 'A boy is throwing a ball to his friend.',
  },
  {
    id: 's4_06',
    weekId: 2,
    sessionId: 4,
    number: 6,
    category: 'Statement',
    text: 'The girl is holding a red umbrella.',
  },
  {
    id: 's4_07',
    weekId: 2,
    sessionId: 4,
    number: 7,
    category: 'Statement',
    text: 'A cyclist is riding along the road.',
  },
  {
    id: 's4_08',
    weekId: 2,
    sessionId: 4,
    number: 8,
    category: 'Statement',
    text: 'Several people are crossing the bridge.',
  },
  {
    id: 's4_09',
    weekId: 2,
    sessionId: 4,
    number: 9,
    category: 'Statement',
    text: 'A small dog is running toward its owner.',
  },
  // Yes–no questions (10–12)
  {
    id: 's4_10',
    weekId: 2,
    sessionId: 4,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the woman waiting for the bus?',
  },
  {
    id: 's4_11',
    weekId: 2,
    sessionId: 4,
    number: 11,
    category: 'Yes–no question',
    text: 'Are two people sitting on the bench?',
  },
  {
    id: 's4_12',
    weekId: 2,
    sessionId: 4,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the girl holding an umbrella?',
  },
  // Wh-questions (13–15)
  {
    id: 's4_13',
    weekId: 2,
    sessionId: 4,
    number: 13,
    category: 'Wh-question',
    text: 'Where are the children running?',
  },
  {
    id: 's4_14',
    weekId: 2,
    sessionId: 4,
    number: 14,
    category: 'Wh-question',
    text: 'What is the boy throwing?',
  },
  {
    id: 's4_15',
    weekId: 2,
    sessionId: 4,
    number: 15,
    category: 'Wh-question',
    text: 'Who is waiting for the bus?',
  },

  // ==========================================
  // Week 3 — Session 5: School and Work
  // ==========================================
  // Statements (1–9)
  {
    id: 's5_01',
    weekId: 3,
    sessionId: 5,
    number: 1,
    category: 'Statement',
    text: 'The students are listening to the teacher.',
  },
  {
    id: 's5_02',
    weekId: 3,
    sessionId: 5,
    number: 2,
    category: 'Statement',
    text: 'A woman is writing on the board.',
  },
  {
    id: 's5_03',
    weekId: 3,
    sessionId: 5,
    number: 3,
    category: 'Statement',
    text: 'Two students are studying together.',
  },
  {
    id: 's5_04',
    weekId: 3,
    sessionId: 5,
    number: 4,
    category: 'Statement',
    text: 'The man is working at his desk.',
  },
  {
    id: 's5_05',
    weekId: 3,
    sessionId: 5,
    number: 5,
    category: 'Statement',
    text: 'A girl is carrying several books.',
  },
  {
    id: 's5_06',
    weekId: 3,
    sessionId: 5,
    number: 6,
    category: 'Statement',
    text: 'The teacher is standing near the window.',
  },
  {
    id: 's5_07',
    weekId: 3,
    sessionId: 5,
    number: 7,
    category: 'Statement',
    text: 'A student is asking a question.',
  },
  {
    id: 's5_08',
    weekId: 3,
    sessionId: 5,
    number: 8,
    category: 'Statement',
    text: 'Some people are having a meeting.',
  },
  {
    id: 's5_09',
    weekId: 3,
    sessionId: 5,
    number: 9,
    category: 'Statement',
    text: 'The boy is looking at his computer.',
  },
  // Yes–no questions (10–12)
  {
    id: 's5_10',
    weekId: 3,
    sessionId: 5,
    number: 10,
    category: 'Yes–no question',
    text: 'Are the students listening to the teacher?',
  },
  {
    id: 's5_11',
    weekId: 3,
    sessionId: 5,
    number: 11,
    category: 'Yes–no question',
    text: 'Is the woman writing on the board?',
  },
  {
    id: 's5_12',
    weekId: 3,
    sessionId: 5,
    number: 12,
    category: 'Yes–no question',
    text: 'Are the people having a meeting?',
  },
  // Wh-questions (13–15)
  {
    id: 's5_13',
    weekId: 3,
    sessionId: 5,
    number: 13,
    category: 'Wh-question',
    text: 'What is the student carrying?',
  },
  {
    id: 's5_14',
    weekId: 3,
    sessionId: 5,
    number: 14,
    category: 'Wh-question',
    text: 'Where is the teacher standing?',
  },
  {
    id: 's5_15',
    weekId: 3,
    sessionId: 5,
    number: 15,
    category: 'Wh-question',
    text: 'Who is asking a question?',
  },

  // ==========================================
  // Week 3 — Session 6: Shopping and Restaurants
  // ==========================================
  // Statements (1–9)
  {
    id: 's6_01',
    weekId: 3,
    sessionId: 6,
    number: 1,
    category: 'Statement',
    text: 'A woman is buying some vegetables.',
  },
  {
    id: 's6_02',
    weekId: 3,
    sessionId: 6,
    number: 2,
    category: 'Statement',
    text: 'The waiter is carrying two plates.',
  },
  {
    id: 's6_03',
    weekId: 3,
    sessionId: 6,
    number: 3,
    category: 'Statement',
    text: 'A man is looking at the menu.',
  },
  {
    id: 's6_04',
    weekId: 3,
    sessionId: 6,
    number: 4,
    category: 'Statement',
    text: 'Two friends are eating lunch together.',
  },
  {
    id: 's6_05',
    weekId: 3,
    sessionId: 6,
    number: 5,
    category: 'Statement',
    text: 'The customer is paying at the counter.',
  },
  {
    id: 's6_06',
    weekId: 3,
    sessionId: 6,
    number: 6,
    category: 'Statement',
    text: 'A girl is choosing a birthday present.',
  },
  {
    id: 's6_07',
    weekId: 3,
    sessionId: 6,
    number: 7,
    category: 'Statement',
    text: 'Several people are standing in line.',
  },
  {
    id: 's6_08',
    weekId: 3,
    sessionId: 6,
    number: 8,
    category: 'Statement',
    text: 'A woman is putting fruit into a bag.',
  },
  {
    id: 's6_09',
    weekId: 3,
    sessionId: 6,
    number: 9,
    category: 'Statement',
    text: 'The family is having dinner at a restaurant.',
  },
  // Yes–no questions (10–12)
  {
    id: 's6_10',
    weekId: 3,
    sessionId: 6,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the man looking at the menu?',
  },
  {
    id: 's6_11',
    weekId: 3,
    sessionId: 6,
    number: 11,
    category: 'Yes–no question',
    text: 'Are the friends eating lunch together?',
  },
  {
    id: 's6_12',
    weekId: 3,
    sessionId: 6,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the customer paying at the counter?',
  },
  // Wh-questions (13–15)
  {
    id: 's6_13',
    weekId: 3,
    sessionId: 6,
    number: 13,
    category: 'Wh-question',
    text: 'What is the woman buying?',
  },
  {
    id: 's6_14',
    weekId: 3,
    sessionId: 6,
    number: 14,
    category: 'Wh-question',
    text: 'Where are the people standing?',
  },
  {
    id: 's6_15',
    weekId: 3,
    sessionId: 6,
    number: 15,
    category: 'Wh-question',
    text: 'Who is carrying the plates?',
  },

  // ==========================================
  // Week 4 — Session 7: More Detailed Scenes
  // ==========================================
  // Statements (1–9)
  {
    id: 's7_01',
    weekId: 4,
    sessionId: 7,
    number: 1,
    category: 'Statement',
    text: 'A young woman is sitting by the window.',
  },
  {
    id: 's7_02',
    weekId: 4,
    sessionId: 7,
    number: 2,
    category: 'Statement',
    text: 'The boy is playing while his mother is cooking.',
  },
  {
    id: 's7_03',
    weekId: 4,
    sessionId: 7,
    number: 3,
    category: 'Statement',
    text: 'Two people are walking along a quiet street.',
  },
  {
    id: 's7_04',
    weekId: 4,
    sessionId: 7,
    number: 4,
    category: 'Statement',
    text: 'A man is reading a newspaper in the park.',
  },
  {
    id: 's7_05',
    weekId: 4,
    sessionId: 7,
    number: 5,
    category: 'Statement',
    text: 'The girl is carrying a bag in her left hand.',
  },
  {
    id: 's7_06',
    weekId: 4,
    sessionId: 7,
    number: 6,
    category: 'Statement',
    text: 'Three children are playing near a large tree.',
  },
  {
    id: 's7_07',
    weekId: 4,
    sessionId: 7,
    number: 7,
    category: 'Statement',
    text: 'A woman is standing outside the station.',
  },
  {
    id: 's7_08',
    weekId: 4,
    sessionId: 7,
    number: 8,
    category: 'Statement',
    text: 'The students are talking while they eat lunch.',
  },
  {
    id: 's7_09',
    weekId: 4,
    sessionId: 7,
    number: 9,
    category: 'Statement',
    text: 'A little boy is looking at the animals.',
  },
  // Yes–no questions (10–12)
  {
    id: 's7_10',
    weekId: 4,
    sessionId: 7,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the woman sitting by the window?',
  },
  {
    id: 's7_11',
    weekId: 4,
    sessionId: 7,
    number: 11,
    category: 'Yes–no question',
    text: 'Are the children playing near a tree?',
  },
  {
    id: 's7_12',
    weekId: 4,
    sessionId: 7,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the man reading a newspaper?',
  },
  // Wh-questions (13–15)
  {
    id: 's7_13',
    weekId: 4,
    sessionId: 7,
    number: 13,
    category: 'Wh-question',
    text: 'What is the man reading?',
  },
  {
    id: 's7_14',
    weekId: 4,
    sessionId: 7,
    number: 14,
    category: 'Wh-question',
    text: 'Where is the woman standing?',
  },
  {
    id: 's7_15',
    weekId: 4,
    sessionId: 7,
    number: 15,
    category: 'Wh-question',
    text: 'Who is playing near the tree?',
  },

  // ==========================================
  // Week 4 — Session 8: Review and Mixed Scenes
  // ==========================================
  // Statements (1–9)
  {
    id: 's8_01',
    weekId: 4,
    sessionId: 8,
    number: 1,
    category: 'Statement',
    text: 'A man is sitting at a table in a café.',
  },
  {
    id: 's8_02',
    weekId: 4,
    sessionId: 8,
    number: 2,
    category: 'Statement',
    text: 'Two children are walking home from school.',
  },
  {
    id: 's8_03',
    weekId: 4,
    sessionId: 8,
    number: 3,
    category: 'Statement',
    text: 'A woman is holding a small white dog.',
  },
  {
    id: 's8_04',
    weekId: 4,
    sessionId: 8,
    number: 4,
    category: 'Statement',
    text: 'The boy is looking for something in his bag.',
  },
  {
    id: 's8_05',
    weekId: 4,
    sessionId: 8,
    number: 5,
    category: 'Statement',
    text: 'Several people are waiting outside the building.',
  },
  {
    id: 's8_06',
    weekId: 4,
    sessionId: 8,
    number: 6,
    category: 'Statement',
    text: 'A girl is talking to her friend near the station.',
  },
  {
    id: 's8_07',
    weekId: 4,
    sessionId: 8,
    number: 7,
    category: 'Statement',
    text: 'The family is enjoying a picnic in the park.',
  },
  {
    id: 's8_08',
    weekId: 4,
    sessionId: 8,
    number: 8,
    category: 'Statement',
    text: 'A young man is carrying a large cardboard box.',
  },
  {
    id: 's8_09',
    weekId: 4,
    sessionId: 8,
    number: 9,
    category: 'Statement',
    text: 'The woman is standing beside a bicycle.',
  },
  // Yes–no questions (10–12)
  {
    id: 's8_10',
    weekId: 4,
    sessionId: 8,
    number: 10,
    category: 'Yes–no question',
    text: 'Is the family enjoying a picnic?',
  },
  {
    id: 's8_11',
    weekId: 4,
    sessionId: 8,
    number: 11,
    category: 'Yes–no question',
    text: 'Are the people waiting outside the building?',
  },
  {
    id: 's8_12',
    weekId: 4,
    sessionId: 8,
    number: 12,
    category: 'Yes–no question',
    text: 'Is the woman standing beside a bicycle?',
  },
  // Wh-questions (13–15)
  {
    id: 's8_13',
    weekId: 4,
    sessionId: 8,
    number: 13,
    category: 'Wh-question',
    text: 'What is the young man carrying?',
  },
  {
    id: 's8_14',
    weekId: 4,
    sessionId: 8,
    number: 14,
    category: 'Wh-question',
    text: 'Where are the children walking?',
  },
  {
    id: 's8_15',
    weekId: 4,
    sessionId: 8,
    number: 15,
    category: 'Wh-question',
    text: 'Who is standing beside the bicycle?',
  },
];

export const SENTENCES: SentenceItem[] = BASE_SENTENCES.map((sentence) => ({
  ...sentence,
  words: MFA_ALIGNMENTS[sentence.id] ?? sentence.words,
}));

export interface PitchPoint {
  time: number; // in seconds
  f0: number | null; // in Hz, null if unvoiced/silent
}

export interface AudioContourData {
  audioBuffer: AudioBuffer | null;
  audioBlob: Blob | null;
  pitchTrack: PitchPoint[];
  duration: number; // in seconds
  minPitch: number;
  maxPitch: number;
  medianPitch: number;
  speechOnset: number;  // time of first voiced frame (seconds)
  speechOffset: number; // time of last voiced frame (seconds)
}
