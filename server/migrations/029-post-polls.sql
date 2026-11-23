-- 포동이의 밸런스 게임: a post can carry a 2–4 choice poll. Anyone can see the counts; voting needs a login
-- and can be changed. A poll may point at an open meeting so the result leads straight to joining it.
CREATE TABLE eoulleong.post_polls (
 post_id uuid PRIMARY KEY REFERENCES eoulleong.posts ON DELETE CASCADE,
 options text[] NOT NULL CHECK(cardinality(options) BETWEEN 2 AND 4),
 gathering_id uuid REFERENCES eoulleong.gatherings,
 created_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE TABLE eoulleong.post_poll_votes (
 post_id uuid NOT NULL REFERENCES eoulleong.post_polls ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES eoulleong.users,
 choice smallint NOT NULL CHECK(choice BETWEEN 0 AND 3),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(post_id,user_id)
);
-- migrate-breakpoint
ALTER TABLE eoulleong.post_polls ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
ALTER TABLE eoulleong.post_poll_votes ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.post_polls,eoulleong.post_poll_votes FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.poll_json(pid uuid,uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object(
  'options',(SELECT jsonb_agg(jsonb_build_object('label',o.label,'count',(SELECT count(*) FROM eoulleong.post_poll_votes v WHERE v.post_id=pl.post_id AND v.choice=o.i-1)) ORDER BY o.i)
   FROM unnest(pl.options) WITH ORDINALITY AS o(label,i)),
  'total',(SELECT count(*) FROM eoulleong.post_poll_votes v WHERE v.post_id=pl.post_id),
  'mine',(SELECT v.choice FROM eoulleong.post_poll_votes v WHERE v.post_id=pl.post_id AND v.user_id=uid),
  'meeting',(SELECT jsonb_build_object('id',g.id,'title',g.title,'activity',g.activity,'startsAt',g.starts_at,'place',g.place,
    'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active'),'capacity',g.capacity)
   FROM eoulleong.gatherings g WHERE g.id=pl.gathering_id AND g.status='open' AND g.starts_at>now()))
 FROM eoulleong.post_polls pl WHERE pl.post_id=pid;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.poll_json(uuid,uuid) FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_polls;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; pid uuid; poll eoulleong.post_polls;
BEGIN
 IF p_op='board.vote' THEN
  PERFORM eoulleong.request_before_polls(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  SELECT pl.* INTO poll FROM eoulleong.post_polls pl JOIN eoulleong.posts b ON b.id=pl.post_id
   WHERE pl.post_id=(p_data->>'postId')::uuid AND b.deleted_at IS NULL AND b.is_test=p_test;
  IF poll.post_id IS NULL THEN RAISE EXCEPTION '투표를 찾지 못했어요.'; END IF;
  IF (p_data->>'choice')::int>=cardinality(poll.options) THEN RAISE EXCEPTION '고를 수 있는 답이 아니에요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'vote',60,'hour');
  INSERT INTO eoulleong.post_poll_votes(post_id,user_id,choice) VALUES(poll.post_id,actor.id,(p_data->>'choice')::smallint)
   ON CONFLICT(post_id,user_id) DO UPDATE SET choice=EXCLUDED.choice,created_at=now();
  RETURN eoulleong.poll_json(poll.post_id,actor.id);
 END IF;
 IF p_op='board.create' AND p_data ? 'poll' AND (p_data->'poll'->>'gatheringId') IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM eoulleong.gatherings WHERE id=(p_data->'poll'->>'gatheringId')::uuid AND status='open' AND is_test=p_test AND starts_at>now()) THEN
  RAISE EXCEPTION '연결할 모임을 다시 골라 주세요.';
 END IF;
 response:=eoulleong.request_before_polls(p_subject,p_admin,p_test,p_op,p_data);
 SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
 IF p_op='board.create' AND p_data ? 'poll' AND jsonb_typeof(response)='object' AND response ? 'id' THEN
  pid:=(response->>'id')::uuid;
  INSERT INTO eoulleong.post_polls(post_id,options,gathering_id)
   SELECT pid,ARRAY(SELECT jsonb_array_elements_text(p_data->'poll'->'options')),(p_data->'poll'->>'gatheringId')::uuid
   WHERE EXISTS(SELECT 1 FROM eoulleong.posts WHERE id=pid AND author_id=actor.id)
   ON CONFLICT(post_id) DO NOTHING;
  response:=response||jsonb_build_object('poll',eoulleong.poll_json(pid,actor.id));
 ELSIF p_op='board.feed' AND jsonb_typeof(response->'posts')='array' THEN
  response:=jsonb_set(response,'{posts}',COALESCE((
   SELECT jsonb_agg(CASE WHEN pl.post_id IS NULL THEN item ELSE item||jsonb_build_object('poll',eoulleong.poll_json(pl.post_id,actor.id)) END ORDER BY position)
   FROM jsonb_array_elements(response->'posts') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.post_polls pl ON pl.post_id=(item->>'id')::uuid),'[]'::jsonb));
 ELSIF p_op='board.thread' AND jsonb_typeof(response->'post')='object'
  AND EXISTS(SELECT 1 FROM eoulleong.post_polls WHERE post_id=(response->'post'->>'id')::uuid) THEN
  response:=jsonb_set(response,'{post,poll}',eoulleong.poll_json((response->'post'->>'id')::uuid,actor.id));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_polls(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
