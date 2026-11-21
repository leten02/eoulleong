-- Meeting details for people deciding whether to join: who is coming (nickname + character, host first),
-- and a public question thread the host can answer before anyone commits.
CREATE TABLE eoulleong.gathering_questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gathering_id uuid NOT NULL REFERENCES eoulleong.gatherings,
 author_id uuid NOT NULL REFERENCES eoulleong.users, alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 20),
 body text NOT NULL CHECK(length(body) BETWEEN 2 AND 200), answer text CHECK(answer IS NULL OR length(answer) BETWEEN 1 AND 300),
 answered_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
-- migrate-breakpoint
CREATE INDEX gathering_questions_by_gathering ON eoulleong.gathering_questions(gathering_id,created_at) WHERE deleted_at IS NULL;
-- migrate-breakpoint
ALTER TABLE eoulleong.gathering_questions ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.gathering_questions FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.gathering_json(g eoulleong.gatherings) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',g.id,'title',g.title,'description',g.description,'activity',g.activity,'date',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'start',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'end',to_char(g.ends_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'startsAt',g.starts_at,'endsAt',g.ends_at,'meetingPoint',g.place,'meetingLocation',g.place_point,'isExample',g.is_example,'capacity',g.capacity,'cost',g.cost,'rideTimes',to_jsonb(g.return_times),'status',g.status,'source','member','hostAlias',COALESCE((SELECT alias FROM eoulleong.participations WHERE gathering_id=g.id AND user_id=g.host_id),'모임지기'),'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active'),
 'faces',COALESCE((SELECT jsonb_agg(jsonb_build_object('name',f.alias,'avatar',f.avatar,'accessory',f.accessory,'isHost',f.user_id=g.host_id) ORDER BY (f.user_id=g.host_id) DESC,f.created_at)
   FROM (SELECT * FROM eoulleong.participations WHERE gathering_id=g.id AND status='active' ORDER BY (user_id=g.host_id) DESC,created_at LIMIT 6) f),'[]'::jsonb),
 'questionCount',(SELECT count(*) FROM eoulleong.gathering_questions q WHERE q.gathering_id=g.id AND q.deleted_at IS NULL));
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_questions;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; g eoulleong.gatherings; q eoulleong.gathering_questions; gid uuid; nick text;
BEGIN
 IF p_op NOT IN ('question.list','question.ask','question.answer','question.delete') THEN
  RETURN eoulleong.request_before_questions(p_subject,p_admin,p_test,p_op,p_data);
 END IF;
 IF p_subject IS NOT NULL AND p_subject<>'' THEN
  PERFORM eoulleong.request_before_questions(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
 END IF;
 IF p_op='question.list' THEN
  gid:=(p_data->>'gatheringId')::uuid;
  SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test AND status='open';
  IF g.id IS NULL THEN RAISE EXCEPTION '모임을 찾을 수 없어요.'; END IF;
  RETURN jsonb_build_object('isHost',actor.id IS NOT NULL AND g.host_id=actor.id,'questions',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',x.id,'name',x.alias,'body',x.body,'answer',x.answer,'createdAt',x.created_at,'answeredAt',x.answered_at,
    'canDelete',actor.id IS NOT NULL AND (x.author_id=actor.id OR g.host_id=actor.id OR actor.role='admin')) ORDER BY x.created_at)
   FROM (SELECT * FROM eoulleong.gathering_questions WHERE gathering_id=gid AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 50) x),'[]'::jsonb));
 END IF;
 IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 IF p_op='question.ask' THEN
  gid:=(p_data->>'gatheringId')::uuid;
  SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test AND status='open' AND NOT is_example;
  IF g.id IS NULL OR g.ends_at<now() THEN RAISE EXCEPTION '질문할 수 없는 모임이에요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'question',10,'hour');
  nick:=left(COALESCE(NULLIF(btrim(p_data->>'name'),''),NULLIF(btrim(actor.last_persona->>'name'),''),'이웃'),20);
  INSERT INTO eoulleong.gathering_questions(gathering_id,author_id,alias,body) VALUES(gid,actor.id,nick,btrim(p_data->>'body')) RETURNING * INTO q;
  RETURN jsonb_build_object('id',q.id);
 END IF;
 SELECT * INTO q FROM eoulleong.gathering_questions WHERE id=(p_data->>'questionId')::uuid AND deleted_at IS NULL;
 SELECT * INTO g FROM eoulleong.gatherings WHERE id=q.gathering_id AND is_test=p_test;
 IF q.id IS NULL OR g.id IS NULL THEN RAISE EXCEPTION '질문을 찾을 수 없어요.'; END IF;
 IF p_op='question.answer' THEN
  IF g.host_id<>actor.id THEN RAISE EXCEPTION 'FORBIDDEN:모임지기만 답할 수 있어요.'; END IF;
  UPDATE eoulleong.gathering_questions SET answer=btrim(p_data->>'body'),answered_at=now() WHERE id=q.id;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF q.author_id<>actor.id AND g.host_id<>actor.id AND actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:내 질문만 지울 수 있어요.'; END IF;
 UPDATE eoulleong.gathering_questions SET deleted_at=now() WHERE id=q.id;
 RETURN jsonb_build_object('ok',true);
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_questions(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
