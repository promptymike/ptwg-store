-- `fulfill_stripe_checkout_order` returns a column named `order_id`.
-- Inside PL/pgSQL that output variable made the column-list conflict target
-- below ambiguous, so every paid checkout rolled the whole transaction back.
--
-- Patch the already-defined function to use the named unique constraint. This
-- remains safe on a clean database because the function and constraint are
-- created by earlier migrations before this migration runs.
do $migration$
declare
  function_signature constant regprocedure :=
    'public.fulfill_stripe_checkout_order(uuid,text,text,integer,integer,text,text,text,text,integer,uuid,integer,text,text,text,text,text,text,text,timestamptz,text,jsonb,text,text)'::regprocedure;
  previous_definition text;
  fixed_definition text;
begin
  select pg_get_functiondef(function_signature)
  into previous_definition;

  fixed_definition := replace(
    previous_definition,
    'on conflict (order_id, product_id) do update',
    'on conflict on constraint order_items_order_id_product_id_key do update'
  );

  if fixed_definition = previous_definition then
    raise exception
      'Expected order_items conflict target was not found in fulfill_stripe_checkout_order';
  end if;

  execute fixed_definition;
end;
$migration$;
