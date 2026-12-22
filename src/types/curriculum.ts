export type SchoolStage = 'preschool' | 'primary' | 'middle' | 'high';

export type GradeId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface UnitDefinition {
  id: string;
  number: number;
  label: string;
  shortLabel: string;
}

export interface StageDefinition {
  id: SchoolStage;
  title: string;
  subtitle: string;
  grades: GradeId[];
}

export const SCHOOL_STAGES: StageDefinition[] = [
  {
    id: 'preschool',
    title: 'Anaokulu',
    subtitle: 'Sayı sayma, hafıza ve şekiller',
    grades: [0],
  },
  {
    id: 'primary',
    title: 'İlkokul',
    subtitle: '1 – 4. Sınıf',
    grades: [1, 2, 3, 4],
  },
  {
    id: 'middle',
    title: 'Ortaokul',
    subtitle: '5 – 8. Sınıf',
    grades: [5, 6, 7, 8],
  },
  {
    id: 'high',
    title: 'Lise',
    subtitle: '9 – 12. Sınıf',
    grades: [9, 10, 11, 12],
  },
];

export const ALL_GRADE_IDS: GradeId[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function getStageForGrade(grade: GradeId): SchoolStage {
  if (grade === 0) return 'preschool';
  if (grade <= 4) return 'primary';
  if (grade <= 8) return 'middle';
  return 'high';
}

export function getGradeLabel(grade: GradeId): string {
  return grade === 0 ? 'Anaokulu' : `${grade}. Sınıf`;
}

export const GRADE_UNITS: Record<GradeId, UnitDefinition[]> = {
  0: [
    { id: 'u1', number: 1, label: '1. Sayı Sayma (1–20)', shortLabel: 'Sayı Sayma' },
    { id: 'u2', number: 2, label: '2. Hafıza ve Eşleştirme', shortLabel: 'Hafıza' },
    { id: 'u3', number: 3, label: '3. Şekil ve Örüntü', shortLabel: 'Şekil/Örüntü' },
    { id: 'u4', number: 4, label: '4. Büyük – Küçük ve Toplama', shortLabel: 'Büyük/Küçük' },
  ],
  1: [
    { id: 'u1', number: 1, label: '1. Ünite: Doğal Sayılar', shortLabel: '1. Doğal Sayılar' },
    { id: 'u2', number: 2, label: '2. Ünite: Toplama İşlemi', shortLabel: '2. Toplama' },
    { id: 'u3', number: 3, label: '3. Ünite: Çıkarma İşlemi', shortLabel: '3. Çıkarma' },
    { id: 'u4', number: 4, label: '4. Ünite: Ölçme ve Şekiller', shortLabel: '4. Ölçme' },
  ],
  2: [
    { id: 'u1', number: 1, label: '1. Ünite: Doğal Sayılar ve Basamak', shortLabel: '1. Basamak' },
    { id: 'u2', number: 2, label: '2. Ünite: Toplama ve Çıkarma', shortLabel: '2. Top./Çık.' },
    { id: 'u3', number: 3, label: '3. Ünite: Çarpma ve Bölme', shortLabel: '3. Çarp./Böl.' },
    { id: 'u4', number: 4, label: '4. Ünite: Kesirler ve Saat', shortLabel: '4. Kesir/Saat' },
  ],
  3: [
    { id: 'u1', number: 1, label: '1. Ünite: 3 Basamaklı Sayılar', shortLabel: '1. Sayılar' },
    { id: 'u2', number: 2, label: '2. Ünite: Toplama ve Çıkarma', shortLabel: '2. Top./Çık.' },
    { id: 'u3', number: 3, label: '3. Ünite: Çarpma ve Bölme', shortLabel: '3. Çarp./Böl.' },
    { id: 'u4', number: 4, label: '4. Ünite: Kesirler ve Çevre', shortLabel: '4. Kesir/Çevre' },
  ],
  4: [
    { id: 'u1', number: 1, label: '1. Ünite: Doğal Sayılar ve Dört İşlem', shortLabel: '1. Dört İşlem' },
    { id: 'u2', number: 2, label: '2. Ünite: Çarpma ve Bölme', shortLabel: '2. Çarp./Böl.' },
    { id: 'u3', number: 3, label: '3. Ünite: Kesirler', shortLabel: '3. Kesirler' },
    { id: 'u4', number: 4, label: '4. Ünite: Çevre, Alan ve Açılar', shortLabel: '4. Geometri' },
  ],
  5: [
    { id: 'u1', number: 1, label: '1. Ünite: Doğal Sayılar ve Üslü', shortLabel: '1. Doğal/Üslü' },
    { id: 'u2', number: 2, label: '2. Ünite: Kesirler', shortLabel: '2. Kesirler' },
    { id: 'u3', number: 3, label: '3. Ünite: Ondalık ve Yüzdeler', shortLabel: '3. Yüzde' },
    { id: 'u4', number: 4, label: '4. Ünite: Geometri ve Alan', shortLabel: '4. Geometri' },
  ],
  6: [
    { id: 'u1', number: 1, label: '1. Ünite: İşlem Önceliği ve Üslü', shortLabel: '1. İşlem/Üslü' },
    { id: 'u2', number: 2, label: '2. Ünite: Çarpanlar ve Katlar', shortLabel: '2. Çarpanlar' },
    { id: 'u3', number: 3, label: '3. Ünite: Kesirler ve Ondalık', shortLabel: '3. Kesir/Ond.' },
    { id: 'u4', number: 4, label: '4. Ünite: Oran ve Cebir', shortLabel: '4. Oran/Cebir' },
  ],
  7: [
    { id: 'u1', number: 1, label: '1. Ünite: Tam Sayılar', shortLabel: '1. Tam Sayılar' },
    { id: 'u2', number: 2, label: '2. Ünite: Rasyonel Sayılar', shortLabel: '2. Rasyonel' },
    { id: 'u3', number: 3, label: '3. Ünite: Cebir ve Denklem', shortLabel: '3. Cebir/Denklem' },
    { id: 'u4', number: 4, label: '4. Ünite: Oran, Orantı ve Yüzde', shortLabel: '4. Oran/Yüzde' },
    { id: 'u5', number: 5, label: '5. Ünite: Çarpma ve Bölme', shortLabel: '5. Çarp./Böl.' },
    { id: 'u6', number: 6, label: '6. Ünite: Açılar ve Çokgenler', shortLabel: '6. Açılar/Alan' },
  ],
  8: [
    { id: 'u1', number: 1, label: '1. Ünite: EBOB / EKOK ve Çarpanlar', shortLabel: '1. EBOB/EKOK' },
    { id: 'u2', number: 2, label: '2. Ünite: Üslü İfadeler', shortLabel: '2. Üslü' },
    { id: 'u3', number: 3, label: '3. Ünite: Kareköklü İfadeler', shortLabel: '3. Karekök' },
    { id: 'u4', number: 4, label: '4. Ünite: Cebirsel ve Özdeşlik', shortLabel: '4. Özdeşlik' },
    { id: 'u5', number: 5, label: '5. Ünite: Doğrusal Denklemler', shortLabel: '5. Denklemler' },
  ],
  9: [
    { id: 'u1', number: 1, label: '1. Ünite: Mantık', shortLabel: '1. Mantık' },
    { id: 'u2', number: 2, label: '2. Ünite: Kümeler', shortLabel: '2. Kümeler' },
    { id: 'u3', number: 3, label: '3. Ünite: Denklem ve Eşitsizlik', shortLabel: '3. Denklem' },
    { id: 'u4', number: 4, label: '4. Ünite: Üçgenler ve Geometri', shortLabel: '4. Üçgenler' },
  ],
  10: [
    { id: 'u1', number: 1, label: '1. Ünite: Sayma ve Olasılık', shortLabel: '1. Olasılık' },
    { id: 'u2', number: 2, label: '2. Ünite: Fonksiyonlar', shortLabel: '2. Fonksiyonlar' },
    { id: 'u3', number: 3, label: '3. Ünite: Polinomlar', shortLabel: '3. Polinomlar' },
    { id: 'u4', number: 4, label: '4. Ünite: 2. Derece Denklemler', shortLabel: '4. 2. Derece' },
  ],
  11: [
    { id: 'u1', number: 1, label: '1. Ünite: Trigonometri', shortLabel: '1. Trigonometri' },
    { id: 'u2', number: 2, label: '2. Ünite: Analitik Geometri', shortLabel: '2. Analitik' },
    { id: 'u3', number: 3, label: '3. Ünite: Fonksiyon Uygulamaları', shortLabel: '3. Fonksiyon' },
    { id: 'u4', number: 4, label: '4. Ünite: Çember ve Daire', shortLabel: '4. Çember' },
  ],
  12: [
    { id: 'u1', number: 1, label: '1. Ünite: Logaritma', shortLabel: '1. Logaritma' },
    { id: 'u2', number: 2, label: '2. Ünite: Diziler', shortLabel: '2. Diziler' },
    { id: 'u3', number: 3, label: '3. Ünite: Limit ve Süreklilik', shortLabel: '3. Limit' },
    { id: 'u4', number: 4, label: '4. Ünite: Türev ve İntegral', shortLabel: '4. Türev/İnt.' },
  ],
};

export function formatSelectedUnitsSummary(grade: GradeId, selectedUnits: string[]): string {
  const all = GRADE_UNITS[grade];
  if (!selectedUnits || selectedUnits.length === 0 || selectedUnits.length >= all.length) {
    return 'Karışık (Tümü)';
  }
  const picked = all.filter((u) => selectedUnits.includes(u.id));
  if (picked.length === 1) return picked[0].label;
  return `${picked.map((u) => u.number).join(', ')}. Ünite`;
}
