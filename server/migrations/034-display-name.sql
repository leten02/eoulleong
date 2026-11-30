-- 첫 로그인 때 받는 "어울렁에서 쓸 이름". 모임 참여 때 기본 이름으로 채우고, 모임마다 별명으로 바꿀 수 있다.
-- 다른 사람에게는 그 사람이 모임에서 고른 이름(또는 별명)만 보이며, 계정 이름 자체는 본인에게만 돌려준다.
ALTER TABLE eoulleong.users ADD COLUMN IF NOT EXISTS display_name text
 CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 12);
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_name;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb;
BEGIN
 IF p_op='profile.name' THEN
  IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  PERFORM eoulleong.request_before_name(p_subject,p_admin,p_test,'bootstrap','{}');
  UPDATE eoulleong.users SET display_name=btrim(p_data->>'name')
   WHERE subject=p_subject AND is_test=p_test RETURNING * INTO actor;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  RETURN jsonb_build_object('displayName',actor.display_name);
 END IF;
 response:=eoulleong.request_before_name(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='bootstrap' AND jsonb_typeof(response->'me')='object' THEN
  response:=jsonb_set(response,'{me,displayName}',COALESCE((SELECT to_jsonb(display_name) FROM eoulleong.users WHERE id=(response->'me'->>'id')::uuid),'null'::jsonb));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_name(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
