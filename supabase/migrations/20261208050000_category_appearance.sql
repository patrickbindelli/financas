-- Every Category has a colour and an icon, picked from fixed sets. The same
-- keys are listed in src/lib/categories/appearance.ts; the integration tests
-- save every one of them so the lists can't drift.

alter table public.categories
  add column color text not null default 'slate'
    constraint categories_color_check check (color in ('slate', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'cyan', 'blue', 'violet', 'purple', 'pink')),
  add column icon text not null default 'tag'
    constraint categories_icon_check check (icon in (
      'tag', 'house', 'zap', 'heart-pulse', 'graduation-cap', 'repeat', 'shield', 'landmark', 'credit-card', 'shopping-cart', 'utensils', 'car', 'bus', 'fuel', 'plane', 'pill', 'party-popper', 'gamepad-2', 'film', 'music', 'coffee', 'wrench', 'wifi', 'smartphone', 'shirt', 'scissors', 'dumbbell', 'book-open', 'baby', 'paw-print', 'gift', 'sprout', 'briefcase', 'piggy-bank', 'ellipsis'
    ));

-- The default Categories, and any Category named like one, get the default's
-- colour and icon. Everything else keeps the neutral 'slate' and 'tag'.
update public.categories c
set color = d.color, icon = d.icon
from (values
  ('Moradia', 'blue', 'house'),
  ('Contas da casa', 'amber', 'zap'),
  ('Saúde', 'red', 'heart-pulse'),
  ('Educação', 'violet', 'graduation-cap'),
  ('Assinaturas', 'purple', 'repeat'),
  ('Seguros', 'cyan', 'shield'),
  ('Impostos e taxas', 'slate', 'landmark'),
  ('Mercado', 'green', 'shopping-cart'),
  ('Alimentação fora', 'orange', 'utensils'),
  ('Transporte', 'teal', 'car'),
  ('Farmácia', 'red', 'pill'),
  ('Lazer', 'yellow', 'party-popper'),
  ('Casa e manutenção', 'amber', 'wrench'),
  ('Outros', 'slate', 'ellipsis')
) as d (name, color, icon)
where lower(c.name) = lower(d.name);

-- The Card bill Category, whatever it is called.
update public.categories set color = 'pink', icon = 'credit-card' where is_card_bill;
