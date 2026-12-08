-- The default Categories every installation starts with. Partners can rename,
-- re-kind and archive them later (except the Card bill Category's protections).
insert into public.categories (name, kind, is_card_bill) values
  ('Moradia', 'fixed', false),
  ('Contas da casa', 'fixed', false),
  ('Saúde', 'fixed', false),
  ('Educação', 'fixed', false),
  ('Assinaturas', 'fixed', false),
  ('Seguros', 'fixed', false),
  ('Impostos e taxas', 'fixed', false),
  ('Cartão de crédito', 'variable', true),
  ('Mercado', 'variable', false),
  ('Alimentação fora', 'variable', false),
  ('Transporte', 'variable', false),
  ('Farmácia', 'variable', false),
  ('Lazer', 'variable', false),
  ('Casa e manutenção', 'variable', false),
  ('Outros', 'variable', false);
