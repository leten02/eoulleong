-- "같이 가요": people who plan to attend an official program can find each other.
-- Eoulleong still does not take applications; each person applies on the official form.
-- The first companion opens one community thread per program (written by 포동이) for saying hello.
CREATE TABLE eoulleong.program_companions (
 program_id uuid NOT NULL REFERENCES eoulleong.official_programs ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES eoulleong.users,
 alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 12),
 avatar text NOT NULL CHECK(avatar IN ('grape','apricot','sage')),
 accessory text NOT NULL DEFAULT 'wave',
 note text NOT NULL DEFAULT '' CHECK(length(note)<=60),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(program_id,user_id)
);
-- migrate-breakpoint
ALTER TABLE eoulleong.program_companions ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.program_companions FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
ALTER TABLE eoulleong.posts ADD COLUMN program_id uuid REFERENCES eoulleong.official_programs;
-- migrate-breakpoint
CREATE UNIQUE INDEX posts_one_program_thread ON eoulleong.posts(program_id,is_test) WHERE program_id IS NOT NULL AND deleted_at IS NULL;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.program_companions_json(pid uuid,uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object(
  'count',(SELECT count(*) FROM eoulleong.program_companions WHERE program_id=pid),
  'me',COALESCE((SELECT jsonb_build_object('name',alias,'avatar',avatar,'note',note) FROM eoulleong.program_companions WHERE program_id=pid AND user_id=uid),'null'::jsonb),
  'people',COALESCE((SELECT jsonb_agg(jsonb_build_object('name',alias,'avatar',avatar,'accessory',accessory,'note',note) ORDER BY created_at)
    FROM (SELECT * FROM eoulleong.program_companions WHERE program_id=pid ORDER BY created_at LIMIT 12) c),'[]'::jsonb),
  'threadId',(SELECT id FROM eoulleong.posts WHERE program_id=pid AND deleted_at IS NULL ORDER BY created_at LIMIT 1));
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.program_companions_json(uuid,uuid) FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.post_json(p eoulleong.posts,uid uuid,is_admin boolean) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',p.id,'category',p.category,'title',p.title,'body',p.body,'author',jsonb_build_object('name',p.alias,'avatar',p.avatar),'createdAt',p.created_at,'updatedAt',p.updated_at,'policy',p.policy,
 'canEdit',COALESCE((p.author_id=uid AND p.category<>'policy') OR (p.category='policy' AND is_admin),false),'canDelete',COALESCE(CASE WHEN p.category='policy' THEN is_admin ELSE p.author_id=uid OR is_admin END,false),
 'likes',(SELECT count(*) FROM eoulleong.post_likes WHERE post_id=p.id),'liked',EXISTS(SELECT 1 FROM eoulleong.post_likes WHERE post_id=p.id AND user_id=uid),
 'commentCount',(SELECT count(*) FROM eoulleong.post_comments WHERE post_id=p.id AND deleted_at IS NULL),
 'image',CASE WHEN p.image_id IS NULL THEN NULL ELSE jsonb_build_object('url','/api/image?id='||p.image_id,'width',(SELECT width FROM eoulleong.post_images WHERE id=p.image_id),'height',(SELECT height FROM eoulleong.post_images WHERE id=p.image_id)) END,
 'recap',(SELECT jsonb_build_object('id',g.id,'title',g.title,'activity',g.activity,'date',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'place',g.place,'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active')) FROM eoulleong.gatherings g WHERE g.id=p.gathering_id),
 'program',(SELECT jsonb_build_object('id',o.id,'title',o.title,'publisher',o.publisher,'date',to_char(o.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'start',to_char(o.starts_at AT TIME ZONE 'Asia/Seoul','HH24:MI'),'place',o.place,'companions',(SELECT count(*) FROM eoulleong.program_companions WHERE program_id=o.id)) FROM eoulleong.official_programs o WHERE o.id=p.program_id));
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_companions;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE response jsonb; actor eoulleong.users; prog eoulleong.official_programs; poster eoulleong.users; thread uuid; who text; c record; events jsonb;
BEGIN
 IF p_op NOT IN ('program.go','program.leave') THEN
  response:=eoulleong.request_before_companions(p_subject,p_admin,p_test,p_op,p_data);
  IF p_op='bootstrap' AND jsonb_typeof(response->'externalEvents')='array' THEN
   SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject;
   SELECT COALESCE(jsonb_agg(e||jsonb_build_object('companions',eoulleong.program_companions_json((e->>'id')::uuid,actor.id))),'[]'::jsonb)
    INTO events FROM jsonb_array_elements(response->'externalEvents') e;
   response:=response||jsonb_build_object('externalEvents',events);
  END IF;
  RETURN response;
 END IF;
 IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:로그인이 필요해요.'; END IF;
 PERFORM eoulleong.request_before_companions(p_subject,p_admin,p_test,'bootstrap','{}'::jsonb);
 SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject;
 SELECT * INTO prog FROM eoulleong.official_programs WHERE id=(p_data->>'programId')::uuid AND is_test=p_test AND status='published' FOR UPDATE;
 IF prog.id IS NULL THEN RAISE EXCEPTION '프로그램을 찾을 수 없어요.'; END IF;
 IF p_op='program.leave' THEN
  DELETE FROM eoulleong.program_companions WHERE program_id=prog.id AND user_id=actor.id;
  RETURN eoulleong.program_companions_json(prog.id,actor.id);
 END IF;
 IF prog.ends_at<=now() THEN RAISE EXCEPTION '이미 끝난 프로그램이에요.'; END IF;
 PERFORM eoulleong.bump_rate(actor.id,'program.go',30,'hour');
 INSERT INTO eoulleong.program_companions(program_id,user_id,alias,avatar,accessory,note)
 VALUES(prog.id,actor.id,p_data->'persona'->>'name',p_data->'persona'->>'avatar',COALESCE(p_data->'persona'->>'accessory','wave'),COALESCE(btrim(p_data->>'note'),''))
 ON CONFLICT(program_id,user_id) DO UPDATE SET alias=EXCLUDED.alias,avatar=EXCLUDED.avatar,accessory=EXCLUDED.accessory,note=EXCLUDED.note;
 UPDATE eoulleong.users SET last_persona=p_data->'persona' WHERE id=actor.id;
 SELECT id INTO thread FROM eoulleong.posts WHERE program_id=prog.id AND is_test=p_test AND deleted_at IS NULL;
 IF thread IS NULL THEN
  INSERT INTO eoulleong.users(subject,role,is_test) VALUES('system:podongi','member',false) ON CONFLICT(subject) DO NOTHING;
  SELECT * INTO poster FROM eoulleong.users WHERE subject='system:podongi';
  INSERT INTO eoulleong.posts(author_id,client_id,category,title,body,alias,avatar,program_id,is_test)
  VALUES(poster.id,gen_random_uuid(),'story',left('[같이 가요] '||prog.title,100),
   prog.publisher||' 「'||prog.title||'」에 같이 갈 사람들이 인사하는 곳이에요. 혼자 가기 어색하면 여기서 먼저 인사하고 같이 들어가요.'||E'\n\n'||'신청은 공식 폼에서 각자 해야 해요. 어울렁은 신청을 대신 받지 않아요.',
   '포동이','grape',prog.id,p_test) RETURNING id INTO thread;
 END IF;
 who:=p_data->'persona'->>'name';
 FOR c IN SELECT user_id FROM eoulleong.program_companions WHERE program_id=prog.id AND user_id<>actor.id LOOP
  INSERT INTO eoulleong.notifications(user_id,kind,title,body,link,dedupe,is_test)
  VALUES(c.user_id,'program.companion',left(who||' 님도 같이 가요',80),left(prog.title,160),'community/'||thread,'program-go:'||prog.id||':'||actor.id||':'||c.user_id,p_test)
  ON CONFLICT(dedupe) DO NOTHING;
 END LOOP;
 RETURN eoulleong.program_companions_json(prog.id,actor.id);
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_companions(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
