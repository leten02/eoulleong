-- 관리자 사용자 추세: 일별 방문자·가입·모임 참여·새 글·새 모임. 합계만 돌려준다.
-- 방문자는 로그인한 사람이 그날 한 번이라도 요청하면 하루 1행(active_days). 지금까지는 이런 기록이 없었으므로
-- 과거는 가입일과 마지막 접속일로만 채운다(그 사이 방문은 빠진다).
CREATE TABLE IF NOT EXISTS eoulleong.active_days(
 user_id uuid NOT NULL REFERENCES eoulleong.users ON DELETE CASCADE,
 day date NOT NULL,
 PRIMARY KEY(user_id,day));
ALTER TABLE eoulleong.active_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eoulleong.active_days FROM PUBLIC;
INSERT INTO eoulleong.active_days(user_id,day)
 SELECT id,(created_at AT TIME ZONE 'Asia/Seoul')::date FROM eoulleong.users
 UNION SELECT id,(last_seen AT TIME ZONE 'Asia/Seoul')::date FROM eoulleong.users
 ON CONFLICT DO NOTHING;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_trends;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; me eoulleong.users; n int; today date:=(now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
 IF p_op='admin.trends' THEN
  -- Reuse the admin gate of an existing admin read.
  PERFORM eoulleong.request_before_trends(p_subject,p_admin,p_test,'admin.recent','{}');
  n:=(p_data->>'days')::int;
  RETURN jsonb_build_object('since',(SELECT min(day) FROM eoulleong.active_days a JOIN eoulleong.users u ON u.id=a.user_id WHERE u.is_test=p_test),
   'days',(SELECT jsonb_agg(jsonb_build_object('day',d,
    'visitors',(SELECT count(*) FROM eoulleong.active_days a JOIN eoulleong.users u ON u.id=a.user_id WHERE a.day=d AND u.is_test=p_test),
    'signups',(SELECT count(*) FROM eoulleong.users WHERE is_test=p_test AND (created_at AT TIME ZONE 'Asia/Seoul')::date=d),
    'joins',(SELECT count(*) FROM eoulleong.participations pa JOIN eoulleong.gatherings g ON g.id=pa.gathering_id
      WHERE g.is_test=p_test AND NOT g.is_example AND (pa.created_at AT TIME ZONE 'Asia/Seoul')::date=d),
    'posts',(SELECT count(*) FROM eoulleong.posts WHERE is_test=p_test AND deleted_at IS NULL AND (created_at AT TIME ZONE 'Asia/Seoul')::date=d),
    'meetings',(SELECT count(*) FROM eoulleong.gatherings WHERE is_test=p_test AND NOT is_example AND (created_at AT TIME ZONE 'Asia/Seoul')::date=d))
    ORDER BY d) FROM generate_series(today-(2*n-1),today,interval '1 day') AS s(d0), LATERAL (SELECT s.d0::date AS d) x));
 END IF;
 response:=eoulleong.request_before_trends(p_subject,p_admin,p_test,p_op,p_data);
 IF p_subject IS NOT NULL THEN
  SELECT * INTO me FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF me.id IS NOT NULL THEN
   INSERT INTO eoulleong.active_days(user_id,day) VALUES(me.id,today) ON CONFLICT DO NOTHING;
  END IF;
 END IF;
 IF p_op='admin.members' AND jsonb_typeof(response)='object' THEN
  response:=jsonb_build_object(
   'admins',COALESCE((SELECT jsonb_agg(item||jsonb_build_object('createdAt',u.created_at) ORDER BY position)
     FROM jsonb_array_elements(response->'admins') WITH ORDINALITY AS r(item,position) JOIN eoulleong.users u ON u.id=(item->>'id')::uuid),'[]'::jsonb),
   'results',COALESCE((SELECT jsonb_agg(item||jsonb_build_object('createdAt',u.created_at) ORDER BY position)
     FROM jsonb_array_elements(response->'results') WITH ORDINALITY AS r(item,position) JOIN eoulleong.users u ON u.id=(item->>'id')::uuid),'[]'::jsonb));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_trends(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
