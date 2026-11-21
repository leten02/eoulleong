-- Notifications: an in-app inbox plus web push. Rows are written by the request wrapper when something happens
-- that another person should know about; the API server pushes new rows to that person's devices.
CREATE TABLE eoulleong.notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES eoulleong.users,
 kind text NOT NULL CHECK(length(kind) BETWEEN 2 AND 40), title text NOT NULL CHECK(length(title) BETWEEN 1 AND 80),
 body text NOT NULL DEFAULT '' CHECK(length(body)<=160), link text NOT NULL DEFAULT '' CHECK(length(link)<=120),
 gathering_id uuid REFERENCES eoulleong.gatherings, dedupe text UNIQUE, is_test boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz, pushed_at timestamptz
);
-- migrate-breakpoint
CREATE INDEX notifications_inbox ON eoulleong.notifications(user_id,created_at DESC);
-- migrate-breakpoint
CREATE INDEX notifications_unpushed ON eoulleong.notifications(created_at) WHERE pushed_at IS NULL;
-- migrate-breakpoint
CREATE TABLE eoulleong.push_subscriptions (
 endpoint text PRIMARY KEY CHECK(length(endpoint) BETWEEN 20 AND 600), user_id uuid NOT NULL REFERENCES eoulleong.users,
 p256dh text NOT NULL CHECK(length(p256dh) BETWEEN 20 AND 200), auth text NOT NULL CHECK(length(auth) BETWEEN 8 AND 100),
 created_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE INDEX push_subscriptions_by_user ON eoulleong.push_subscriptions(user_id);
-- migrate-breakpoint
ALTER TABLE eoulleong.notifications ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
ALTER TABLE eoulleong.push_subscriptions ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.notifications,eoulleong.push_subscriptions FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.notify(uid uuid,p_kind text,p_title text,p_body text,p_link text,gid uuid,p_dedupe text DEFAULT NULL) RETURNS void
LANGUAGE sql SET search_path=pg_catalog,eoulleong AS $fn$
 INSERT INTO eoulleong.notifications(user_id,kind,title,body,link,gathering_id,dedupe,is_test)
 SELECT uid,p_kind,left(p_title,80),left(COALESCE(p_body,''),160),COALESCE(p_link,''),gid,p_dedupe,u.is_test FROM eoulleong.users u WHERE u.id=uid
 ON CONFLICT(dedupe) DO NOTHING;
$fn$;
-- migrate-breakpoint
-- Morning-of reminders for everyone in a meeting that starts today (Korean time). Safe to run repeatedly.
CREATE FUNCTION eoulleong.today_reminders(only_user uuid DEFAULT NULL) RETURNS integer LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE n integer;
BEGIN
 INSERT INTO eoulleong.notifications(user_id,kind,title,body,link,gathering_id,dedupe,is_test)
 SELECT p.user_id,'today','오늘 '||to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI')||' 어울렁이 있어요',left(g.title||' · '||g.place,160),'#room/'||g.id,g.id,'today:'||g.id||':'||p.user_id,g.is_test
 FROM eoulleong.gatherings g JOIN eoulleong.participations p ON p.gathering_id=g.id AND p.status='active'
 LEFT JOIN eoulleong.shared_orders o ON o.gathering_id=g.id
 WHERE g.status='open' AND NOT g.is_example AND COALESCE(o.schedule_tbd,false)=false AND g.starts_at>now()
  AND (g.starts_at AT TIME ZONE 'Asia/Seoul')::date=(now() AT TIME ZONE 'Asia/Seoul')::date AND (only_user IS NULL OR p.user_id=only_user)
 ON CONFLICT(dedupe) DO NOTHING;
 GET DIAGNOSTICS n=ROW_COUNT;RETURN n;
END;
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_notifications;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; g eoulleong.gatherings; gid uuid:=(p_data->>'gatheringId')::uuid; who text; peer uuid; members uuid[]; q eoulleong.gathering_questions; x uuid;
BEGIN
 IF p_op IN ('notify.list','notify.read','push.subscribe','push.unsubscribe') THEN
  PERFORM eoulleong.request_before_notifications(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  IF p_op='notify.list' THEN
   RETURN jsonb_build_object('items',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'title',n.title,'body',n.body,'link',n.link,'createdAt',n.created_at,'read',n.read_at IS NOT NULL) ORDER BY n.created_at DESC)
    FROM (SELECT * FROM eoulleong.notifications WHERE user_id=actor.id ORDER BY created_at DESC LIMIT 50) n),'[]'::jsonb));
  ELSIF p_op='notify.read' THEN
   UPDATE eoulleong.notifications SET read_at=now() WHERE user_id=actor.id AND read_at IS NULL;
  ELSIF p_op='push.subscribe' THEN
   PERFORM eoulleong.bump_rate(actor.id,'push',20,'hour');
   INSERT INTO eoulleong.push_subscriptions(endpoint,user_id,p256dh,auth) VALUES(p_data->>'endpoint',actor.id,p_data->>'p256dh',p_data->>'auth')
    ON CONFLICT(endpoint) DO UPDATE SET user_id=EXCLUDED.user_id,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,created_at=now();
  ELSE
   DELETE FROM eoulleong.push_subscriptions WHERE endpoint=p_data->>'endpoint' AND user_id=actor.id;
  END IF;
  RETURN jsonb_build_object('ok',true);
 END IF;
 -- Who gets told about a cancellation has to be read before the participations are cancelled.
 IF p_op='event.cancel' THEN
  SELECT array_agg(user_id) INTO members FROM eoulleong.participations p JOIN eoulleong.gatherings gg ON gg.id=p.gathering_id
   WHERE p.gathering_id=gid AND p.status='active' AND p.user_id<>gg.host_id;
 END IF;
 response:=eoulleong.request_before_notifications(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op NOT IN ('bootstrap','event.join','order.reserve','question.ask','question.answer','proposal.create','proposal.respond','order.schedule','order.confirm','event.cancel') THEN RETURN response; END IF;
 SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
 IF p_op='bootstrap' THEN
  IF actor.id IS NULL OR jsonb_typeof(response->'me')<>'object' THEN RETURN response; END IF;
  PERFORM eoulleong.today_reminders(actor.id);
  RETURN jsonb_set(response,'{me,unread}',to_jsonb((SELECT count(*) FROM eoulleong.notifications WHERE user_id=actor.id AND read_at IS NULL)));
 END IF;
 IF p_op='question.answer' THEN
  SELECT * INTO q FROM eoulleong.gathering_questions WHERE id=(p_data->>'questionId')::uuid;
  IF q.author_id<>actor.id THEN PERFORM eoulleong.notify(q.author_id,'answer','모임지기가 질문에 답했어요',left(p_data->>'body',160),'#meet/'||q.gathering_id,q.gathering_id,NULL); END IF;
  RETURN response;
 END IF;
 SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid;
 IF g.id IS NULL THEN RETURN response; END IF;
 SELECT alias INTO who FROM eoulleong.participations WHERE gathering_id=g.id AND user_id=actor.id ORDER BY created_at DESC LIMIT 1;
 IF p_op='event.join' AND g.host_id<>actor.id THEN
  PERFORM eoulleong.notify(g.host_id,'join',COALESCE(who,'이웃')||' 님이 참여했어요',g.title,'#room/'||g.id,g.id,'join:'||g.id||':'||actor.id);
 ELSIF p_op='order.reserve' AND g.host_id<>actor.id THEN
  PERFORM eoulleong.notify(g.host_id,'reserve',COALESCE(who,'이웃')||' 님이 함께 주문에 신청했어요',g.title,'#room/'||g.id,g.id,'reserve:'||g.id||':'||actor.id);
 ELSIF p_op='question.ask' AND g.host_id<>actor.id THEN
  PERFORM eoulleong.notify(g.host_id,'question','새 질문이 왔어요',left(p_data->>'body',160),'#room/'||g.id,g.id,NULL);
 ELSIF p_op='proposal.create' THEN
  SELECT user_id INTO peer FROM eoulleong.participations WHERE id=(p_data->>'peerId')::uuid;
  IF peer IS NOT NULL THEN PERFORM eoulleong.notify(peer,'ride','함께 귀가 제안이 왔어요',COALESCE(who,'이웃')||' 님 · '||g.title,'#ride/'||g.id,g.id,'ride:'||(response->>'id')); END IF;
 ELSIF p_op='proposal.respond' AND response->>'status'='accepted' THEN
  FOR x IN SELECT p.user_id FROM eoulleong.return_proposals r JOIN eoulleong.participations p ON p.id IN (r.driver_id,r.passenger_id) WHERE r.id=(p_data->>'proposalId')::uuid LOOP
   PERFORM eoulleong.notify(x,'ride-ok','함께 귀가가 연결됐어요',g.title,'#ride/'||g.id,g.id,'ride-ok:'||(p_data->>'proposalId')||':'||x);
  END LOOP;
 ELSIF p_op IN ('order.schedule','order.confirm') THEN
  FOR x IN SELECT user_id FROM eoulleong.shared_order_reservations WHERE gathering_id=g.id AND user_id<>actor.id LOOP
   PERFORM eoulleong.notify(x,p_op,CASE WHEN p_op='order.schedule' THEN '받는 날짜가 정해졌어요' ELSE '함께 주문이 확정됐어요' END,
    g.title||CASE WHEN p_op='order.schedule' THEN ' · '||to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','MM월 DD일 HH24:MI') ELSE '' END,'#room/'||g.id,g.id,NULL);
  END LOOP;
 ELSIF p_op='event.cancel' AND members IS NOT NULL THEN
  FOREACH x IN ARRAY members LOOP PERFORM eoulleong.notify(x,'cancel','모임이 취소됐어요',g.title,'#evening',g.id,'cancel:'||g.id||':'||x); END LOOP;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_notifications(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb),eoulleong.notify(uuid,text,text,text,text,uuid,text),eoulleong.today_reminders(uuid) FROM PUBLIC,anon,authenticated;
