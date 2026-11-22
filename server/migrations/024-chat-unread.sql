-- 대기실 대화방: each participant's last-read time, so 내 어울렁/홈 can show unread counts like a messenger.
ALTER TABLE eoulleong.participations ADD COLUMN IF NOT EXISTS chat_read_at timestamptz;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.chat_unread(gid uuid,uid uuid) RETURNS integer LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT count(*)::int FROM eoulleong.messages m
  JOIN eoulleong.participations me ON me.gathering_id=gid AND me.user_id=uid AND me.status='active'
  JOIN eoulleong.participations s ON s.id=m.sender_id
 WHERE m.gathering_id=gid AND m.deleted_at IS NULL AND m.sender_id<>me.id
  AND m.created_at>COALESCE(me.chat_read_at,me.created_at)
  AND NOT EXISTS(SELECT 1 FROM eoulleong.blocks b WHERE b.blocker_id=uid AND b.blocked_id=s.user_id);
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_chat_unread;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; gid uuid;
BEGIN
 IF p_op='chat.read' THEN
  PERFORM eoulleong.request_before_chat_unread(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  gid:=(p_data->>'gatheringId')::uuid;
  UPDATE eoulleong.participations SET chat_read_at=clock_timestamp() WHERE gathering_id=gid AND user_id=actor.id AND status='active';
  RETURN jsonb_build_object('ok',true);
 END IF;
 response:=eoulleong.request_before_chat_unread(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op IN ('bootstrap','snapshot') THEN
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NOT NULL AND p_op='bootstrap' AND jsonb_typeof(response->'mine')='array' THEN
   response:=jsonb_set(response,'{mine}',COALESCE((SELECT jsonb_agg(e||jsonb_build_object('unread',eoulleong.chat_unread((e->>'id')::uuid,actor.id)) ORDER BY pos) FROM jsonb_array_elements(response->'mine') WITH ORDINALITY AS t(e,pos)),'[]'::jsonb));
  END IF;
  IF actor.id IS NOT NULL AND p_op='snapshot' AND response ? 'me' THEN
   response:=jsonb_set(response,'{me,chatReadAt}',COALESCE((SELECT to_jsonb(COALESCE(chat_read_at,created_at)) FROM eoulleong.participations WHERE gathering_id=(p_data->>'gatheringId')::uuid AND user_id=actor.id),'null'::jsonb));
  END IF;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_chat_unread(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb),eoulleong.chat_unread(uuid,uuid) FROM PUBLIC,anon,authenticated;
