-- Examples are public previews, never joinable meetings.
ALTER TABLE eoulleong.gatherings ADD COLUMN is_example boolean NOT NULL DEFAULT false;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.gathering_json(g eoulleong.gatherings) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',g.id,'title',g.title,'description',g.description,'activity',g.activity,'date',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'start',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'end',to_char(g.ends_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'startsAt',g.starts_at,'endsAt',g.ends_at,'meetingPoint',g.place,'meetingLocation',g.place_point,'isExample',g.is_example,'capacity',g.capacity,'cost',g.cost,'rideTimes',to_jsonb(g.return_times),'status',g.status,'source','member','hostAlias',COALESCE((SELECT alias FROM eoulleong.participations WHERE gathering_id=g.id AND user_id=g.host_id),'모임지기'),'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active'));
$fn$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
 DECLARE actor eoulleong.users; g eoulleong.gatherings; me eoulleong.participations; peer eoulleong.participations;
 rp eoulleong.return_plans; other_plan eoulleong.return_plans; q eoulleong.return_proposals;
 gid uuid; pid uuid; did uuid; paid uuid; start_time timestamptz; end_time timestamptz; title_value text; activity_value text; times text[]; t text; capacity_value integer; decision text; n integer; target uuid;
 BEGIN
 IF p_subject IS NOT NULL AND p_subject<>'' THEN
 INSERT INTO eoulleong.users(subject,role,is_test) VALUES(p_subject,CASE WHEN p_admin THEN 'admin' ELSE 'member' END,p_test) ON CONFLICT(subject) DO UPDATE SET role=EXCLUDED.role,last_seen=now() RETURNING * INTO actor;
 IF actor.is_test<>p_test THEN RAISE EXCEPTION 'FORBIDDEN:이 계정의 연결 범위가 올바르지 않아요.'; END IF;
 END IF;
 IF p_op='bootstrap' THEN
 RETURN jsonb_build_object('me',CASE WHEN actor.id IS NULL THEN NULL ELSE jsonb_build_object('id',actor.id,'role',actor.role,'workplace',actor.workplace,'verification',actor.verification,'verificationNote',actor.verification_note,'lastPersona',actor.last_persona,'activityInterests',to_jsonb(actor.activity_interests)) END,
 'events',COALESCE((SELECT jsonb_agg(eoulleong.gathering_json(e) ORDER BY e.starts_at) FROM (SELECT * FROM eoulleong.gatherings WHERE status='open' AND ends_at>now() AND is_test=p_test ORDER BY starts_at LIMIT 60) e),'[]'::jsonb),
 'mine',COALESCE((SELECT jsonb_agg(eoulleong.gathering_json(e) ORDER BY e.starts_at DESC) FROM eoulleong.gatherings e JOIN eoulleong.participations p ON p.gathering_id=e.id WHERE p.user_id=actor.id AND p.status='active' AND e.status='open' AND e.is_test=p_test),'[]'::jsonb),
 'participationRecords',COALESCE((SELECT jsonb_agg(jsonb_build_object('gatheringId',p.gathering_id,'avatar',p.avatar,'name',p.alias,'feeling',p.reflection_feeling,'recordedAt',p.reflection_at) ORDER BY e.starts_at DESC) FROM eoulleong.participations p JOIN eoulleong.gatherings e ON e.id=p.gathering_id WHERE p.user_id=actor.id AND p.status='active' AND e.status='open' AND e.is_test=p_test),'[]'::jsonb));
 END IF;
 IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인이 필요해요.'; END IF;
 IF p_op='interest.set' THEN
 activity_value:=p_data->>'activity';
 IF activity_value IS NULL OR activity_value NOT IN ('같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다') OR jsonb_typeof(p_data->'interested') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION '관심 있는 활동을 다시 골라 주세요.'; END IF;
 PERFORM eoulleong.bump_rate(actor.id,'interest',30);
 UPDATE eoulleong.users SET activity_interests=CASE WHEN (p_data->>'interested')::boolean THEN ARRAY(SELECT DISTINCT unnest(activity_interests||ARRAY[activity_value])) ELSE array_remove(activity_interests,activity_value) END WHERE id=actor.id RETURNING activity_interests INTO times;
 RETURN jsonb_build_object('activityInterests',to_jsonb(times));
 END IF;
 IF p_op='verification.request' THEN
 IF length(btrim(COALESCE(p_data->>'workplace',''))) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION '확인받을 근무처를 입력해 주세요.'; END IF;
 PERFORM eoulleong.bump_rate(actor.id,'verification',6,'hour');
 UPDATE eoulleong.users SET workplace=btrim(p_data->>'workplace'),verification='pending',verified_at=NULL,verification_note='' WHERE id=actor.id;
 UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE status IN ('pending','accepted') AND (driver_id IN (SELECT id FROM eoulleong.participations WHERE user_id=actor.id) OR passenger_id IN (SELECT id FROM eoulleong.participations WHERE user_id=actor.id));
 RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op IN ('admin.queue','verification.review') THEN
 IF actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:운영자만 확인할 수 있어요.'; END IF;
 IF p_op='admin.queue' THEN RETURN jsonb_build_object('requests',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',u.id,'name',COALESCE(u.last_persona->>'name','참여자'),'workplace',u.workplace,'status',u.verification) ORDER BY u.last_seen) FROM eoulleong.users u WHERE u.verification='pending' AND u.is_test=p_test),'[]'::jsonb)); END IF;
 target:=(p_data->>'userId')::uuid;decision:=p_data->>'decision';
 IF decision NOT IN ('verified','rejected') OR length(btrim(COALESCE(p_data->>'note','')))<2 THEN RAISE EXCEPTION '검토 결과와 확인 방법을 기록해 주세요.'; END IF;
 UPDATE eoulleong.users SET verification=decision,verification_note=left(btrim(p_data->>'note'),300),verified_at=CASE WHEN decision='verified' THEN now() ELSE NULL END WHERE id=target AND is_test=p_test AND verification='pending';
 IF NOT FOUND THEN RAISE EXCEPTION '검토할 요청이 없거나 이미 처리됐어요.'; END IF;
 INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail) VALUES(actor.id,'verification.review',target,jsonb_build_object('decision',decision,'note',left(p_data->>'note',300)));
 RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='event.create' THEN
 SELECT id INTO gid FROM eoulleong.gatherings WHERE host_id=actor.id AND client_id=(p_data->>'clientId')::uuid;IF gid IS NOT NULL THEN RETURN jsonb_build_object('id',gid);END IF;
 PERFORM eoulleong.bump_rate(actor.id,'event.create',6,'hour');
 title_value:=btrim(p_data->'event'->>'title');activity_value:=p_data->'event'->>'activity';start_time:=(p_data->'event'->>'startsAt')::timestamptz;end_time:=(p_data->'event'->>'endsAt')::timestamptz;capacity_value:=(p_data->'event'->>'capacity')::int;
 times:=ARRAY(SELECT DISTINCT jsonb_array_elements_text(p_data->'event'->'rideTimes'));
 IF title_value IS NULL OR length(title_value) NOT BETWEEN 2 AND 80 OR start_time IS NULL OR end_time IS NULL OR start_time<now()-interval '5 minutes' OR start_time>now()+interval '1 year' OR end_time<=start_time OR end_time>start_time+interval '12 hours' OR capacity_value NOT BETWEEN 2 AND 30 OR cardinality(times) NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION '모임 이름, 날짜·시간과 정원을 확인해 주세요.'; END IF;
 FOREACH t IN ARRAY times LOOP IF t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' OR ((to_char(start_time AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD')||' '||t)::timestamp AT TIME ZONE 'Asia/Seoul')<start_time THEN RAISE EXCEPTION '귀가 시간은 모임 시작 이후로 골라 주세요.'; END IF; END LOOP;
 INSERT INTO eoulleong.gatherings(host_id,client_id,title,description,activity,starts_at,ends_at,place,capacity,cost,return_times,is_test,place_point) VALUES(actor.id,(p_data->>'clientId')::uuid,title_value,left(COALESCE(p_data->'event'->>'description',''),1000),activity_value,start_time,end_time,btrim(p_data->'event'->>'meetingPoint'),capacity_value,btrim(p_data->'event'->>'cost'),times,p_test,NULLIF(p_data->'event'->'meetingLocation','null'::jsonb)) RETURNING * INTO g;
 INSERT INTO eoulleong.participations(gathering_id,user_id,alias,avatar,accessory) VALUES(g.id,actor.id,'모임지기','grape','wave') RETURNING id INTO pid;
 PERFORM eoulleong.save_persona(pid,p_data->'persona');PERFORM eoulleong.set_plan(pid,p_data->'plan',g.return_times);
 RETURN jsonb_build_object('id',g.id);
 END IF;
 gid:=(p_data->>'gatheringId')::uuid;
 IF p_op='snapshot' THEN
 IF NOT EXISTS(SELECT 1 FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test) THEN RAISE EXCEPTION '모임을 찾을 수 없어요.'; END IF;
 RETURN eoulleong.snapshot(gid,actor.id);
 END IF;
 SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid AND is_test=p_test FOR UPDATE;
 IF g.id IS NULL OR g.status<>'open' THEN RAISE EXCEPTION '모임이 없거나 모집이 취소됐어요.'; END IF;
 IF g.is_example THEN RAISE EXCEPTION '예시 모임은 실제로 모집하지 않아요. 다른 어울렁을 골라 주세요.'; END IF;
 SELECT * INTO me FROM eoulleong.participations WHERE gathering_id=gid AND user_id=actor.id AND status='active';
 IF p_op='event.join' THEN
 IF me.id IS NOT NULL THEN RETURN jsonb_build_object('id',gid); END IF;
 IF g.ends_at<=now() THEN RAISE EXCEPTION '이미 끝난 모임에는 새로 참여할 수 없어요.'; END IF;
 IF (SELECT count(*) FROM eoulleong.participations WHERE gathering_id=gid AND status='active')>=g.capacity THEN RAISE EXCEPTION '정원이 찼어요. 다른 어울렁을 골라 주세요.'; END IF;
 PERFORM eoulleong.bump_rate(actor.id,'event.join',20,'hour');
 INSERT INTO eoulleong.participations(gathering_id,user_id,alias,avatar,accessory) VALUES(gid,actor.id,'참여자','grape','wave') ON CONFLICT(gathering_id,user_id) DO UPDATE SET status='active',updated_at=now() RETURNING id INTO pid;
 PERFORM eoulleong.save_persona(pid,p_data->'persona');PERFORM eoulleong.set_plan(pid,p_data->'plan',g.return_times);
 RETURN jsonb_build_object('id',gid);
 END IF;
 IF me.id IS NULL THEN RAISE EXCEPTION 'FORBIDDEN:모임 참여 후 이용할 수 있어요.'; END IF;
 IF p_op='reflection.set' THEN
 IF g.ends_at>now() THEN RAISE EXCEPTION '모임이 끝난 뒤 그날의 느낌을 남길 수 있어요.'; END IF;
 IF NOT(p_data ? 'feeling') OR (jsonb_typeof(p_data->'feeling')<>'null' AND COALESCE(p_data->>'feeling','') NOT IN ('happy','sad')) THEN RAISE EXCEPTION '그날의 느낌을 다시 골라 주세요.'; END IF;
 PERFORM eoulleong.bump_rate(actor.id,'reflection',20);
 UPDATE eoulleong.participations SET reflection_feeling=p_data->>'feeling',reflection_at=CASE WHEN p_data->>'feeling' IS NULL THEN NULL ELSE now() END WHERE id=me.id RETURNING * INTO me;
 RETURN jsonb_build_object('participationRecord',jsonb_build_object('gatheringId',gid,'avatar',me.avatar,'name',me.alias,'feeling',me.reflection_feeling,'recordedAt',me.reflection_at));
 END IF;

 IF p_op='event.cancel' THEN
 IF g.host_id<>actor.id AND actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:모임지기만 모임을 취소할 수 있어요.'; END IF;
 UPDATE eoulleong.gatherings SET status='cancelled' WHERE id=gid;
 UPDATE eoulleong.participations SET status='cancelled' WHERE gathering_id=gid;
 UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE gathering_id=gid AND status IN ('pending','accepted');
 INSERT INTO eoulleong.audit(actor_id,action,subject_id) VALUES(actor.id,'event.cancel',gid);RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='event.leave' THEN
 IF g.host_id=actor.id THEN RAISE EXCEPTION '모임지기는 모임 취소를 이용해 주세요.'; END IF;
 UPDATE eoulleong.participations SET status='cancelled',updated_at=now() WHERE id=me.id;
 UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE (driver_id=me.id OR passenger_id=me.id) AND status IN ('pending','accepted');RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='persona.update' THEN PERFORM eoulleong.save_persona(me.id,p_data->'persona',COALESCE(p_data->'card','{}'));RETURN jsonb_build_object('ok',true);END IF;
 IF p_op='plan.update' THEN PERFORM eoulleong.set_plan(me.id,p_data->'plan',g.return_times);RETURN jsonb_build_object('ok',true);END IF;
 IF p_op='message.send' THEN
 PERFORM eoulleong.bump_rate(actor.id,'chat',30);
 IF length(btrim(COALESCE(p_data->>'body',''))) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION '메시지는 1~500자로 적어 주세요.'; END IF;
 INSERT INTO eoulleong.messages(gathering_id,sender_id,client_id,body) VALUES(gid,me.id,(p_data->>'clientId')::uuid,btrim(p_data->>'body')) ON CONFLICT(sender_id,client_id) DO NOTHING;RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='message.delete' THEN
 UPDATE eoulleong.messages SET deleted_at=now() WHERE id=(p_data->>'messageId')::uuid AND gathering_id=gid AND (sender_id=me.id OR g.host_id=actor.id);
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN:내 메시지 또는 모임지기의 모임 메시지만 지울 수 있어요.'; END IF;RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='proposal.create' THEN
 PERFORM eoulleong.bump_rate(actor.id,'proposal',15);
 SELECT * INTO peer FROM eoulleong.participations WHERE id=(p_data->>'peerId')::uuid AND gathering_id=gid AND status='active' AND id<>me.id;
 IF peer.id IS NULL THEN RAISE EXCEPTION '같은 모임의 참여자를 골라 주세요.'; END IF;
 PERFORM 1 FROM eoulleong.return_plans WHERE participation_id IN (me.id,peer.id) ORDER BY participation_id FOR UPDATE;
 SELECT * INTO rp FROM eoulleong.return_plans WHERE participation_id=me.id;SELECT * INTO other_plan FROM eoulleong.return_plans WHERE participation_id=peer.id;
 IF NOT ((rp.mode='driver' AND other_plan.mode='passenger') OR (rp.mode='passenger' AND other_plan.mode='driver')) OR rp.area<>other_plan.area OR rp.depart_time<>other_plan.depart_time OR ((rp.same_gender OR other_plan.same_gender) AND (rp.gender='' OR rp.gender<>other_plan.gender)) THEN RAISE EXCEPTION '귀가 방향·시간과 양쪽 조건이 맞지 않아요.'; END IF;
 IF actor.verification<>'verified' OR (SELECT verification FROM eoulleong.users WHERE id=peer.user_id)<>'verified' THEN RAISE EXCEPTION '귀가 제안 전 양쪽의 운영자 확인이 필요해요.'; END IF;
 did:=CASE WHEN rp.mode='driver' THEN me.id ELSE peer.id END;paid:=CASE WHEN rp.mode='passenger' THEN me.id ELSE peer.id END;
 IF EXISTS(SELECT 1 FROM eoulleong.return_proposals WHERE passenger_id=paid AND status='accepted') THEN RAISE EXCEPTION '이미 함께 갈 사람이 정해진 참여자예요.'; END IF;
 IF (SELECT count(*) FROM eoulleong.return_proposals WHERE driver_id=did AND status='accepted')>=(SELECT seats FROM eoulleong.return_plans WHERE participation_id=did) THEN RAISE EXCEPTION '나눌 빈자리가 모두 찼어요.'; END IF;
 SELECT id INTO target FROM eoulleong.return_proposals WHERE driver_id=did AND passenger_id=paid AND status='pending';IF target IS NOT NULL THEN RETURN jsonb_build_object('id',target);END IF;
 INSERT INTO eoulleong.return_proposals(gathering_id,driver_id,passenger_id,driver_version,passenger_version) SELECT gid,did,paid,d.version,p.version FROM eoulleong.return_plans d,eoulleong.return_plans p WHERE d.participation_id=did AND p.participation_id=paid RETURNING id INTO target;
 RETURN jsonb_build_object('id',target);
 END IF;
 IF p_op='proposal.respond' THEN
 SELECT * INTO q FROM eoulleong.return_proposals WHERE id=(p_data->>'proposalId')::uuid AND gathering_id=gid FOR UPDATE;
 IF q.id IS NULL OR me.id NOT IN (q.driver_id,q.passenger_id) THEN RAISE EXCEPTION 'FORBIDDEN:이 귀가 제안의 당사자만 응답할 수 있어요.'; END IF;
 decision:=p_data->>'decision';IF decision NOT IN ('accept','decline','cancel') THEN RAISE EXCEPTION '수락 또는 취소를 골라 주세요.'; END IF;
 IF decision IN ('decline','cancel') THEN UPDATE eoulleong.return_proposals SET status=CASE WHEN decision='decline' THEN 'declined' ELSE 'cancelled' END,updated_at=now() WHERE id=q.id;RETURN jsonb_build_object('ok',true);END IF;
 IF q.status='accepted' THEN RETURN jsonb_build_object('status','accepted');END IF;
 IF q.status<>'pending' THEN RAISE EXCEPTION '이미 처리된 귀가 제안이에요.'; END IF;
 PERFORM 1 FROM eoulleong.return_plans WHERE participation_id IN (q.driver_id,q.passenger_id) ORDER BY participation_id FOR UPDATE;
 SELECT * INTO rp FROM eoulleong.return_plans WHERE participation_id=q.driver_id;SELECT * INTO other_plan FROM eoulleong.return_plans WHERE participation_id=q.passenger_id;
 IF rp.version<>q.driver_version OR other_plan.version<>q.passenger_version OR rp.mode<>'driver' OR other_plan.mode<>'passenger' OR rp.area<>other_plan.area OR rp.depart_time<>other_plan.depart_time OR ((rp.same_gender OR other_plan.same_gender) AND (rp.gender='' OR rp.gender<>other_plan.gender)) THEN RAISE EXCEPTION '귀가 조건이 바뀌었어요. 새로 제안해 주세요.';END IF;
 IF (SELECT count(*) FROM eoulleong.participations p JOIN eoulleong.users u ON u.id=p.user_id WHERE p.id IN (q.driver_id,q.passenger_id) AND p.status='active' AND u.verification='verified')<>2 THEN RAISE EXCEPTION '양쪽 참여와 운영자 확인이 필요해요.'; END IF;
 IF me.id=q.driver_id THEN q.driver_accepted:=true;ELSE q.passenger_accepted:=true;END IF;
 IF q.driver_accepted AND q.passenger_accepted THEN
 IF (SELECT count(*) FROM eoulleong.return_proposals WHERE driver_id=q.driver_id AND status='accepted')>=rp.seats THEN RAISE EXCEPTION '나눌 빈자리가 모두 찼어요.'; END IF;
 IF EXISTS(SELECT 1 FROM eoulleong.return_proposals WHERE passenger_id=q.passenger_id AND status='accepted') THEN RAISE EXCEPTION '이미 다른 귀가 연결이 확정됐어요.'; END IF;
 q.status:='accepted';
 END IF;
 UPDATE eoulleong.return_proposals SET driver_accepted=q.driver_accepted,passenger_accepted=q.passenger_accepted,status=q.status,updated_at=now() WHERE id=q.id;
 IF q.status='accepted' THEN
 UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE id<>q.id AND passenger_id=q.passenger_id AND status='pending';
 IF (SELECT count(*) FROM eoulleong.return_proposals WHERE driver_id=q.driver_id AND status='accepted')>=rp.seats THEN UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE id<>q.id AND driver_id=q.driver_id AND status='pending';END IF;
 END IF;
 RETURN jsonb_build_object('status',q.status);
 END IF;
 RAISE EXCEPTION '지원하지 않는 요청이에요.';
 END;
$fn$;


-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC;
