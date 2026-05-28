/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ActionItem {
  text: string;
  completed: boolean;
}

export interface Transcription {
  id: string;
  title: string;
  youtubeUrl: string;
  duration: string;         // e.g. "12:45"
  date: string;             // e.g. "Oct 24, 2023"
  thumbnailUrl: string;
  status: 'COMPLETED' | 'ACTIVE' | 'ARCHIVED' | 'DRAFT';
  speaker: string;          // e.g. "Sarah J."
  isFavorite: boolean;
  summary: string;          // Detailed Overview (multi-paragraph)
  takeaways: string[];      // Bullet points
  actionItems: ActionItem[];
}
