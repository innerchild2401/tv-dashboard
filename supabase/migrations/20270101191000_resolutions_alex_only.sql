-- Tighten resolution text to 26 characters and keep only Alex sample rows.
-- Andreea and Zian appear on Acasă after Panou writes their resolutions via MCP.

alter table public.resolutions drop constraint if exists resolutions_text_len;
alter table public.resolutions
  add constraint resolutions_text_len check (char_length(text) between 1 and 26);

update public.resolutions
set deleted_at = now(), updated_at = now()
where deleted_at is null
  and (
    external_id like 'res-sample-andreea-%'
    or external_id like 'res-sample-zian-%'
  );
