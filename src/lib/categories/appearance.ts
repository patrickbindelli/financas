import {
  Baby,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Coffee,
  CreditCard,
  Dumbbell,
  Ellipsis,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  type LucideIcon,
  Music,
  PartyPopper,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Repeat,
  Scissors,
  Shield,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sprout,
  Tag,
  Utensils,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";

/**
 * A Category's or a Reserve's colour and icon are keys from fixed sets. The
 * database checks the same keys (see the `categories_color_check`,
 * `categories_icon_check`, `reserves_color_check` and `reserves_icon_check`
 * constraints); the integration tests save every key here on both tables so
 * the lists can't drift.
 */

export const CATEGORY_COLORS = [
  "slate",
  "red",
  "orange",
  "amber",
  "yellow",
  "green",
  "teal",
  "cyan",
  "blue",
  "violet",
  "purple",
  "pink",
] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

/**
 * Tailwind classes per colour, written out in full so Tailwind finds them.
 * `chip`: tinted background with readable text. `text`: the colour as text
 * only, for quieter places. `swatch`: solid fill.
 */
export const COLOR_CLASSES: Record<CategoryColor, { chip: string; text: string; swatch: string }> = {
  slate: { chip: "bg-cat-slate/15 text-cat-slate", text: "text-cat-slate", swatch: "bg-cat-slate" },
  red: { chip: "bg-cat-red/15 text-cat-red", text: "text-cat-red", swatch: "bg-cat-red" },
  orange: { chip: "bg-cat-orange/15 text-cat-orange", text: "text-cat-orange", swatch: "bg-cat-orange" },
  amber: { chip: "bg-cat-amber/15 text-cat-amber", text: "text-cat-amber", swatch: "bg-cat-amber" },
  yellow: { chip: "bg-cat-yellow/15 text-cat-yellow", text: "text-cat-yellow", swatch: "bg-cat-yellow" },
  green: { chip: "bg-cat-green/15 text-cat-green", text: "text-cat-green", swatch: "bg-cat-green" },
  teal: { chip: "bg-cat-teal/15 text-cat-teal", text: "text-cat-teal", swatch: "bg-cat-teal" },
  cyan: { chip: "bg-cat-cyan/15 text-cat-cyan", text: "text-cat-cyan", swatch: "bg-cat-cyan" },
  blue: { chip: "bg-cat-blue/15 text-cat-blue", text: "text-cat-blue", swatch: "bg-cat-blue" },
  violet: { chip: "bg-cat-violet/15 text-cat-violet", text: "text-cat-violet", swatch: "bg-cat-violet" },
  purple: { chip: "bg-cat-purple/15 text-cat-purple", text: "text-cat-purple", swatch: "bg-cat-purple" },
  pink: { chip: "bg-cat-pink/15 text-cat-pink", text: "text-cat-pink", swatch: "bg-cat-pink" },
};

/** pt-BR names, for the colour picker's accessible labels. */
export const COLOR_LABELS: Record<CategoryColor, string> = {
  slate: "Cinza",
  red: "Vermelho",
  orange: "Laranja",
  amber: "Âmbar",
  yellow: "Amarelo",
  green: "Verde",
  teal: "Verde-azulado",
  cyan: "Ciano",
  blue: "Azul",
  violet: "Violeta",
  purple: "Roxo",
  pink: "Rosa",
};

export const CATEGORY_ICONS = {
  tag: Tag,
  house: House,
  zap: Zap,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  repeat: Repeat,
  shield: Shield,
  landmark: Landmark,
  "credit-card": CreditCard,
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  car: Car,
  bus: Bus,
  fuel: Fuel,
  plane: Plane,
  pill: Pill,
  "party-popper": PartyPopper,
  "gamepad-2": Gamepad2,
  film: Film,
  music: Music,
  coffee: Coffee,
  wrench: Wrench,
  wifi: Wifi,
  smartphone: Smartphone,
  shirt: Shirt,
  scissors: Scissors,
  dumbbell: Dumbbell,
  "book-open": BookOpen,
  baby: Baby,
  "paw-print": PawPrint,
  gift: Gift,
  sprout: Sprout,
  briefcase: Briefcase,
  "piggy-bank": PiggyBank,
  ellipsis: Ellipsis,
} as const satisfies Record<string, LucideIcon>;
export type CategoryIcon = keyof typeof CATEGORY_ICONS;
export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS) as CategoryIcon[];

/** pt-BR names, for the icon picker's accessible labels. */
export const ICON_LABELS: Record<CategoryIcon, string> = {
  tag: "Etiqueta",
  house: "Casa",
  zap: "Energia",
  "heart-pulse": "Saúde",
  "graduation-cap": "Formatura",
  repeat: "Recorrente",
  shield: "Escudo",
  landmark: "Governo",
  "credit-card": "Cartão",
  "shopping-cart": "Carrinho",
  utensils: "Talheres",
  car: "Carro",
  bus: "Ônibus",
  fuel: "Combustível",
  plane: "Avião",
  pill: "Remédio",
  "party-popper": "Festa",
  "gamepad-2": "Jogos",
  film: "Filme",
  music: "Música",
  coffee: "Café",
  wrench: "Ferramenta",
  wifi: "Internet",
  smartphone: "Celular",
  shirt: "Roupa",
  scissors: "Tesoura",
  dumbbell: "Academia",
  "book-open": "Livro",
  baby: "Bebê",
  "paw-print": "Pata",
  gift: "Presente",
  sprout: "Planta",
  briefcase: "Trabalho",
  "piggy-bank": "Cofrinho",
  ellipsis: "Outros",
};

export type Appearance = { color: CategoryColor; icon: CategoryIcon };

/** What a Category gets when it has no default namesake. */
export const NEUTRAL_APPEARANCE: Appearance = { color: "slate", icon: "tag" };

/** The Card bill Category's, whatever it is called. */
export const CARD_BILL_APPEARANCE: Appearance = { color: "pink", icon: "credit-card" };

/** The default Categories', by name. The migration sets the same values. */
export const DEFAULT_APPEARANCE: Record<string, Appearance> = {
  Moradia: { color: "blue", icon: "house" },
  "Contas da casa": { color: "amber", icon: "zap" },
  Saúde: { color: "red", icon: "heart-pulse" },
  Educação: { color: "violet", icon: "graduation-cap" },
  Assinaturas: { color: "purple", icon: "repeat" },
  Seguros: { color: "cyan", icon: "shield" },
  "Impostos e taxas": { color: "slate", icon: "landmark" },
  "Cartão de crédito": CARD_BILL_APPEARANCE,
  Mercado: { color: "green", icon: "shopping-cart" },
  "Alimentação fora": { color: "orange", icon: "utensils" },
  Transporte: { color: "teal", icon: "car" },
  Farmácia: { color: "red", icon: "pill" },
  Lazer: { color: "yellow", icon: "party-popper" },
  "Casa e manutenção": { color: "amber", icon: "wrench" },
  Outros: { color: "slate", icon: "ellipsis" },
};
