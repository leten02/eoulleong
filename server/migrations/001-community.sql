CREATE SCHEMA IF NOT EXISTS eoulleong;
-- migrate-breakpoint
REVOKE ALL ON SCHEMA eoulleong FROM PUBLIC;
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subject text UNIQUE NOT NULL,
 role text NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')),
 workplace text NOT NULL DEFAULT '', verification text NOT NULL DEFAULT 'none' CHECK(verification IN ('none','pending','verified','rejected')),
 verification_note text NOT NULL DEFAULT '', verified_at timestamptz,
 last_persona jsonb, is_test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.gatherings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), host_id uuid NOT NULL REFERENCES eoulleong.users,
 client_id uuid NOT NULL, UNIQUE(host_id,client_id),
 title text NOT NULL CHECK(length(title) BETWEEN 2 AND 80), description text NOT NULL DEFAULT '' CHECK(length(description)<=1000),
 activity text NOT NULL CHECK(activity IN ('같이 저녁 먹기','보드게임 한 판','동네 한 바퀴','커피와 수다')),
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK(ends_at>starts_at), place text NOT NULL CHECK(length(place) BETWEEN 2 AND 160),
 capacity integer NOT NULL CHECK(capacity BETWEEN 2 AND 30), cost text NOT NULL CHECK(length(cost) BETWEEN 1 AND 120),
 return_times text[] NOT NULL, status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','cancelled')),
 is_test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.participations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gathering_id uuid NOT NULL REFERENCES eoulleong.gatherings, user_id uuid NOT NULL REFERENCES eoulleong.users,
 alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 12), avatar text NOT NULL CHECK(avatar IN ('grape','apricot','sage')),
 accessory text NOT NULL CHECK(accessory IN ('wave','meal','book','walk')), name_mode text NOT NULL DEFAULT 'nickname' CHECK(name_mode IN ('nickname','name')),
 mood text NOT NULL DEFAULT '', intro text NOT NULL DEFAULT '' CHECK(length(intro)<=160), interests text[] NOT NULL DEFAULT '{}', show_intro boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','cancelled')), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(gathering_id,user_id)
);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.return_plans (
 participation_id uuid PRIMARY KEY REFERENCES eoulleong.participations,
 mode text NOT NULL CHECK(mode IN ('self','driver','passenger')), area text NOT NULL DEFAULT '', depart_time text NOT NULL DEFAULT '',
 gender text NOT NULL DEFAULT '' CHECK(gender IN ('','여성','남성')), same_gender boolean NOT NULL DEFAULT false,
 seats integer NOT NULL DEFAULT 0 CHECK(seats BETWEEN 0 AND 3), version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(mode='self' OR (area IN ('대전 동구','대전 중구','대전 서구','대전 유성구','대전 대덕구','옥천읍') AND depart_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')),
 CHECK(NOT same_gender OR gender<>''), CHECK(mode<>'driver' OR seats>=1)
);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gathering_id uuid NOT NULL REFERENCES eoulleong.gatherings, sender_id uuid NOT NULL REFERENCES eoulleong.participations,
 client_id uuid NOT NULL, body text NOT NULL CHECK(length(body) BETWEEN 1 AND 500), created_at timestamptz NOT NULL DEFAULT clock_timestamp(), deleted_at timestamptz,
 UNIQUE(sender_id,client_id)
);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.return_proposals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), gathering_id uuid NOT NULL REFERENCES eoulleong.gatherings,
 driver_id uuid NOT NULL REFERENCES eoulleong.participations, passenger_id uuid NOT NULL REFERENCES eoulleong.participations CHECK(passenger_id<>driver_id),
 driver_version integer NOT NULL, passenger_version integer NOT NULL,
 driver_accepted boolean NOT NULL DEFAULT false, passenger_accepted boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS one_live_pair ON eoulleong.return_proposals(driver_id,passenger_id) WHERE status IN ('pending','accepted');
