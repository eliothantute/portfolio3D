-- Karma — rendre lisibles les traces écrites laissées À PARTIR DE MAINTENANT
-- À exécuter une fois dans Supabase › SQL Editor › New query › Run (après karma_words.sql).
--
-- Les mots laissés avant ce changement l'ont été avec la promesse « seul l'artiste les lira » :
-- ils restent privés (shared = false). Les nouveaux, écrits en sachant qu'ils seront lus, sont
-- publics (shared = true) : on les lit en cliquant sur l'étoile de leur auteur.

alter table public.karma_word_messages add column if not exists shared boolean not null default false;

-- Les nouvelles traces écrites sont publiques
create or replace function public.karma_leave_word(
  p_id uuid, p_visitor uuid, p_name text, p_message text, p_x real, p_y real, p_z real
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
  clean_message text := btrim(p_message);
begin
  if exists (select 1 from public.karma_words where visitor = p_visitor) then
    return 'exists';
  end if;
  if clean_name = '' or char_length(clean_name) > 24 or clean_name ~* '(https?://|www\.|\.(com|fr|net|org|io)\b)' then
    raise exception 'karma: invalid name';
  end if;
  if clean_message = '' or char_length(clean_message) > 280 then
    raise exception 'karma: invalid message';
  end if;
  insert into public.karma_words (id, visitor, name, x, y, z)
    values (p_id, p_visitor, clean_name, p_x, p_y, p_z);
  insert into public.karma_word_messages (word_id, message, shared) values (p_id, clean_message, true);
  return 'ok';
exception when unique_violation then
  return 'exists';
end;
$$;

-- Lire les mots d'une étoile (seulement s'ils sont publics ; sinon : rien)
create or replace function public.karma_word_message(p_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select message from public.karma_word_messages where word_id = p_id and shared;
$$;

revoke all on function public.karma_word_message(uuid) from public;
grant execute on function public.karma_word_message(uuid) to anon, authenticated;
