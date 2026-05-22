export type Category = "Work" | "Urgent" | "Personal" | "Insight" | "Uncategorized";

export type VoraNote = {
  id: string;
  text: string;
  category: Category;
  createdAt: string;
};

export type VoraTask = {
  id: string;
  text: string;
  category: Category;
  completed: boolean;
  createdAt: string;
  completedAt: string | null;
};

export type VoraEdge = {
  id: string;
  source: string;
  target: string;
  label: string;
};

export type VoraGraph = {
  notes: VoraNote[];
  tasks: VoraTask[];
  edges: VoraEdge[];
};

export type Extraction = {
  tasks: string[];
  notes: Array<{ category: Category; description: string }>;
};
