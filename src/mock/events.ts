import { EventItem } from '@/types/common';

export const MOCK_EVENTS: EventItem[] = [
  {
    id: 'evt-1',
    title: 'Science Exhibition',
    date: 'Tomorrow',
    time: '10:00 AM',
    venue: 'Main Auditorium',
    category: 'Academic',
    description: 'Annual inter-house Science & Robotics exhibition featuring student projects.',
  },
  {
    id: 'evt-2',
    title: 'Parent-Teacher Meeting (PTM)',
    date: '19 Dec 2026',
    time: '09:30 AM',
    venue: 'Respective Classrooms',
    category: 'Meeting',
    description: 'One-on-one academic progress review with class and subject teachers.',
  },
  {
    id: 'evt-3',
    title: 'Annual Sports Day',
    date: '26 Dec 2026',
    time: '08:30 AM',
    venue: 'School Sports Ground',
    category: 'Sports',
    description: 'Track & field events, house march-past, and prize distribution.',
  },
];
