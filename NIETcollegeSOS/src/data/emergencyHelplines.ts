export type HelplineCategory =
  | 'Police & Emergency'
  | 'Women & Child Safety'
  | 'Medical'
  | 'Fire & Disaster';

export interface StatutoryHelpline {
  id: string;
  category: HelplineCategory;
  name: string;
  number: string;
  telUri: string;
  badge: string;
  description: string;
}

export const HELPLINE_CATEGORIES: HelplineCategory[] = [
  'Police & Emergency',
  'Women & Child Safety',
  'Medical',
  'Fire & Disaster',
];

// National helpline numbers; campus-specific contacts are loaded separately
// from the application's verified contact directory.
export const STATUTORY_HELPLINES: StatutoryHelpline[] = [
  { id: '112', category: 'Police & Emergency', name: 'National Emergency Number', number: '112', telUri: 'tel:112', badge: '24/7', description: 'Pan-India emergency response for police, fire and medical assistance.' },
  { id: '100', category: 'Police & Emergency', name: 'Police', number: '100', telUri: 'tel:100', badge: '24/7', description: 'Police emergency assistance.' },
  { id: '1091', category: 'Women & Child Safety', name: 'Women Helpline', number: '1091', telUri: 'tel:1091', badge: 'Helpline', description: 'Women in distress can seek police assistance.' },
  { id: '181', category: 'Women & Child Safety', name: 'Women Helpline', number: '181', telUri: 'tel:181', badge: 'Helpline', description: 'Women helpline and support services.' },
  { id: '1098', category: 'Women & Child Safety', name: 'Child Helpline', number: '1098', telUri: 'tel:1098', badge: '24/7', description: 'Support and protection for children in need of care.' },
  { id: '108', category: 'Medical', name: 'Ambulance', number: '108', telUri: 'tel:108', badge: 'Emergency', description: 'Emergency ambulance service where available.' },
  { id: '101', category: 'Fire & Disaster', name: 'Fire Services', number: '101', telUri: 'tel:101', badge: 'Emergency', description: 'Fire and rescue emergency assistance.' },
];
