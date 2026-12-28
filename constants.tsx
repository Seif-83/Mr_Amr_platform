
import { PrepData } from './types';

export const ADMIN_PASSWORD = 'Amr@0111664511';

export const VALID_ACCESS_CODES = [
  '123',
  'amr-2025',
  'science-is-fun',
  'prep-master',
  'student-access-77'
];

export const DB_PATH_SETTINGS = 'site_settings';

export const DEFAULT_SITE_SETTINGS = {
  heroImage: '/sections/easy math.jpeg'
};

export const PREP_LEVELS_DATA: PrepData[] = [
  {
    id: '1st-prep',
    title: '1st Prep',
    titleAr: 'الصف الأول الإعدادي',
    image: 'sections/1st.jpeg',
    description: 'Explore the basics of matter, energy, and living organisms.',
    lessons: []
  },
  {
    id: '2nd-prep',
    title: '2nd Prep',
    titleAr: 'الصف الثاني الإعدادي',
    image: 'sections/2nd.jpeg',
    description: 'Dive deep into periodic tables, waves, and sound mechanics.',
    lessons: []
  },
  {
    id: '3rd-prep',
    title: '3rd Prep',
    titleAr: 'الصف الثالث الإعدادي',
    image: 'sections/3rd.jpeg',
    description: 'Master physics, genetics, and the wonders of the universe.',
    lessons: []
  },
  {
    id: '1st-sec',
    title: '1st Secondary',
    titleAr: 'الصف الأول الثانوي',
    image: 'sections/easy math.jpeg',
    description: 'شرح منهج الرياضيات للصف الأول الثانوي.',
    lessons: []
  },
  {
    id: '2nd-sec',
    title: '2nd Secondary',
    titleAr: 'الصف الثاني الثانوي',
    image: 'sections/easy math.jpeg',
    description: 'شرح منهج الرياضيات للصف الثاني الثانوي.',
    lessons: []
  }
];
