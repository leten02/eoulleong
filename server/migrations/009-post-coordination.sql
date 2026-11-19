-- Explicit availability only. No automatic participation, booking or ride acceptance.
CREATE TABLE eoulleong.post_plans (
 post_id uuid PRIMARY KEY REFERENCES eoulleong.posts,creation_key uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK(length(title) BETWEEN 2 AND 80),
 activity text NOT NULL CHECK(activity IN ('같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다')),
 minimum integer NOT NULL CHECK(minimum BETWEEN 2 AND 30),capacity integer NOT NULL CHECK(capacity BETWEEN minimum AND 30),
 duration integer NOT NULL CHECK(duration IN (60,90,120)),slots timestamptz[] NOT NULL CHECK(cardinality(slots) BETWEEN 2 AND 5),
 revision integer NOT NULL DEFAULT 1,recommendation jsonb,gathering_id uuid REFERENCES eoulleong.gatherings,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','confirmed','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE eoulleong.post_availability (
 post_id uuid NOT NULL REFERENCES eoulleong.post_plans,user_id uuid NOT NULL REFERENCES eoulleong.users,
 slots timestamptz[] NOT NULL,PRIMARY KEY(post_id,user_id)
);
ALTER TABLE eoulleong.post_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE eoulleong.post_availability ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eoulleong.post_plans,eoulleong.post_availability FROM PUBLIC;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.coordination_json(pid uuid,uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('postId',p.post_id,'title',p.title,'activity',p.activity,'minimum',p.minimum,'capacity',p.capacity,'duration',p.duration,'revision',p.revision,'status',p.status,
 'isHost',COALESCE(b.author_id=uid,false),'mine',COALESCE((SELECT to_jsonb(a.slots) FROM eoulleong.post_availability a WHERE a.post_id=pid AND a.user_id=uid),'[]'::jsonb),
 'responses',(SELECT count(*) FROM eoulleong.post_availability WHERE post_id=pid AND cardinality(slots)>0),
 'slots',COALESCE((SELECT jsonb_agg(jsonb_build_object('startsAt',s,'count',(SELECT count(*) FROM eoulleong.post_availability a WHERE a.post_id=pid AND s=ANY(a.slots)),
 'hostAvailable',EXISTS(SELECT 1 FROM eoulleong.post_availability a WHERE a.post_id=pid AND a.user_id=b.author_id AND s=ANY(a.slots))) ORDER BY s) FROM unnest(p.slots) s),'[]'::jsonb),
 'recommendation',p.recommendation,'meeting',(SELECT eoulleong.gathering_json(g) FROM eoulleong.gatherings g WHERE g.id=p.gathering_id),
 'joined',EXISTS(SELECT 1 FROM eoulleong.participations x WHERE x.gathering_id=p.gathering_id AND x.user_id=uid AND x.status='active'))
 FROM eoulleong.post_plans p JOIN eoulleong.posts b ON b.id=p.post_id WHERE p.post_id=pid;
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_coordination;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; b eoulleong.posts; p eoulleong.post_plans; pid uuid; choices timestamptz[]; old_choices timestamptz[]; s timestamptz; result jsonb; n integer; payload jsonb;
BEGIN
 IF p_op='bootstrap' THEN RETURN eoulleong.request_before_coordination(p_subject,p_admin,p_test,p_op,p_data)||jsonb_build_object('coordinationEnabled',true); END IF;
 IF p_op NOT IN ('plan.get','plan.start','plan.vote','plan.extend','plan.prepare','plan.save','plan.confirm','plan.cancel') THEN RETURN eoulleong.request_before_coordination(p_subject,p_admin,p_test,p_op,p_data); END IF;
 IF p_subject IS NOT NULL THEN
  INSERT INTO eoulleong.users(subject,role,is_test) VALUES(p_subject,CASE WHEN p_admin THEN 'admin' ELSE 'member' END,p_test)
   ON CONFLICT(subject) DO UPDATE SET role=EXCLUDED.role,last_seen=now() RETURNING * INTO actor;
  IF actor.is_test<>p_test THEN RAISE EXCEPTION 'FORBIDDEN:계정의 연결 범위를 확인해 주세요.'; END IF;
 END IF;
 IF p_op<>'plan.get' AND actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 pid:=(p_data->>'postId')::uuid;
 -- One post lock serializes start, availability, proposal persistence and confirmation.
 SELECT * INTO b FROM eoulleong.posts WHERE id=pid AND is_test=p_test AND deleted_at IS NULL FOR UPDATE;
 IF b.id IS NULL THEN RAISE EXCEPTION '삭제됐거나 볼 수 없는 글이에요.'; END IF;
 IF p_op='plan.get' THEN RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id)); END IF;
 SELECT * INTO p FROM eoulleong.post_plans WHERE post_id=pid;
 IF p_op='plan.start' THEN
  IF b.author_id<>actor.id OR b.category='policy' THEN RAISE EXCEPTION 'FORBIDDEN:이야기를 올린 사람만 모집을 시작할 수 있어요.'; END IF;
  IF p.post_id IS NOT NULL THEN RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id)); END IF;
  choices:=ARRAY(SELECT DISTINCT value::timestamptz FROM jsonb_array_elements_text(p_data->'slots') value ORDER BY value::timestamptz);
  IF cardinality(choices) NOT BETWEEN 2 AND 5 OR EXISTS(SELECT 1 FROM unnest(choices) t WHERE t<=now() OR t>now()+interval '60 days') THEN RAISE EXCEPTION '앞으로 60일 안의 가능한 시간을 2~5개 골라 주세요.'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(choices) t WHERE ((t+make_interval(mins=>(p_data->>'duration')::int)) AT TIME ZONE 'Asia/Seoul')::date<>(t AT TIME ZONE 'Asia/Seoul')::date) THEN RAISE EXCEPTION '모임이 자정 전에 끝나는 시간으로 골라 주세요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'plan.start',8,'hour');
  INSERT INTO eoulleong.post_plans(post_id,title,activity,minimum,capacity,duration,slots) VALUES(pid,p_data->>'title',p_data->>'activity',(p_data->>'minimum')::int,(p_data->>'capacity')::int,(p_data->>'duration')::int,choices);
  INSERT INTO eoulleong.post_availability VALUES(pid,actor.id,choices);
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF p.post_id IS NULL THEN RAISE EXCEPTION '먼저 사람 모아보기를 시작해 주세요.'; END IF;
 IF p_op='plan.vote' THEN
  IF p.status<>'open' THEN RAISE EXCEPTION '시간 조율이 끝났어요. 확정된 약속을 확인해 주세요.'; END IF;
  choices:=ARRAY(SELECT DISTINCT value::timestamptz FROM jsonb_array_elements_text(p_data->'slots') value ORDER BY value::timestamptz);
  IF cardinality(choices)>5 OR NOT choices<@p.slots OR EXISTS(SELECT 1 FROM unnest(choices) t WHERE t<=now()) THEN RAISE EXCEPTION '아직 지나지 않은 후보 시간 중 골라 주세요.'; END IF;
  SELECT slots INTO old_choices FROM eoulleong.post_availability WHERE post_id=pid AND user_id=actor.id;
  IF old_choices IS DISTINCT FROM choices THEN
   PERFORM eoulleong.bump_rate(actor.id,'plan.vote',30);
   INSERT INTO eoulleong.post_availability VALUES(pid,actor.id,choices) ON CONFLICT(post_id,user_id) DO UPDATE SET slots=EXCLUDED.slots;
   UPDATE eoulleong.post_plans SET revision=revision+1,recommendation=NULL WHERE post_id=pid;
  END IF;
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF b.author_id<>actor.id THEN RAISE EXCEPTION 'FORBIDDEN:글을 올린 사람만 후보를 정리하고 모임을 확정할 수 있어요.'; END IF;
 IF p_op='plan.confirm' AND p.status='confirmed' THEN RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id)); END IF;
 IF p.status<>'open' THEN RAISE EXCEPTION '시간 조율이 끝났어요.'; END IF;
 IF p_op='plan.extend' THEN
  s:=(p_data->>'startsAt')::timestamptz;
  IF s=ANY(p.slots) THEN RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id)); END IF;
  IF cardinality(p.slots)>=5 OR s<=now() OR s>now()+interval '60 days' OR ((s+make_interval(mins=>p.duration)) AT TIME ZONE 'Asia/Seoul')::date<>(s AT TIME ZONE 'Asia/Seoul')::date THEN RAISE EXCEPTION '앞으로 60일 안, 자정 전에 끝나는 시간을 최대 5개까지 제안해 주세요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'plan.extend',8,'hour');
  UPDATE eoulleong.post_plans SET slots=array_append(slots,s),revision=revision+1,recommendation=NULL WHERE post_id=pid;
  INSERT INTO eoulleong.post_availability VALUES(pid,actor.id,ARRAY[s]) ON CONFLICT(post_id,user_id) DO UPDATE SET slots=array_append(eoulleong.post_availability.slots,s);
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF p_op='plan.prepare' THEN
  PERFORM eoulleong.bump_rate(actor.id,'plan.recommend',12,'hour');
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF p_op='plan.save' THEN
  IF p.revision<>(p_data->>'revision')::int THEN RAISE EXCEPTION '참여 의향이 바뀌었어요. 후보를 다시 정리해 주세요.'; END IF;
  UPDATE eoulleong.post_plans SET recommendation=p_data->'recommendation' WHERE post_id=pid;
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF p_op='plan.cancel' THEN
  UPDATE eoulleong.post_plans SET status='cancelled',recommendation=NULL WHERE post_id=pid;
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 IF p_op='plan.confirm' THEN
  IF p.revision<>(p_data->>'revision')::int OR (p.recommendation->>'revision')::int IS DISTINCT FROM p.revision THEN RAISE EXCEPTION '참여 의향이 바뀌었어요. 후보를 다시 정리해 주세요.'; END IF;
  s:=(p_data->>'startsAt')::timestamptz;
  IF NOT s=ANY(p.slots) OR s<=now() OR NOT EXISTS(SELECT 1 FROM eoulleong.post_availability WHERE post_id=pid AND user_id=actor.id AND s=ANY(slots)) THEN RAISE EXCEPTION '제안자가 참석할 수 있는 미래 시간을 골라 주세요.'; END IF;
  SELECT count(*) INTO n FROM eoulleong.post_availability WHERE post_id=pid AND s=ANY(slots);
  IF n<p.minimum THEN RAISE EXCEPTION '최소 인원이 모이지 않았어요.'; END IF;
  IF COALESCE((p_data->>'placeChecked')::boolean,false) IS NOT TRUE OR COALESCE((p_data->>'costChecked')::boolean,false) IS NOT TRUE THEN RAISE EXCEPTION '실제 장소와 비용을 확인해 주세요.'; END IF;
  payload:=jsonb_build_object('clientId',p.creation_key,'event',jsonb_build_object('title',p.title,'description','커뮤니티에서 가능한 시간을 함께 모아 정한 약속이에요. 참여는 각자 신청해 주세요.','activity',p.activity,'startsAt',s,'endsAt',s+make_interval(mins=>p.duration),'meetingPoint',p_data->>'meetingPoint','meetingLocation',p_data->'meetingLocation','capacity',p.capacity,'cost',p_data->>'cost','rideTimes',jsonb_build_array(to_char((s+make_interval(mins=>p.duration)) AT TIME ZONE 'Asia/Seoul','HH24:MI'))),'persona',p_data->'persona','plan',jsonb_build_object('mode','self'));
  result:=eoulleong.request_before_coordination(p_subject,p_admin,p_test,'event.create',payload);
  UPDATE eoulleong.post_plans SET status='confirmed',gathering_id=(result->>'id')::uuid WHERE post_id=pid;
  INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail) VALUES(actor.id,'plan.confirm',(result->>'id')::uuid,jsonb_build_object('postId',pid,'revision',p.revision,'intentCount',n));
  RETURN jsonb_build_object('plan',eoulleong.coordination_json(pid,actor.id));
 END IF;
 RAISE EXCEPTION '지원하지 않는 조율 요청이에요.';
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.coordination_json(uuid,uuid),eoulleong.request_before_coordination(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC;
