-- A "date later" group order gets its real date from the host (order.schedule), and the driver's view of a
-- passenger's drop pin ends 8 hours after the gathering even if arrival was never confirmed.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_order_schedule;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; gid uuid; uid uuid; g eoulleong.gatherings; o eoulleong.shared_orders; s timestamptz; e timestamptz;
BEGIN
 IF p_op='order.schedule' THEN
  PERFORM eoulleong.request_before_order_schedule(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT id INTO uid FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  gid:=(p_data->>'gatheringId')::uuid; s:=(p_data->>'startsAt')::timestamptz; e:=(p_data->>'endsAt')::timestamptz;
  SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test FOR UPDATE;
  SELECT * INTO o FROM eoulleong.shared_orders WHERE gathering_id=gid;
  IF g.id IS NULL OR o.gathering_id IS NULL OR g.status<>'open' THEN RAISE EXCEPTION '모집을 찾을 수 없거나 취소됐어요.'; END IF;
  IF g.host_id<>uid AND NOT p_admin THEN RAISE EXCEPTION 'FORBIDDEN:제안한 사람만 날짜를 정할 수 있어요.'; END IF;
  IF s<now()+interval '1 hour' OR e<=s OR e>s+interval '12 hours' THEN RAISE EXCEPTION '받는 날짜와 시간을 다시 확인해 주세요.'; END IF;
  UPDATE eoulleong.gatherings SET starts_at=s,ends_at=e,return_times=ARRAY[to_char(e AT TIME ZONE 'Asia/Seoul','HH24:MI')] WHERE id=gid;
  UPDATE eoulleong.shared_orders SET schedule_tbd=false,deadline=LEAST(deadline,s-interval '1 hour') WHERE gathering_id=gid;
  INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail) VALUES(uid,'order.schedule',gid,jsonb_build_object('startsAt',s));
  RETURN jsonb_build_object('ok',true);
 END IF;
 response:=eoulleong.request_before_order_schedule(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='snapshot' AND jsonb_typeof(response->'proposals')='array'
  AND EXISTS(SELECT 1 FROM eoulleong.gatherings WHERE id=(p_data->>'gatheringId')::uuid AND now()>ends_at+interval '8 hours') THEN
  RETURN jsonb_set(response,'{proposals}',COALESCE((SELECT jsonb_agg(item-'peerDrop' ORDER BY position) FROM jsonb_array_elements(response->'proposals') WITH ORDINALITY AS rows(item,position)),'[]'::jsonb));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_order_schedule(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
