ALTER TABLE public.eoulleong_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.eoulleong_migrations FROM PUBLIC,anon,authenticated;
