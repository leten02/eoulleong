-- 운영 대시보드: member counts, the newest sign-ups and this week's activity, for operators only.
-- Only nicknames leave the database; Kakao ids, workplace, gender and drop points never do.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_admin_stats;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE today timestamptz; week timestamptz;
BEGIN
 IF p_op<>'admin.stats' THEN RETURN eoulleong.request_before_admin_stats(p_subject,p_admin,p_test,p_op,p_data); END IF;
 IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 IF NOT p_admin THEN RAISE EXCEPTION 'FORBIDDEN:운영자만 볼 수 있어요.'; END IF;
 today:=date_trunc('day',now() AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul';
 week:=now()-interval '7 days';
 RETURN jsonb_build_object(
  'members',jsonb_build_object(
   'total',(SELECT count(*) FROM users WHERE is_test=p_test),
   'today',(SELECT count(*) FROM users WHERE is_test=p_test AND created_at>=today),
   'week',(SELECT count(*) FROM users WHERE is_test=p_test AND created_at>=week),
   'activeWeek',(SELECT count(*) FROM users WHERE is_test=p_test AND last_seen>=week)),
  'week',jsonb_build_object(
   'posts',(SELECT count(*) FROM posts WHERE is_test=p_test AND deleted_at IS NULL AND created_at>=week),
   'comments',(SELECT count(*) FROM post_comments c JOIN posts b ON b.id=c.post_id WHERE b.is_test=p_test AND c.deleted_at IS NULL AND c.created_at>=week),
   'meetings',(SELECT count(*) FROM gatherings g WHERE g.is_test=p_test AND g.created_at>=week AND NOT EXISTS(SELECT 1 FROM shared_orders o WHERE o.gathering_id=g.id)),
   'orders',(SELECT count(*) FROM gatherings g JOIN shared_orders o ON o.gathering_id=g.id WHERE g.is_test=p_test AND g.created_at>=week),
   'joins',(SELECT count(*) FROM participations p JOIN gatherings g ON g.id=p.gathering_id WHERE g.is_test=p_test AND p.status='active' AND p.created_at>=week AND p.user_id<>g.host_id)),
  'recent',COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'id',u.id,
    'name',COALESCE(NULLIF(btrim(u.last_persona->>'name'),''),'이름 없는 이웃'),
    'avatar',COALESCE(u.last_persona->>'avatar','grape'),
    'joinedAt',u.created_at,'lastSeen',u.last_seen,'verified',u.verification='verified') ORDER BY u.created_at DESC)
   FROM (SELECT * FROM users WHERE is_test=p_test ORDER BY created_at DESC LIMIT 30) u),'[]'::jsonb));
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_admin_stats(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
