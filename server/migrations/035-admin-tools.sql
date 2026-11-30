-- 커뮤니티 관리자 도구.
-- 1) 환경변수 운영자(ADMIN_KAKAO_IDS) 외에, 운영자가 다른 계정에 관리자 권한을 줄 수 있다(admin_granted).
--    매 요청이 역할을 p_admin으로 다시 쓰므로, 바깥 래퍼에서 p_admin을 "환경변수 또는 부여받은 권한"으로 넓혀 넘긴다.
-- 2) 운영팀 공지: 관리자가 쓴 글을 운영팀 이름으로 표시(official)하고 맨 위에 고정(pinned_at)할 수 있다.
-- 3) 관리 화면용 최근 글·댓글 목록, 관리자가 남의 글·댓글을 지우면 audit에 남긴다.
ALTER TABLE eoulleong.users ADD COLUMN IF NOT EXISTS admin_granted boolean NOT NULL DEFAULT false;
ALTER TABLE eoulleong.users ADD COLUMN IF NOT EXISTS admin_granted_at timestamptz;
ALTER TABLE eoulleong.posts ADD COLUMN IF NOT EXISTS official boolean NOT NULL DEFAULT false;
ALTER TABLE eoulleong.posts ADD COLUMN IF NOT EXISTS pinned_at timestamptz;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_admin;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; target eoulleong.users; response jsonb; is_admin boolean; victim uuid; q text; pid uuid;
BEGIN
 is_admin:=p_admin OR (p_subject IS NOT NULL AND EXISTS(
  SELECT 1 FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test AND admin_granted));

 IF p_op IN ('admin.members','admin.role','admin.post.pin','admin.recent') THEN
  IF p_subject IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  PERFORM eoulleong.request_before_admin(p_subject,is_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF NOT is_admin THEN RAISE EXCEPTION 'FORBIDDEN:운영자만 할 수 있어요.'; END IF;

  IF p_op='admin.members' THEN
   q:=btrim(COALESCE(p_data->>'query',''));
   RETURN jsonb_build_object(
    'admins',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',u.id,'displayName',u.display_name,'granted',u.admin_granted,
      'isMe',u.id=actor.id,'lastSeen',u.last_seen) ORDER BY u.admin_granted, u.display_name NULLS LAST)
     FROM eoulleong.users u WHERE u.is_test=p_test AND (u.role='admin' OR u.admin_granted)),'[]'::jsonb),
    'results',CASE WHEN q='' THEN '[]'::jsonb ELSE COALESCE((SELECT jsonb_agg(jsonb_build_object('id',u.id,'displayName',u.display_name,
      'admin',u.role='admin' OR u.admin_granted,'granted',u.admin_granted,'isMe',u.id=actor.id,'lastSeen',u.last_seen) ORDER BY u.last_seen DESC)
     FROM (SELECT * FROM eoulleong.users WHERE is_test=p_test AND display_name ILIKE '%'||replace(replace(q,'%','\%'),'_','\_')||'%'
       ORDER BY last_seen DESC LIMIT 20) u),'[]'::jsonb) END);
  END IF;

  IF p_op='admin.role' THEN
   SELECT * INTO target FROM eoulleong.users WHERE id=(p_data->>'userId')::uuid AND is_test=p_test FOR UPDATE;
   IF target.id IS NULL THEN RAISE EXCEPTION '사용자를 찾을 수 없어요.'; END IF;
   IF target.id=actor.id THEN RAISE EXCEPTION '내 권한은 여기서 바꿀 수 없어요.'; END IF;
   IF (p_data->>'admin')::boolean THEN
    UPDATE eoulleong.users SET admin_granted=true,admin_granted_at=now(),role='admin' WHERE id=target.id;
   ELSE
    IF target.role='admin' AND NOT target.admin_granted THEN RAISE EXCEPTION '기본 운영자는 여기서 바꿀 수 없어요.'; END IF;
    UPDATE eoulleong.users SET admin_granted=false,admin_granted_at=NULL,role='member' WHERE id=target.id;
   END IF;
   INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail)
    VALUES(actor.id,'admin.role',target.id,jsonb_build_object('admin',(p_data->>'admin')::boolean));
   RETURN jsonb_build_object('ok',true);
  END IF;

  IF p_op='admin.post.pin' THEN
   UPDATE eoulleong.posts SET pinned_at=CASE WHEN (p_data->>'pinned')::boolean THEN now() ELSE NULL END
    WHERE id=(p_data->>'postId')::uuid AND is_test=p_test AND deleted_at IS NULL RETURNING id INTO pid;
   IF pid IS NULL THEN RAISE EXCEPTION '글을 찾을 수 없어요.'; END IF;
   INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail)
    VALUES(actor.id,'admin.post.pin',pid,jsonb_build_object('pinned',(p_data->>'pinned')::boolean));
   RETURN jsonb_build_object('ok',true);
  END IF;

  -- admin.recent
  RETURN jsonb_build_object(
   'posts',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'body',left(p.body,80),'author',p.alias,
     'category',p.category,'official',p.official,'pinned',p.pinned_at IS NOT NULL,'createdAt',p.created_at) ORDER BY p.created_at DESC)
    FROM (SELECT * FROM eoulleong.posts WHERE is_test=p_test AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 30) p),'[]'::jsonb),
   'comments',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',c.id,'postId',c.post_id,'postTitle',p.title,'body',left(c.body,80),
     'author',c.alias,'createdAt',c.created_at) ORDER BY c.created_at DESC)
    FROM (SELECT * FROM eoulleong.post_comments WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 60) c
    JOIN eoulleong.posts p ON p.id=c.post_id AND p.is_test=p_test AND p.deleted_at IS NULL),'[]'::jsonb));
 END IF;

 -- Remember whose post/comment an admin removes, so the deletion can be audited.
 IF is_admin AND p_op='board.delete' THEN
  SELECT author_id INTO victim FROM eoulleong.posts WHERE id=(p_data->>'postId')::uuid AND deleted_at IS NULL;
 ELSIF is_admin AND p_op='board.comment.delete' THEN
  SELECT author_id INTO victim FROM eoulleong.post_comments WHERE id=(p_data->>'commentId')::uuid AND deleted_at IS NULL;
 END IF;

 response:=eoulleong.request_before_admin(p_subject,is_admin,p_test,p_op,p_data);
 SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;

 IF victim IS NOT NULL AND victim<>actor.id THEN
  INSERT INTO eoulleong.audit(actor_id,action,subject_id,detail) VALUES(actor.id,p_op,
   COALESCE((p_data->>'commentId')::uuid,(p_data->>'postId')::uuid),jsonb_build_object('postId',p_data->>'postId','author',victim));
 END IF;

 IF p_op='board.create' AND is_admin AND COALESCE((p_data->>'official')::boolean,false)
  AND jsonb_typeof(response)='object' AND response ? 'id' THEN
  UPDATE eoulleong.posts SET official=true,alias='운영팀' WHERE id=(response->>'id')::uuid AND author_id=actor.id;
 ELSIF p_op='bootstrap' AND jsonb_typeof(response->'me')='object' AND is_admin THEN
  response:=jsonb_set(response,'{me,role}','"admin"');
 ELSIF p_op='board.feed' AND jsonb_typeof(response->'posts')='array' THEN
  response:=jsonb_set(response,'{posts}',COALESCE((
   SELECT jsonb_agg(item||jsonb_build_object('official',COALESCE(b.official,false),'pinned',b.pinned_at IS NOT NULL) ORDER BY position)
   FROM jsonb_array_elements(response->'posts') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.posts b ON b.id=(item->>'id')::uuid),'[]'::jsonb));
  IF p_data->>'cursor' IS NULL THEN
   response:=response||jsonb_build_object('pinned',COALESCE((
    SELECT jsonb_agg(eoulleong.post_json(p,actor.id,is_admin)||jsonb_build_object('official',p.official,'pinned',true) ORDER BY p.pinned_at DESC)
    FROM (SELECT * FROM eoulleong.posts WHERE is_test=p_test AND deleted_at IS NULL AND pinned_at IS NOT NULL ORDER BY pinned_at DESC LIMIT 3) p),'[]'::jsonb));
  END IF;
 ELSIF p_op='admin.stats' AND jsonb_typeof(response)='object' THEN
  -- Totals only (no per-person activity): does a newcomer reach a meeting, come back, and use 같이 가요·함께 귀가?
  response:=response||jsonb_build_object('funnel',jsonb_build_object(
   'signedUp',(SELECT count(*) FROM eoulleong.users WHERE is_test=p_test),
   'named',(SELECT count(*) FROM eoulleong.users WHERE is_test=p_test AND display_name IS NOT NULL),
   'joined',(SELECT count(DISTINCT pa.user_id) FROM eoulleong.participations pa JOIN eoulleong.gatherings g ON g.id=pa.gathering_id
     WHERE pa.status='active' AND g.is_test=p_test AND NOT g.is_example),
   'repeat',(SELECT count(*) FROM (SELECT pa.user_id FROM eoulleong.participations pa JOIN eoulleong.gatherings g ON g.id=pa.gathering_id
     WHERE pa.status='active' AND g.is_test=p_test AND NOT g.is_example GROUP BY pa.user_id HAVING count(DISTINCT pa.gathering_id)>=2) r),
   'programGo',(SELECT count(*) FROM eoulleong.program_companions c JOIN eoulleong.official_programs o ON o.id=c.program_id WHERE o.is_test=p_test),
   'programs',COALESCE((SELECT jsonb_agg(jsonb_build_object('title',t.title,'count',t.n) ORDER BY t.n DESC,t.title) FROM (
     SELECT o.title,count(*) n FROM eoulleong.program_companions c JOIN eoulleong.official_programs o ON o.id=c.program_id
     WHERE o.is_test=p_test GROUP BY o.id,o.title ORDER BY n DESC LIMIT 5) t),'[]'::jsonb),
   'rides',(SELECT count(*) FROM eoulleong.return_proposals rp JOIN eoulleong.gatherings g ON g.id=rp.gathering_id
     WHERE rp.status='accepted' AND g.is_test=p_test)));
 ELSIF p_op='board.thread' AND jsonb_typeof(response->'post')='object' THEN
  response:=jsonb_set(response,'{post}',(response->'post')||COALESCE((SELECT jsonb_build_object('official',official,'pinned',pinned_at IS NOT NULL)
   FROM eoulleong.posts WHERE id=(response->'post'->>'id')::uuid),'{}'::jsonb));
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_admin(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
