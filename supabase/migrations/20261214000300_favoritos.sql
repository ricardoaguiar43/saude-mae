-- Favoritos da família (compartilhados entre os membros).
-- Consulta favorita: filtro "Mostrar apenas favoritos" e destaque na lista.
-- Médico favorito: aparece primeiro nas listas de médicos (único efeito).
alter table public.consultas add column favorito boolean not null default false;
alter table public.medicos add column favorito boolean not null default false;

comment on column public.consultas.favorito is 'Marcada como favorita: filtrável e destacada nas listas.';
comment on column public.medicos.favorito is 'Marcado como favorito: vem primeiro nas listas de médicos.';
