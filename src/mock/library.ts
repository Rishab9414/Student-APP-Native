import { LibraryBook } from '@/types/student';

export const MOCK_LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'lib-1',
    title: 'Concepts of Physics – Foundation',
    author: 'H.C. Verma',
    isbn: '978-8177091878',
    issuedToStudentId: 'stu-aarav',
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    status: 'issued',
  },
  {
    id: 'lib-2',
    title: 'Wings of Fire',
    author: 'A.P.J. Abdul Kalam',
    isbn: '978-8173711466',
    issuedToStudentId: 'stu-aarav',
    issueDate: '2026-11-10',
    dueDate: '2026-11-24',
    status: 'returned',
  },
  {
    id: 'lib-3',
    title: 'Encyclopedia of Science',
    author: 'DK Publishing',
    isbn: '978-1465414175',
    status: 'available',
  },
];
