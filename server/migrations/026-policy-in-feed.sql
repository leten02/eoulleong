-- 전체 피드에 청년 정책도 다른 글처럼 최신순으로 섞어 보여 준다 (위쪽 고정 줄 대신).
-- The feed query from 008 sits in an inner layer of the request chain (renamed by later wrappers),
-- so find that layer by its source and swap the category filter in place.
DO $do$
DECLARE fn regprocedure; def text; patched text;
BEGIN
 SELECT p.oid::regprocedure INTO STRICT fn FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='eoulleong' AND p.prosrc LIKE $q$%b.category IN ('story','wish'))%$q$;
 def:=pg_get_functiondef(fn);
 patched:=replace(def,$q$b.category IN ('story','wish'))$q$,$q$b.category IN ('story','wish','policy'))$q$);
 IF patched=def THEN RAISE EXCEPTION 'board.feed category filter not found'; END IF;
 EXECUTE patched;
END
$do$;
