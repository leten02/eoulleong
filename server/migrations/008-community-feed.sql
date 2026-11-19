CREATE TABLE eoulleong.posts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),author_id uuid NOT NULL REFERENCES eoulleong.users,
 client_id uuid NOT NULL,category text NOT NULL CHECK(category IN ('story','wish','policy')),
 title text NOT NULL DEFAULT '' CHECK(length(title)<=100),body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 12),avatar text NOT NULL CHECK(avatar IN ('grape','apricot','sage')),
 policy jsonb, is_test boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),deleted_at timestamptz,
 UNIQUE(author_id,client_id),CHECK((category='policy')=(policy IS NOT NULL))
);
-- migrate-breakpoint
CREATE TABLE eoulleong.post_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),post_id uuid NOT NULL REFERENCES eoulleong.posts,author_id uuid NOT NULL REFERENCES eoulleong.users,
 client_id uuid NOT NULL,body text NOT NULL CHECK(length(body) BETWEEN 1 AND 500),alias text NOT NULL CHECK(length(alias) BETWEEN 1 AND 12),avatar text NOT NULL CHECK(avatar IN ('grape','apricot','sage')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),deleted_at timestamptz,UNIQUE(author_id,client_id)
);
-- migrate-breakpoint
CREATE TABLE eoulleong.post_likes(post_id uuid NOT NULL REFERENCES eoulleong.posts,user_id uuid NOT NULL REFERENCES eoulleong.users,PRIMARY KEY(post_id,user_id));
CREATE INDEX community_posts_feed ON eoulleong.posts(is_test,created_at DESC,id DESC) WHERE deleted_at IS NULL;
CREATE INDEX community_comments_thread ON eoulleong.post_comments(post_id,created_at,id) WHERE deleted_at IS NULL;
ALTER TABLE eoulleong.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE eoulleong.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE eoulleong.post_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eoulleong.posts,eoulleong.post_comments,eoulleong.post_likes FROM PUBLIC;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.post_json(p eoulleong.posts,uid uuid,is_admin boolean) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',p.id,'category',p.category,'title',p.title,'body',p.body,'author',jsonb_build_object('name',p.alias,'avatar',p.avatar),'createdAt',p.created_at,'updatedAt',p.updated_at,'policy',p.policy,
 'canEdit',COALESCE((p.author_id=uid AND p.category<>'policy') OR (p.category='policy' AND is_admin),false),'canDelete',COALESCE(CASE WHEN p.category='policy' THEN is_admin ELSE p.author_id=uid OR is_admin END,false),
 'likes',(SELECT count(*) FROM eoulleong.post_likes WHERE post_id=p.id),'liked',EXISTS(SELECT 1 FROM eoulleong.post_likes WHERE post_id=p.id AND user_id=uid),
 'commentCount',(SELECT count(*) FROM eoulleong.post_comments WHERE post_id=p.id AND deleted_at IS NULL));
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_board;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE result jsonb; actor eoulleong.users; p eoulleong.posts; c eoulleong.post_comments; pid uuid; cursor_id uuid; category_value text; items jsonb; more boolean;
BEGIN
 IF p_op='bootstrap' THEN RETURN eoulleong.request_before_board(p_subject,p_admin,p_test,p_op,p_data)||jsonb_build_object('boardEnabled',true); END IF;
 IF p_op NOT LIKE 'board.%' THEN RETURN eoulleong.request_before_board(p_subject,p_admin,p_test,p_op,p_data); END IF;
 -- The server supplies identity, admin role and test scope. No client actor fields are used.
 IF p_subject IS NOT NULL THEN
  INSERT INTO eoulleong.users(subject,role,is_test) VALUES(p_subject,CASE WHEN p_admin THEN 'admin' ELSE 'member' END,p_test)
   ON CONFLICT(subject) DO UPDATE SET role=EXCLUDED.role,last_seen=now() RETURNING * INTO actor;
  IF actor.is_test<>p_test THEN RAISE EXCEPTION 'FORBIDDEN:이 계정의 연결 범위가 올바르지 않아요.'; END IF;
 END IF;
 IF p_op NOT IN ('board.feed','board.thread') AND actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
 IF p_op='board.feed' THEN
  cursor_id:=NULLIF(p_data->>'cursor','')::uuid;category_value:=COALESCE(p_data->>'category','all');
  IF category_value NOT IN ('all','story','wish','policy') THEN RAISE EXCEPTION '글 종류를 확인해 주세요.'; END IF;
  IF cursor_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM eoulleong.posts WHERE id=cursor_id AND is_test=p_test) THEN RAISE EXCEPTION '목록을 새로 불러와 주세요.'; END IF;
  WITH page AS (
   SELECT b.* FROM eoulleong.posts b WHERE b.deleted_at IS NULL AND b.is_test=p_test AND ((category_value='all' AND b.category IN ('story','wish')) OR b.category=category_value)
   AND (COALESCE(p_data->>'query','')='' OR strpos(lower(b.title||' '||b.body||' '||COALESCE(b.policy->>'eligibility','')),lower(p_data->>'query'))>0)
   AND (cursor_id IS NULL OR (b.created_at,b.id)<(SELECT created_at,id FROM eoulleong.posts WHERE id=cursor_id)) ORDER BY b.created_at DESC,b.id DESC LIMIT 21
  ), numbered AS (SELECT *,row_number() OVER(ORDER BY created_at DESC,id DESC) AS n FROM page)
  SELECT COALESCE(jsonb_agg(eoulleong.post_json((SELECT b FROM eoulleong.posts b WHERE b.id=numbered.id),actor.id,COALESCE(actor.role='admin',false)) ORDER BY created_at DESC,id DESC) FILTER(WHERE n<=20),'[]'),count(*)>20 INTO items,more FROM numbered;
  RETURN jsonb_build_object('posts',items,'nextCursor',CASE WHEN more THEN items->19->>'id' ELSE NULL END);
 END IF;
 IF p_op='board.create' THEN
  category_value:=p_data->>'category';
  IF category_value='policy' AND actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:정책은 운영자만 등록할 수 있어요.'; END IF;
  SELECT * INTO p FROM eoulleong.posts WHERE author_id=actor.id AND client_id=(p_data->>'clientId')::uuid;
  IF p.id IS NOT NULL THEN RETURN jsonb_build_object('id',p.id); END IF;
  PERFORM eoulleong.bump_rate(actor.id,'board.create',8,'hour');
  INSERT INTO eoulleong.posts(author_id,client_id,category,title,body,alias,avatar,policy,is_test) VALUES(actor.id,(p_data->>'clientId')::uuid,category_value,COALESCE(p_data->>'title',''),btrim(p_data->>'body'),p_data->'persona'->>'name',p_data->'persona'->>'avatar',CASE WHEN category_value='policy' THEN p_data->'policy' ELSE NULL END,p_test) RETURNING * INTO p;
  UPDATE eoulleong.users SET last_persona=p_data->'persona' WHERE id=actor.id;
  RETURN jsonb_build_object('id',p.id);
 END IF;
 pid:=(p_data->>'postId')::uuid;
 SELECT * INTO p FROM eoulleong.posts WHERE id=pid AND is_test=p_test AND deleted_at IS NULL FOR UPDATE;
 IF p.id IS NULL THEN RAISE EXCEPTION '글을 찾을 수 없거나 삭제됐어요.'; END IF;
 IF p_op='board.thread' THEN
  cursor_id:=NULLIF(p_data->>'cursor','')::uuid;
  IF cursor_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM eoulleong.post_comments WHERE id=cursor_id AND post_id=pid) THEN RAISE EXCEPTION '답글을 새로 불러와 주세요.'; END IF;
  WITH page AS (
   SELECT b.*,row_number() OVER(ORDER BY created_at DESC,id DESC) AS n FROM eoulleong.post_comments b WHERE post_id=pid AND deleted_at IS NULL
   AND (cursor_id IS NULL OR (b.created_at,b.id)<(SELECT created_at,id FROM eoulleong.post_comments WHERE id=cursor_id)) ORDER BY created_at DESC,id DESC LIMIT 31
  ) SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'body',body,'author',jsonb_build_object('name',alias,'avatar',avatar),'createdAt',created_at,'updatedAt',updated_at,'canEdit',COALESCE(author_id=actor.id,false),'canDelete',COALESCE(author_id=actor.id OR actor.role='admin',false)) ORDER BY created_at DESC,id DESC) FILTER(WHERE n<=30),'[]'),count(*)>30 INTO items,more FROM page;
  RETURN jsonb_build_object('post',eoulleong.post_json(p,actor.id,COALESCE(actor.role='admin',false)),'comments',items,'nextCursor',CASE WHEN more THEN items->29->>'id' ELSE NULL END);
 END IF;
 IF p_op='board.update' THEN
  IF NOT ((p.category='policy' AND actor.role='admin') OR (p.category<>'policy' AND p.author_id=actor.id)) THEN RAISE EXCEPTION 'FORBIDDEN:수정할 수 없는 글이에요.'; END IF;
  IF (p_data->>'category'='policy') IS DISTINCT FROM (p.category='policy') THEN RAISE EXCEPTION '정책과 일반 글은 서로 바꿀 수 없어요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'board.update',30);
  UPDATE eoulleong.posts SET category=p_data->>'category',title=COALESCE(p_data->>'title',''),body=p_data->>'body',policy=CASE WHEN p.category='policy' THEN p_data->'policy' ELSE NULL END,updated_at=clock_timestamp() WHERE id=pid;
  INSERT INTO eoulleong.audit(actor_id,action,subject_id) VALUES(actor.id,p_op,pid);
  RETURN jsonb_build_object('id',pid);
 END IF;
 IF p_op='board.delete' THEN
  IF p.category='policy' AND actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:정책은 운영자만 삭제할 수 있어요.'; END IF;
  IF p.author_id<>actor.id AND actor.role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN:내 글만 삭제할 수 있어요.'; END IF;
  UPDATE eoulleong.posts SET deleted_at=clock_timestamp() WHERE id=pid;
  INSERT INTO eoulleong.audit(actor_id,action,subject_id) VALUES(actor.id,p_op,pid);
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_op='board.like' THEN
  PERFORM eoulleong.bump_rate(actor.id,'board.like',60);
  IF (p_data->>'liked')::boolean THEN INSERT INTO eoulleong.post_likes VALUES(pid,actor.id) ON CONFLICT DO NOTHING;
  ELSE DELETE FROM eoulleong.post_likes WHERE post_id=pid AND user_id=actor.id; END IF;
  RETURN eoulleong.post_json(p,actor.id,actor.role='admin');
 END IF;
 IF p_op='board.comment.create' THEN
  SELECT * INTO c FROM eoulleong.post_comments WHERE author_id=actor.id AND client_id=(p_data->>'clientId')::uuid;
  IF c.id IS NOT NULL THEN IF c.post_id<>pid THEN RAISE EXCEPTION '답글 요청 대상을 확인해 주세요.'; END IF; RETURN jsonb_build_object('id',c.id); END IF;
  PERFORM eoulleong.bump_rate(actor.id,'board.comment',20);
  INSERT INTO eoulleong.post_comments(post_id,author_id,client_id,body,alias,avatar) VALUES(pid,actor.id,(p_data->>'clientId')::uuid,p_data->>'body',p_data->'persona'->>'name',p_data->'persona'->>'avatar') RETURNING id INTO cursor_id;
  UPDATE eoulleong.users SET last_persona=p_data->'persona' WHERE id=actor.id;
  RETURN jsonb_build_object('id',cursor_id);
 END IF;
 IF p_op IN ('board.comment.update','board.comment.delete') THEN
  SELECT * INTO c FROM eoulleong.post_comments WHERE id=(p_data->>'commentId')::uuid AND post_id=pid AND deleted_at IS NULL FOR UPDATE;
  IF c.id IS NULL THEN RAISE EXCEPTION '답글을 찾을 수 없어요.'; END IF;
  IF c.author_id<>actor.id AND NOT(p_op='board.comment.delete' AND actor.role='admin') THEN RAISE EXCEPTION 'FORBIDDEN:내 답글만 수정·삭제할 수 있어요.'; END IF;
  IF p_op='board.comment.update' THEN UPDATE eoulleong.post_comments SET body=p_data->>'body',updated_at=clock_timestamp() WHERE id=c.id;
  ELSE UPDATE eoulleong.post_comments SET deleted_at=clock_timestamp() WHERE id=c.id; END IF;
  RETURN jsonb_build_object('ok',true);
 END IF;
 RAISE EXCEPTION '지원하지 않는 커뮤니티 요청이에요.';
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_board(text,boolean,boolean,text,jsonb),eoulleong.post_json(eoulleong.posts,uuid,boolean),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC;
