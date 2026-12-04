import { CategoryId } from '../types/finance';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  iconName: 'Home' | 'Zap' | 'Droplets' | 'Wifi' | 'ShoppingCart' | 'Flame' | 'Building2' | 'Tag';
  typeLabel: 'Fixa' | 'Variável';
  isFixedDefault: boolean;
  suggestions: string[];
  accentHex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'housing',
    label: 'Aluguel / Moradia',
    shortLabel: 'Moradia',
    iconName: 'Home',
    typeLabel: 'Fixa',
    isFixedDefault: true,
    suggestions: ['Aluguel', 'Financiamento Imobiliário', 'Seguro Residencial'],
    accentHex: '#38BDF8', // sky-400
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/30',
  },
  {
    id: 'electricity',
    label: 'Energia Elétrica',
    shortLabel: 'Energia',
    iconName: 'Zap',
    typeLabel: 'Fixa',
    isFixedDefault: true,
    suggestions: ['Conta de Luz', 'Energia Solar', 'Taxa de Iluminação'],
    accentHex: '#FACC15', // yellow-400
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/30',
  },
  {
    id: 'water',
    label: 'Água e Saneamento',
    shortLabel: 'Água',
    iconName: 'Droplets',
    typeLabel: 'Fixa',
    isFixedDefault: true,
    suggestions: ['Conta de Água', 'Saneamento Básico', 'Água Mineral'],
    accentHex: '#22D3EE', // cyan-400
    bgClass: 'bg-cyan-500/15',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-400/30',
  },
  {
    id: 'internet',
    label: 'Internet / TV / Streaming',
    shortLabel: 'Internet',
    iconName: 'Wifi',
    typeLabel: 'Fixa',
    isFixedDefault: true,
    suggestions: ['Internet Fibra', 'Combo Streaming', 'Plano Celular'],
    accentHex: '#818CF8', // indigo-400
    bgClass: 'bg-indigo-500/15',
    textClass: 'text-indigo-300',
    borderClass: 'border-indigo-400/30',
  },
  {
    id: 'groceries',
    label: 'Supermercado / Feira',
    shortLabel: 'Mercado',
    iconName: 'ShoppingCart',
    typeLabel: 'Variável',
    isFixedDefault: false,
    suggestions: ['Compra do Mês', 'Feira e Hortifruti', 'Padaria e Açougue'],
    accentHex: '#34D399', // emerald-400
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/30',
  },
  {
    id: 'gas',
    label: 'Gás / Manutenção',
    shortLabel: 'Gás',
    iconName: 'Flame',
    typeLabel: 'Variável',
    isFixedDefault: false,
    suggestions: ['Conta de Gás', 'Botijão de Gás', 'Manutenção Doméstica'],
    accentHex: '#FB923C', // orange-400
    bgClass: 'bg-orange-500/15',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/30',
  },
  {
    id: 'condo',
    label: 'Condomínio / IPTU',
    shortLabel: 'Condomínio',
    iconName: 'Building2',
    typeLabel: 'Fixa',
    isFixedDefault: true,
    suggestions: ['Taxa de Condomínio', 'Parcela do IPTU', 'Taxa Extra'],
    accentHex: '#A78BFA', // violet-400
    bgClass: 'bg-violet-500/15',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-400/30',
  },
  {
    id: 'other',
    label: 'Outros / Lazer',
    shortLabel: 'Outros',
    iconName: 'Tag',
    typeLabel: 'Variável',
    isFixedDefault: false,
    suggestions: ['Lazer em Casa', 'Farmácia', 'Pet Shop'],
    accentHex: '#F472B6', // pink-400
    bgClass: 'bg-pink-500/15',
    textClass: 'text-pink-300',
    borderClass: 'border-pink-400/30',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id] || CATEGORY_MAP.other;
}