-- migrate-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS one_accepted_driver ON eoulleong.return_proposals(passenger_id) WHERE status='accepted';
-- migrate-breakpoint
CREATE INDEX IF NOT EXISTS messages_gathering_cursor ON eoulleong.messages(gathering_id,created_at DESC,id);
-- migrate-breakpoint
CREATE INDEX IF NOT EXISTS participation_gathering_active ON eoulleong.participations(gathering_id,status);
-- migrate-breakpoint
CREATE INDEX IF NOT EXISTS participation_user ON eoulleong.participations(user_id,status);
-- migrate-breakpoint
CREATE INDEX IF NOT EXISTS proposals_driver_status ON eoulleong.return_proposals(driver_id,status);
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.rate_limits(user_id uuid NOT NULL REFERENCES eoulleong.users,action text NOT NULL,bucket timestamptz NOT NULL,count integer NOT NULL,PRIMARY KEY(user_id,action,bucket));
-- migrate-breakpoint
CREATE TABLE IF NOT EXISTS eoulleong.audit(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id uuid REFERENCES eoulleong.users,action text NOT NULL,subject_id uuid,detail jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
-- migrate-breakpoint
DO $body$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['users','gatherings','participations','return_plans','messages','return_proposals','rate_limits','audit'] LOOP EXECUTE format('ALTER TABLE eoulleong.%I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('REVOKE ALL ON eoulleong.%I FROM PUBLIC',t); END LOOP; END $body$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.gathering_json(g eoulleong.gatherings) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',g.id,'title',g.title,'description',g.description,'activity',g.activity,'date',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'start',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'end',to_char(g.ends_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'startsAt',g.starts_at,'endsAt',g.ends_at,'meetingPoint',g.place,'capacity',g.capacity,'cost',g.cost,'rideTimes',to_jsonb(g.return_times),'status',g.status,'source','member','hostAlias',COALESCE((SELECT alias FROM eoulleong.participations WHERE gathering_id=g.id AND user_id=g.host_id),'모임지기'),'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active'));
$fn$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.bump_rate(uid uuid,act text,maximum integer,period text DEFAULT 'minute') RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
 DECLARE n integer; BEGIN
 INSERT INTO eoulleong.rate_limits VALUES(uid,act,date_trunc(period,now()),1) ON CONFLICT(user_id,action,bucket) DO UPDATE SET count=eoulleong.rate_limits.count+1 RETURNING count INTO n;
 IF n>maximum THEN RAISE EXCEPTION 'RATE:잠시 후 다시 시도해 주세요.'; END IF;
 END;
$fn$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.set_plan(pid uuid,plan jsonb,times text[]) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
 DECLARE m text:=plan->>'mode'; a text:=COALESCE(plan->>'area',''); tm text:=COALESCE(plan->>'time',''); gd text:=COALESCE(plan->>'gender',''); sg boolean:=COALESCE((plan->>'sameGender')::boolean,false); st integer:=CASE WHEN m='driver' THEN COALESCE((plan->>'seats')::integer,0) ELSE 0 END;
 BEGIN
 IF m IS NULL OR m NOT IN ('self','passenger','driver') THEN RAISE EXCEPTION '돌아가는 방법을 골라 주세요.'; END IF;
 IF m<>'self' AND (a NOT IN ('대전 동구','대전 중구','대전 서구','대전 유성구','대전 대덕구','옥천읍') OR NOT tm=ANY(times)) THEN RAISE EXCEPTION '돌아갈 동네와 모임의 귀가 시간을 확인해 주세요.'; END IF;
 IF sg AND gd NOT IN ('여성','남성') THEN RAISE EXCEPTION '동성 조건에는 성별 선택이 필요해요.'; END IF;
 IF m='self' THEN a:='';tm:='';gd:='';sg:=false;st:=0; END IF;
 INSERT INTO eoulleong.return_plans(participation_id,mode,area,depart_time,gender,same_gender,seats) VALUES(pid,m,a,tm,gd,sg,st)
 ON CONFLICT(participation_id) DO UPDATE SET mode=EXCLUDED.mode,area=EXCLUDED.area,depart_time=EXCLUDED.depart_time,gender=EXCLUDED.gender,same_gender=EXCLUDED.same_gender,seats=EXCLUDED.seats,version=eoulleong.return_plans.version+1,updated_at=now();
 UPDATE eoulleong.return_proposals SET status='cancelled',updated_at=now() WHERE (driver_id=pid OR passenger_id=pid) AND status IN ('pending','accepted');
 END;
$fn$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.save_persona(pid uuid,persona jsonb,card jsonb DEFAULT '{}') RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
 DECLARE nm text:=btrim(COALESCE(persona->>'name','')); av text:=COALESCE(persona->>'avatar','grape'); ac text:=COALESCE(persona->>'accessory','wave');
 BEGIN
 IF length(nm) NOT BETWEEN 1 AND 12 OR av NOT IN ('grape','apricot','sage') OR ac NOT IN ('wave','meal','book','walk') THEN RAISE EXCEPTION '이번 이름과 캐릭터를 확인해 주세요.'; END IF;
 UPDATE eoulleong.participations SET alias=nm,avatar=av,accessory=ac,name_mode=CASE WHEN persona->>'nameMode'='name' THEN 'name' ELSE 'nickname' END,mood=left(COALESCE(persona->>'mood',''),40),intro=left(btrim(COALESCE(card->>'intro','')),160),interests=ARRAY(SELECT jsonb_array_elements_text(COALESCE(card->'interests','[]')) LIMIT 8),show_intro=COALESCE((card->>'visible')::boolean,false),updated_at=now() WHERE id=pid;
 UPDATE eoulleong.users SET last_persona=jsonb_build_object('name',nm,'avatar',av,'accessory',ac,'nameMode',CASE WHEN persona->>'nameMode'='name' THEN 'name' ELSE 'nickname' END,'mood',left(COALESCE(persona->>'mood',''),40)) WHERE id=(SELECT user_id FROM eoulleong.participations WHERE id=pid);
 END;
$fn$;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.snapshot(gid uuid,uid uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 DECLARE g eoulleong.gatherings; me eoulleong.participations; plan eoulleong.return_plans;
 BEGIN
 SELECT * INTO g FROM eoulleong.gatherings WHERE id=gid;
 SELECT * INTO me FROM eoulleong.participations WHERE gathering_id=gid AND user_id=uid AND status='active';
 IF me.id IS NULL OR g.status<>'open' THEN RAISE EXCEPTION 'FORBIDDEN:이 모임에 참여한 계정만 대기실을 볼 수 있어요.'; END IF;
 SELECT * INTO plan FROM eoulleong.return_plans WHERE participation_id=me.id;
 RETURN jsonb_build_object('event',eoulleong.gathering_json(g),'isHost',g.host_id=uid,
 'me',jsonb_build_object('id',me.id,'persona',jsonb_build_object('name',me.alias,'avatar',me.avatar,'accessory',me.accessory,'nameMode',me.name_mode,'mood',me.mood),'card',jsonb_build_object('intro',me.intro,'interests',to_jsonb(me.interests),'visible',me.show_intro),'plan',jsonb_build_object('mode',plan.mode,'area',plan.area,'time',plan.depart_time,'sameGender',plan.same_gender,'gender',plan.gender,'seats',plan.seats)),
 'members',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'mood',p.mood,'isMe',p.user_id=uid,'isHost',p.user_id=g.host_id,'intro',CASE WHEN p.show_intro THEN p.intro ELSE '' END,'interests',CASE WHEN p.show_intro THEN to_jsonb(p.interests) ELSE '[]'::jsonb END,'verified',u.verification='verified','returnMode',r.mode,'area',r.area,'time',r.depart_time) ORDER BY p.created_at,p.id) FROM eoulleong.participations p JOIN eoulleong.users u ON u.id=p.user_id JOIN eoulleong.return_plans r ON r.participation_id=p.id WHERE p.gathering_id=gid AND p.status='active'),'[]'::jsonb),
 'messages',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'senderId',m.sender_id,'name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'body',m.body,'createdAt',m.created_at,'isMine',p.user_id=uid,'canDelete',p.user_id=uid OR g.host_id=uid) ORDER BY m.created_at,m.id) FROM (SELECT * FROM eoulleong.messages WHERE gathering_id=gid AND deleted_at IS NULL ORDER BY created_at DESC,id DESC LIMIT 100) m JOIN eoulleong.participations p ON p.id=m.sender_id),'[]'::jsonb),
 'neighbors',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.alias,'avatar',p.avatar,'accessory',p.accessory,'mode',r.mode,'area',r.area,'time',r.depart_time,'verified',u.verification='verified','availableSeats',CASE WHEN r.mode='driver' THEN r.seats-(SELECT count(*)::int FROM eoulleong.return_proposals WHERE driver_id=p.id AND status='accepted') ELSE 0 END) ORDER BY p.created_at) FROM eoulleong.participations p JOIN eoulleong.return_plans r ON r.participation_id=p.id JOIN eoulleong.users u ON u.id=p.user_id
 WHERE p.gathering_id=gid AND p.status='active' AND p.id<>me.id AND ((plan.mode='driver' AND r.mode='passenger') OR (plan.mode='passenger' AND r.mode='driver')) AND r.area=plan.area AND r.depart_time=plan.depart_time AND ((NOT plan.same_gender AND NOT r.same_gender) OR (plan.gender<>'' AND plan.gender=r.gender))
 AND NOT EXISTS(SELECT 1 FROM eoulleong.return_proposals q WHERE q.status='accepted' AND (q.passenger_id=CASE WHEN r.mode='passenger' THEN p.id ELSE me.id END))
 AND (r.mode<>'driver' OR r.seats>(SELECT count(*) FROM eoulleong.return_proposals WHERE driver_id=p.id AND status='accepted'))),'[]'::jsonb),
 'proposals',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',q.id,'status',q.status,'myRole',CASE WHEN q.driver_id=me.id THEN 'driver' ELSE 'passenger' END,'myAccepted',CASE WHEN q.driver_id=me.id THEN q.driver_accepted ELSE q.passenger_accepted END,'peerAccepted',CASE WHEN q.driver_id=me.id THEN q.passenger_accepted ELSE q.driver_accepted END,'peer',jsonb_build_object('id',p.id,'name',p.alias,'avatar',p.avatar,'accessory',p.accessory),'area',r.area,'time',r.depart_time,'createdAt',q.created_at) ORDER BY q.created_at DESC) FROM eoulleong.return_proposals q JOIN eoulleong.participations p ON p.id=CASE WHEN q.driver_id=me.id THEN q.passenger_id ELSE q.driver_id END JOIN eoulleong.return_plans r ON r.participation_id=q.driver_id WHERE q.gathering_id=gid AND (q.driver_id=me.id OR q.passenger_id=me.id) AND q.status IN ('pending','accepted')),'[]'::jsonb));
 END;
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
 RETURN jsonb_build_object('me',CASE WHEN actor.id IS NULL THEN NULL ELSE jsonb_build_object('id',actor.id,'role',actor.role,'workplace',actor.workplace,'verification',actor.verification,'verificationNote',actor.verification_note,'lastPersona',actor.last_persona) END,
 'events',COALESCE((SELECT jsonb_agg(eoulleong.gathering_json(e) ORDER BY e.starts_at) FROM (SELECT * FROM eoulleong.gatherings WHERE status='open' AND ends_at>now() AND is_test=p_test ORDER BY starts_at LIMIT 60) e),'[]'::jsonb),
 'mine',COALESCE((SELECT jsonb_agg(eoulleong.gathering_json(e) ORDER BY e.starts_at DESC) FROM eoulleong.gatherings e JOIN eoulleong.participations p ON p.gathering_id=e.id WHERE p.user_id=actor.id AND p.status='active' AND e.status='open' AND e.is_test=p_test),'[]'::jsonb));
 END IF;
 IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인이 필요해요.'; END IF;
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
 INSERT INTO eoulleong.gatherings(host_id,client_id,title,description,activity,starts_at,ends_at,place,capacity,cost,return_times,is_test) VALUES(actor.id,(p_data->>'clientId')::uuid,title_value,left(COALESCE(p_data->'event'->>'description',''),1000),activity_value,start_time,end_time,btrim(p_data->'event'->>'meetingPoint'),capacity_value,btrim(p_data->'event'->>'cost'),times,p_test) RETURNING * INTO g;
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
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA eoulleong FROM PUBLIC;
