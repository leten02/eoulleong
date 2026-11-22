-- The post detail (board.thread) carries the same 'proposal' tag as the feed, so a 모임 제안 reads the same in both.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_thread_proposal;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; plan eoulleong.post_plans;
BEGIN
 response:=eoulleong.request_before_thread_proposal(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='board.thread' AND jsonb_typeof(response->'post')='object' THEN
  SELECT * INTO plan FROM eoulleong.post_plans WHERE post_id=(response->'post'->>'id')::uuid;
  IF plan.post_id IS NOT NULL THEN
   response:=jsonb_set(response,'{post,proposal}',jsonb_build_object('activity',plan.activity,'status',plan.status));
  END IF;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_thread_proposal(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
