// תוספות ברירת המחדל (מתוך הפרק), סבבי ההצבעה ועזרים משותפים

export const TOPPINGS = [
  { id: 'olives', label: 'זיתים', color: '#556b2f' },
  { id: 'pineapple', label: 'אננס', color: '#f39c12' },
  { id: 'mushrooms', label: 'פטריות', color: '#a67b5b' },
  { id: 'corn', label: 'תירס', color: '#e9c80b' },
  { id: 'pepperoni', label: 'פפרוני', color: '#b83227' },
  { id: 'bulgarian', label: 'בולגרית', color: '#9fb7c9' },
  { id: 'onion', label: 'בצל', color: '#8e44ad' },
  { id: 'tuna', label: 'טונה', color: '#2e86c1' },
  { id: 'anchovy', label: 'אנשובי', color: '#34495e' },
  { id: 'ketchup', label: 'קטשופ', color: '#ff6f61' },
  { id: 'chili', label: 'פלפל חריף', color: '#27ae60' }
];

export const EXTRA_COLORS = ['#d35400', '#16a085', '#7f8c8d', '#c71585', '#6d4c41', '#1abc9c'];

export const ROUNDS = {
  r1: { type: 'single', title: 'סקר: איזו תוספת אחת תהיה על כל הפיצה?', short: 'סקר' },
  r2: { type: 'single', title: 'הבחירות האמיתיות: הפעם זה קובע', short: 'בחירות אמת' },
  r3: { type: 'multi', title: 'סמנו את כל התוספות שאתם בסדר איתן', short: 'הצבעת אישור' },
  r4: { type: 'rank', title: 'דרגו את התוספות לפי הסדר: הראשונה שתלחצו היא הכי אהובה', short: 'הצבעה מדורגת' }
};

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function optionMap(meta) {
  const m = {};
  (meta?.options || []).forEach(o => { m[o.id] = o; });
  return m;
}

export const pct = (x, total) => (total ? Math.round((x / total) * 100) : 0);

export function store(key, val) {
  try {
    if (val === undefined) return JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) { return null; }
}
