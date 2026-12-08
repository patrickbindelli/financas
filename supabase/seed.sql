-- Local development and test users only. Never run against production.
-- Password for all three: senha-de-teste
do $$
declare
  seed record;
begin
  for seed in
    select * from (values
      ('00000000-0000-4000-8000-00000000000a'::uuid, 'ana@financas.test'),
      ('00000000-0000-4000-8000-00000000000b'::uuid, 'bruno@financas.test'),
      ('00000000-0000-4000-8000-0000000000ff'::uuid, 'estranho@financas.test')
    ) as t (id, email)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', seed.id, 'authenticated',
      'authenticated', seed.email,
      extensions.crypt('senha-de-teste', extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}', '{}',
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), seed.id, seed.id::text,
      jsonb_build_object('sub', seed.id::text, 'email', seed.email),
      'email', now(), now(), now()
    );
  end loop;
end $$;

-- Ana and Bruno are the Partners. "estranho" has an account but is not a
-- Partner, to prove that having an account is not enough.
insert into public.partners (user_id, display_name, avatar_color) values
  ('00000000-0000-4000-8000-00000000000a', 'Ana', 'teal'),
  ('00000000-0000-4000-8000-00000000000b', 'Bruno', 'amber');
