-- Meetings and group orders that were cancelled stay in 내 어울렁 → 지난 as "취소됨" (90 days),
-- so people who joined can see why it disappeared from 다가오는.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_cancelled_past;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; extra jsonb;
BEGIN
 response:=eoulleong.request_before_cancelled_past(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='bootstrap' AND response ? 'mine' THEN
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NOT NULL THEN
   SELECT jsonb_agg(eoulleong.gathering_json(g)||jsonb_build_object('order',eoulleong.shared_order_json(g.id,actor.id)) ORDER BY g.starts_at DESC) INTO extra
   FROM eoulleong.gatherings g
   WHERE g.status='cancelled' AND g.is_test=p_test AND g.ends_at>now()-interval '90 days'
    AND EXISTS(SELECT 1 FROM eoulleong.participations p WHERE p.gathering_id=g.id AND p.user_id=actor.id);
   IF extra IS NOT NULL THEN response:=jsonb_set(response,'{mine}',(response->'mine')||extra); END IF;
  END IF;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_cancelled_past(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
