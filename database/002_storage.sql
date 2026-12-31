-- Private bucket: ஒவ்வொருவரும் தன் folder-ஐ (user id) மட்டும் அணுகலாம்
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents','documents', false, 26214400,
  array['application/pdf','text/plain','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy own_files on storage.objects for all to authenticated
using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
