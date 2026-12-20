import { plural } from '@/ui/exams';
import type { IconName } from '@/ui/icons';
import { rupees } from '@/ui/money';
import type { ScreenKey } from '@/ui/routes';
import { c } from '@/ui/theme';

import { can, type Space } from './shared';

export type Part = 'Classes' | 'Exams' | 'Library' | 'Homework' | 'Attendance' | 'Fees' | 'Notices' | 'Calendar' | 'People';
export type SpaceTile = { title: Part | 'About'; icon: IconName; bg: string; note: string; badge?: string };

/** What there is in an institution for this person: the tiles of its front page, and its part of the sidebar. */
export const tilesOf = (space: Space): SpaceTile[] => [
    {
      title: 'Classes',
      icon: 'grad',
      bg: c.purple,
      note: can(space).student ? 'Yours and others' : plural(space.stats.classes, 'class').replace(/classs$/, 'classes'),
    },
    { title: 'Exams', icon: 'file', bg: c.blue, note: can(space).student ? 'Take and review' : 'Set and mark' },
    { title: 'Library', icon: 'book', bg: c.yellow, note: 'Notes and lectures' },
    {
      title: 'Homework',
      icon: 'pencil',
      bg: c.green,
      note: can(space).student ? 'Hand in your work' : 'Give and check',
      badge: space.homeworkToDo ? `${space.homeworkToDo} to do` : space.homeworkToCheck ? `${space.homeworkToCheck} to check` : undefined,
    },
    ...(can(space).student || space.attendance?.see
      ? [
          {
            title: 'Attendance' as const,
            icon: 'check' as const,
            bg: c.white,
            note: !can(space).student
              ? 'Mark and review'
              : space.attendance?.percent === null || space.attendance?.percent === undefined
                ? 'Nothing marked yet'
                : `${space.attendance.percent}%`,
            badge: space.attendance?.toTake ? `${space.attendance.toTake} to take` : space.attendance?.low ? 'Low' : undefined,
          },
        ]
      : []),
    ...(space.fees
      ? [
          {
            title: 'Fees' as const,
            icon: 'rupee' as const,
            bg: c.green,
            note: !can(space).student ? 'Dues and receipts' : space.fees.outstanding ? `${rupees(space.fees.outstanding)} to pay` : 'All paid',
            badge: space.fees.toConfirm ? `${space.fees.toConfirm} to confirm` : space.fees.overdue ? 'Overdue' : undefined,
          },
        ]
      : []),
    { title: 'Notices', icon: 'horn', bg: c.coral, note: 'From the staff' },
    { title: 'Calendar', icon: 'calendar', bg: c.yellow, note: 'Dates to know' },
    {
      title: 'People',
      icon: 'people',
      bg: c.blue,
      note: `${space.stats.teachers + space.stats.students} here`,
      badge: space.waiting ? `${space.waiting} waiting` : undefined,
    },
    { title: 'About', icon: 'info', bg: c.white, note: 'Who we are' },
  ];

/** Where a tile leads. */
export const partLink = (id: string, title: Part | 'About'): [ScreenKey, Record<string, string>] =>
  title === 'About' ? ['institutionStatus', { id, inside: '1' }] : ['spaceSection', { id, part: title }];
