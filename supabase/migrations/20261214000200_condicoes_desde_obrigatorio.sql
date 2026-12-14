-- Toda condição tem data ("desde"), mesmo aproximada. Aplicar depois de preencher as que faltam.
alter table public.condicoes alter column desde set not null;
