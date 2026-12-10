-- The default Categories every installation starts with, each with its colour
-- and icon. Partners can rename, re-kind and archive them later (except the
-- Card bill Category's protections). The same colours and icons are listed in
-- src/lib/categories/appearance.ts.
insert into public.categories (name, kind, is_card_bill, color, icon) values
  ('Moradia', 'fixed', false, 'blue', 'house'),
  ('Contas da casa', 'fixed', false, 'amber', 'zap'),
  ('Saúde', 'fixed', false, 'red', 'heart-pulse'),
  ('Educação', 'fixed', false, 'violet', 'graduation-cap'),
  ('Assinaturas', 'fixed', false, 'purple', 'repeat'),
  ('Seguros', 'fixed', false, 'cyan', 'shield'),
  ('Impostos e taxas', 'fixed', false, 'slate', 'landmark'),
  ('Cartão de crédito', 'variable', true, 'pink', 'credit-card'),
  ('Mercado', 'variable', false, 'green', 'shopping-cart'),
  ('Alimentação fora', 'variable', false, 'orange', 'utensils'),
  ('Transporte', 'variable', false, 'teal', 'car'),
  ('Farmácia', 'variable', false, 'red', 'pill'),
  ('Lazer', 'variable', false, 'yellow', 'party-popper'),
  ('Casa e manutenção', 'variable', false, 'amber', 'wrench'),
  ('Outros', 'variable', false, 'slate', 'ellipsis');
