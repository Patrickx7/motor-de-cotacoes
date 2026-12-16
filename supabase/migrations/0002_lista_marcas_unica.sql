-- Cada marca aparece uma vez por lista e categoria (o seed usa isso para
-- ligar os modelos às marcas).
alter table public.lista_marcas
  add constraint lista_marcas_unica unique (lista_id, categoria_id, marca);
