export type FaqSource = { text: string; href: string };

export type FaqItemRecord = {
  id: string;
  categoryId: string;
  question: string;
  answerMd: string;
  sources: FaqSource[];
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string | null;
};

export type FaqCategoryRecord = {
  id: string;
  label: string;
  sortOrder: number;
  isPublished: boolean;
  items: FaqItemRecord[];
};

export type FaqData = { categories: FaqCategoryRecord[] };
