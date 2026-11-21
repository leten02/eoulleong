-- Safety: anyone can report a member, message, question, post or meeting to the operators, and block a neighbour.
-- A block hides their room messages from me and keeps us out of each other's ride matches, both ways.
CREATE TABLE eoulleong.reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reporter_id uuid NOT NULL REFERENCES eoulleong.users, target_user_id uuid REFERENCES eoulleong.users,
 kind text NOT NULL CHECK(kind IN ('member','message','question','post','meeting')), target_id uuid NOT NULL, gathering_id uuid REFERENCES eoulleong.gatherings,
 reason text NOT NULL CHECK(reason IN ('spam','abuse','unsafe','noshow','other')), detail text NOT NULL DEFAULT '' CHECK(length(detail)<=300),
 excerpt text NOT NULL DEFAULT '' CHECK(length(excerpt)<=300), status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=300), is_test boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz, resolved_by uuid REFERENCES eoulleong.users,
 UNIQUE(reporter_id,kind,target_id)
);
-- migrate-breakpoint
CREATE INDEX reports_open ON eoulleong.reports(created_at) WHERE status='open';
-- migrate-breakpoint
CREATE TABLE eoulleong.blocks (
 blocker_id uuid NOT NULL REFERENCES eoulleong.users, blocked_id uuid NOT NULL REFERENCES eoulleong.users, alias text NOT NULL DEFAULT '이웃',
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(blocker_id,blocked_id), CHECK(blocker_id<>blocked_id)
);
-- migrate-breakpoint
CREATE INDEX blocks_by_blocked ON eoulleong.blocks(blocked_id);
-- migrate-breakpoint
ALTER TABLE eoulleong.reports ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
ALTER TABLE eoulleong.blocks ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.reports,eoulleong.blocks FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.blocked_between(a uuid,b uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT EXISTS(SELECT 1 FROM eoulleong.blocks WHERE (blocker_id=a AND blocked_id=b) OR (blocker_id=b AND blocked_id=a));
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_safety;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; target uuid; gid uuid; tid uuid:=(p_data->>'targetId')::uuid; words text:=''; nick text; r eoulleong.reports;
BEGIN
 IF p_op IN ('report.create','block.add','block.remove','block.list','admin.reports','admin.report.resolve') THEN
  PERFORM eoulleong.request_before_safety(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 END IF;
 IF p_op='report.create' THEN
  CASE p_data->>'kind'
   WHEN 'member' THEN SELECT user_id,gathering_id,alias INTO target,gid,words FROM eoulleong.participations WHERE id=tid;
   WHEN 'message' THEN SELECT p.user_id,m.gathering_id,m.body INTO target,gid,words FROM eoulleong.messages m JOIN eoulleong.participations p ON p.id=m.sender_id WHERE m.id=tid;
   WHEN 'question' THEN SELECT author_id,gathering_id,body INTO target,gid,words FROM eoulleong.gathering_questions WHERE id=tid;
   WHEN 'post' THEN SELECT author_id,NULL,left(body,300) INTO target,gid,words FROM eoulleong.posts WHERE id=tid;
   WHEN 'meeting' THEN SELECT host_id,id,title INTO target,gid,words FROM eoulleong.gatherings WHERE id=tid;
  END CASE;
  IF target IS NULL THEN RAISE EXCEPTION '신고할 대상을 찾을 수 없어요.'; END IF;
  IF target=actor.id THEN RAISE EXCEPTION '내 글이나 나는 신고할 수 없어요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'report',10,'hour');
  INSERT INTO eoulleong.reports(reporter_id,target_user_id,kind,target_id,gathering_id,reason,detail,excerpt,is_test)
   VALUES(actor.id,target,p_data->>'kind',tid,gid,p_data->>'reason',left(btrim(COALESCE(p_data->>'detail','')),300),left(COALESCE(words,''),300),p_test)
   ON CONFLICT(reporter_id,kind,target_id) DO UPDATE SET reason=EXCLUDED.reason,detail=EXCLUDED.detail,status='open',created_at=now();
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='block.add' THEN
  SELECT user_id,alias INTO target,nick FROM eoulleong.participations WHERE id=(p_data->>'participationId')::uuid;
  IF target IS NULL OR target=actor.id THEN RAISE EXCEPTION '차단할 이웃을 찾을 수 없어요.'; END IF;
  INSERT INTO eoulleong.blocks(blocker_id,blocked_id,alias) VALUES(actor.id,target,COALESCE(nick,'이웃')) ON CONFLICT DO NOTHING;
  -- Pending or accepted rides between us end now.
  UPDATE eoulleong.return_proposals q SET status='cancelled',updated_at=now() WHERE q.status IN ('pending','accepted') AND EXISTS(
   SELECT 1 FROM eoulleong.participations a JOIN eoulleong.participations b ON a.gathering_id=b.gathering_id
   WHERE ((a.id=q.driver_id AND b.id=q.passenger_id) OR (a.id=q.passenger_id AND b.id=q.driver_id)) AND a.user_id=actor.id AND b.user_id=target);
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='block.remove' THEN
  DELETE FROM eoulleong.blocks WHERE blocker_id=actor.id AND blocked_id=(p_data->>'userId')::uuid;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='block.list' THEN
  RETURN jsonb_build_object('blocks',COALESCE((SELECT jsonb_agg(jsonb_build_object('userId',blocked_id,'name',alias,'createdAt',created_at) ORDER BY created_at DESC) FROM eoulleong.blocks WHERE blocker_id=actor.id),'[]'::jsonb));
 END IF;
 IF p_op='admin.reports' THEN
  IF NOT p_admin THEN RAISE EXCEPTION 'FORBIDDEN:운영자만 볼 수 있어요.'; END IF;
  RETURN jsonb_build_object('reports',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'reason',x.reason,'detail',x.detail,'excerpt',x.excerpt,'createdAt',x.created_at,
    'meeting',(SELECT title FROM eoulleong.gatherings WHERE id=x.gathering_id),
    'targetName',COALESCE((SELECT alias FROM eoulleong.participations WHERE user_id=x.target_user_id AND gathering_id=x.gathering_id LIMIT 1),(SELECT last_persona->>'name' FROM eoulleong.users WHERE id=x.target_user_id),'이웃'),
    'targetReports',(SELECT count(DISTINCT reporter_id) FROM eoulleong.reports WHERE target_user_id=x.target_user_id AND status='open')) ORDER BY x.created_at)
   FROM (SELECT * FROM eoulleong.reports WHERE status='open' AND is_test=p_test ORDER BY created_at LIMIT 100) x),'[]'::jsonb));
 END IF;
 IF p_op='admin.report.resolve' THEN
  IF NOT p_admin THEN RAISE EXCEPTION 'FORBIDDEN:운영자만 처리할 수 있어요.'; END IF;
  UPDATE eoulleong.reports SET status='resolved',resolved_at=now(),resolved_by=actor.id,note=left(btrim(COALESCE(p_data->>'note','')),300) WHERE id=(p_data->>'reportId')::uuid AND is_test=p_test RETURNING * INTO r;
  IF r.id IS NULL THEN RAISE EXCEPTION '신고를 찾을 수 없어요.'; END IF;
  RETURN jsonb_build_object('ok',true);
 END IF;
 -- No ride proposals between people who blocked each other.
 IF p_op='proposal.create' THEN
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  SELECT user_id INTO target FROM eoulleong.participations WHERE id=(p_data->>'peerId')::uuid;
  IF actor.id IS NOT NULL AND target IS NOT NULL AND eoulleong.blocked_between(actor.id,target) THEN RAISE EXCEPTION '이 이웃과는 함께 귀가할 수 없어요.'; END IF;
 END IF;
 response:=eoulleong.request_before_safety(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='snapshot' AND jsonb_typeof(response->'messages')='array' THEN
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NOT NULL AND EXISTS(SELECT 1 FROM eoulleong.blocks WHERE blocker_id=actor.id OR blocked_id=actor.id) THEN
   response:=jsonb_set(response,'{messages}',COALESCE((SELECT jsonb_agg(m ORDER BY pos) FROM jsonb_array_elements(response->'messages') WITH ORDINALITY AS t(m,pos)
     WHERE NOT EXISTS(SELECT 1 FROM eoulleong.participations p JOIN eoulleong.blocks b ON b.blocker_id=actor.id AND b.blocked_id=p.user_id WHERE p.id=(m->>'senderId')::uuid)),'[]'::jsonb));
   IF jsonb_typeof(response->'neighbors')='array' THEN
    response:=jsonb_set(response,'{neighbors}',COALESCE((SELECT jsonb_agg(n ORDER BY pos) FROM jsonb_array_elements(response->'neighbors') WITH ORDINALITY AS t(n,pos)
      WHERE NOT EXISTS(SELECT 1 FROM eoulleong.participations p WHERE p.id=(n->>'id')::uuid AND eoulleong.blocked_between(actor.id,p.user_id))),'[]'::jsonb));
   END IF;
  END IF;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_safety(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb),eoulleong.blocked_between(uuid,uuid) FROM PUBLIC,anon,authenticated;
