-- 의견 보내기: 로그인하지 않아도 /feedback 링크 하나로 제안·불편·좋았던 점을 남기고, 운영자가 관리 화면에서 모아 본다.
-- 로그인한 사람은 계정과 함께 저장(시간당 5건), 로그인하지 않은 의견은 전체 시간당 30건까지만 받는다.
-- 함께: 사용자 추세의 방문자 합계는 날짜별 수를 더해 같은 사람이 여러 번 잡혔다. 기간 중 순 방문자(다른 사람 수)를 함께 돌려준다.
CREATE TABLE IF NOT EXISTS eoulleong.feedback(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid REFERENCES eoulleong.users ON DELETE SET NULL,
 kind text NOT NULL CHECK(kind IN ('idea','problem','good')),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 1000),
 contact text NOT NULL DEFAULT '' CHECK(length(contact)<=100),
 page text NOT NULL DEFAULT '' CHECK(length(page)<=60),
 is_test boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS feedback_recent ON eoulleong.feedback(is_test,created_at DESC);
ALTER TABLE eoulleong.feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eoulleong.feedback FROM PUBLIC;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_feedback;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE me eoulleong.users; response jsonb; n int; today date:=(now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
 IF p_op='admin.trends' THEN
  response:=eoulleong.request_before_feedback(p_subject,p_admin,p_test,p_op,p_data);
  n:=(p_data->>'days')::int;
  RETURN response||jsonb_build_object('uniqueVisitors',jsonb_build_object(
   'now',(SELECT count(DISTINCT a.user_id) FROM eoulleong.active_days a JOIN eoulleong.users u ON u.id=a.user_id
     WHERE u.is_test=p_test AND a.day>today-n),
   'before',(SELECT count(DISTINCT a.user_id) FROM eoulleong.active_days a JOIN eoulleong.users u ON u.id=a.user_id
     WHERE u.is_test=p_test AND a.day>today-2*n AND a.day<=today-n)));
 END IF;
 IF p_op='feedback.send' THEN
  IF p_subject IS NOT NULL THEN
   PERFORM eoulleong.request_before_feedback(p_subject,p_admin,p_test,'bootstrap','{}');
   SELECT * INTO me FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
   PERFORM eoulleong.bump_rate(me.id,'feedback.send',5,'hour');
  ELSIF (SELECT count(*) FROM eoulleong.feedback WHERE user_id IS NULL AND is_test=p_test
         AND created_at>now()-interval '1 hour')>=30 THEN
   RAISE EXCEPTION 'RATE:잠시 후 다시 시도해 주세요.';
  END IF;
  INSERT INTO eoulleong.feedback(user_id,kind,body,contact,page,is_test)
   VALUES(me.id,p_data->>'kind',btrim(p_data->>'body'),btrim(COALESCE(p_data->>'contact','')),COALESCE(p_data->>'page',''),p_test);
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='admin.feedback' THEN
  -- Reuse the admin gate (env admins and granted admins) of an existing admin read.
  PERFORM eoulleong.request_before_feedback(p_subject,p_admin,p_test,'admin.recent','{}');
  RETURN jsonb_build_object('items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'kind',f.kind,'body',f.body,
    'contact',f.contact,'page',f.page,'author',u.display_name,'signedIn',f.user_id IS NOT NULL,'createdAt',f.created_at)
    ORDER BY f.created_at DESC)
   FROM (SELECT * FROM eoulleong.feedback WHERE is_test=p_test ORDER BY created_at DESC LIMIT 100) f
   LEFT JOIN eoulleong.users u ON u.id=f.user_id),'[]'::jsonb));
 END IF;
 RETURN eoulleong.request_before_feedback(p_subject,p_admin,p_test,p_op,p_data);
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_feedback(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
