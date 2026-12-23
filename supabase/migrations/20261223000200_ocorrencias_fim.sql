-- Ocorrências: data de fim, para internações (a saída) e outras que duram mais de um dia.
alter table public.ocorrencias
  add column fim date,
  add constraint ocorrencias_fim_ck check (fim is null or fim >= data);

comment on column public.ocorrencias.fim is 'Último dia, quando durou mais de um: na internação, a alta.';
