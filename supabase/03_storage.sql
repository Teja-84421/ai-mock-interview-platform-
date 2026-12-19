-- Private resume bucket (3 of 3). No storage.objects policies are created for anon/authenticated,
-- so files are reachable only through the backend (service role). The bucket is never public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880,
        array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;
