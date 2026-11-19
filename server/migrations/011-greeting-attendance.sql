-- Keep the same conversation when eligible voters confirm attendance.
CREATE OR REPLACE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; post eoulleong.posts; plan eoulleong.post_plans; pid uuid; cid uuid; response jsonb; saved eoulleong.greeting_messages; cursor_row eoulleong.greeting_messages; active_plan boolean; meeting eoulleong.gatherings; joined boolean:=false; room_name text;
BEGIN
 IF p_op='bootstrap' THEN
  RETURN eoulleong.request_before_greetings(p_subject,p_admin,p_test,p_op,p_data)||jsonb_build_object('greetingEnabled',true);
 END IF;
 IF p_op='board.feed' THEN
  response:=eoulleong.request_before_greetings(p_subject,p_admin,p_test,p_op,p_data);
  RETURN jsonb_set(response,'{posts}',COALESCE((
   SELECT jsonb_agg(item || CASE WHEN p.post_id IS NULL THEN '{}'::jsonb
    ELSE jsonb_build_object('proposal',jsonb_build_object('activity',p.activity,'status',p.status)) END ORDER BY position)
   FROM jsonb_array_elements(response->'posts') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.post_plans p ON p.post_id=(item->>'id')::uuid
  ),'[]'::jsonb));
 END IF;
 IF p_op='greeting.propose' THEN
  response:=eoulleong.request_before_greetings(p_subject,p_admin,p_test,'board.create',p_data->'post');
  pid:=(response->>'id')::uuid;
  PERFORM eoulleong.request_before_greetings(p_subject,p_admin,p_test,'plan.start',(p_data->'plan')||jsonb_build_object('postId',pid));
  RETURN response;
 END IF;
 IF p_op NOT IN ('greeting.draft','greeting.read','greeting.enter','greeting.send','greeting.prepare','greeting.finish','greeting.attend') THEN
  RETURN eoulleong.request_before_greetings(p_subject,p_admin,p_test,p_op,p_data);
 END IF;
 IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 INSERT INTO eoulleong.users(subject,role,is_test) VALUES(p_subject,CASE WHEN p_admin THEN 'admin' ELSE 'member' END,p_test)
 ON CONFLICT(subject) DO UPDATE SET role=EXCLUDED.role,last_seen=now() RETURNING * INTO actor;
 IF actor.is_test<>p_test THEN RAISE EXCEPTION 'FORBIDDEN:계정의 연결 범위를 확인해 주세요.'; END IF;
 IF p_op='greeting.draft' THEN
  PERFORM eoulleong.bump_rate(actor.id,'greeting.draft',20,'hour');
  RETURN '{}'::jsonb;
 END IF;
 pid:=(p_data->>'postId')::uuid;
 SELECT * INTO post FROM eoulleong.posts WHERE id=pid AND is_test=p_test AND deleted_at IS NULL FOR UPDATE;
 SELECT * INTO plan FROM eoulleong.post_plans WHERE post_id=pid;
 IF post.id IS NULL OR plan.post_id IS NULL OR NOT (post.author_id=actor.id OR EXISTS(
  SELECT 1 FROM eoulleong.post_availability a WHERE a.post_id=pid AND a.user_id=actor.id AND cardinality(a.slots)>0
 )) THEN RAISE EXCEPTION 'FORBIDDEN:가능한 시간을 남긴 계정만 인사방에 들어갈 수 있어요.'; END IF;
 IF plan.status='confirmed' THEN
  SELECT * INTO meeting FROM eoulleong.gatherings WHERE id=plan.gathering_id AND is_test=p_test;
  SELECT EXISTS(SELECT 1 FROM eoulleong.participations WHERE gathering_id=meeting.id AND user_id=actor.id AND status='active') INTO joined;
 END IF;
 IF p_op='greeting.attend' THEN
  IF meeting.id IS NULL OR meeting.status<>'open' OR meeting.ends_at<=now() THEN
   RAISE EXCEPTION '참석할 수 있는 약속이 아니에요.';
  END IF;
  RETURN eoulleong.request_before_greetings(p_subject,p_admin,p_test,'event.join',
   jsonb_build_object('gatheringId',meeting.id,'persona',p_data->'persona','plan',jsonb_build_object('mode','self')));
 END IF;
 active_plan:=(plan.status='open' AND EXISTS(SELECT 1 FROM unnest(plan.slots) AS slot WHERE slot>now()))
  OR (joined AND meeting.status='open' AND meeting.ends_at>now());
 IF p_op NOT IN ('greeting.read','greeting.enter') AND NOT active_plan THEN RAISE EXCEPTION '인사방에서 대화할 수 있는 시간이 아니에요.'; END IF;
 IF p_op IN ('greeting.enter','greeting.send','greeting.prepare') AND active_plan THEN
  INSERT INTO eoulleong.greeting_messages(post_id,alias,body,kind)
  VALUES(pid,'포동이',CASE plan.activity
   WHEN '같이 저녁 먹기' THEN '안녕하세요! 요즘 같이 먹고 싶은 메뉴가 있어요?'
   WHEN '보드게임 한 판' THEN '안녕하세요! 짧고 가벼운 게임이 좋아요, 머리 쓰는 게임이 좋아요?'
   WHEN '동네 한 바퀴' THEN '안녕하세요! 옥천에서 걷기 좋아하는 길이 있어요?'
   ELSE '안녕하세요! 카페에 가면 어떤 음료를 먼저 골라요?' END,'opening')
  ON CONFLICT DO NOTHING;
 END IF;
 IF p_op IN ('greeting.read','greeting.enter') THEN
  SELECT alias INTO room_name FROM eoulleong.greeting_messages WHERE post_id=pid AND author_id=actor.id AND kind='member' ORDER BY created_at DESC,id DESC LIMIT 1;
  SELECT * INTO cursor_row FROM eoulleong.greeting_messages WHERE id=(p_data->>'before')::uuid AND post_id=pid AND body<>'';
  WITH page AS (
   SELECT * FROM eoulleong.greeting_messages WHERE post_id=pid AND body<>''
    AND (cursor_row.id IS NULL OR (created_at,id)<(cursor_row.created_at,cursor_row.id))
   ORDER BY created_at DESC,id DESC LIMIT 41
  ), visible AS (SELECT * FROM page ORDER BY created_at DESC,id DESC LIMIT 40)
  SELECT jsonb_build_object('messages',COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',alias,'body',body,'kind',kind,'mine',COALESCE(author_id=actor.id,false),'createdAt',created_at) ORDER BY created_at,id),'[]'),
   'before',CASE WHEN (SELECT count(*) FROM page)>40 THEN (SELECT id FROM visible ORDER BY created_at,id LIMIT 1) END,
   'status',plan.status,'canSend',active_plan,'joined',joined,'myName',room_name) INTO response FROM visible;
  RETURN response;
 END IF;
 cid:=(p_data->>'clientId')::uuid;
 SELECT * INTO saved FROM eoulleong.greeting_messages WHERE post_id=pid AND client_id=cid;
 IF p_op='greeting.send' THEN
  IF saved.id IS NULL THEN
   PERFORM eoulleong.bump_rate(actor.id,'greeting.send',20);
   INSERT INTO eoulleong.greeting_messages(post_id,author_id,client_id,alias,body,kind)
   VALUES(pid,actor.id,cid,p_data->>'name',p_data->>'body','member');
  ELSIF saved.author_id IS DISTINCT FROM actor.id THEN RAISE EXCEPTION 'FORBIDDEN:메시지 요청을 다시 확인해 주세요.'; END IF;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='greeting.prepare' THEN
  IF saved.id IS NOT NULL THEN
   IF saved.requested_by IS DISTINCT FROM actor.id THEN RAISE EXCEPTION 'FORBIDDEN:메시지 요청을 다시 확인해 주세요.'; END IF;
   IF saved.body='' AND saved.created_at<now()-interval '30 seconds' THEN
    PERFORM eoulleong.bump_rate(actor.id,'greeting.ask',8,'hour');
    UPDATE eoulleong.greeting_messages SET created_at=clock_timestamp() WHERE id=saved.id;
    RETURN jsonb_build_object('run',true,'activity',plan.activity);
   END IF;
   RETURN jsonb_build_object('run',false,'pending',saved.body='');
  END IF;
  PERFORM eoulleong.bump_rate(actor.id,'greeting.ask',8,'hour');
  INSERT INTO eoulleong.greeting_messages(post_id,requested_by,client_id,alias,body,kind) VALUES(pid,actor.id,cid,'포동이','','podongi');
  INSERT INTO eoulleong.greeting_messages(post_id,author_id,alias,body,kind)
  VALUES(pid,actor.id,p_data->>'name','포동이에게 · '||(p_data->>'body'),'member');
  RETURN jsonb_build_object('run',true,'activity',plan.activity);
 END IF;
 IF saved.kind IS DISTINCT FROM 'podongi' OR saved.requested_by IS DISTINCT FROM actor.id THEN
  RAISE EXCEPTION 'FORBIDDEN:포동이 호출을 먼저 요청해 주세요.';
 END IF;
 UPDATE eoulleong.greeting_messages SET body=p_data->>'body',created_at=clock_timestamp() WHERE id=saved.id AND body='';
 RETURN jsonb_build_object('ok',true);
END;
$fn$;
