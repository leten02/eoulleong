-- Threads-style posts: a photo (stored small, served by /api/image) and an optional link to a meeting I joined,
-- shown as a meeting card under the post (a short review).
CREATE TABLE eoulleong.post_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), author_id uuid NOT NULL REFERENCES eoulleong.users,
 mime text NOT NULL CHECK(mime IN ('image/jpeg','image/webp','image/png')), bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 100 AND 716800),
 width integer CHECK(width BETWEEN 1 AND 4000), height integer CHECK(height BETWEEN 1 AND 4000),
 is_test boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
-- migrate-breakpoint
ALTER TABLE eoulleong.post_images ENABLE ROW LEVEL SECURITY;
-- migrate-breakpoint
REVOKE ALL ON eoulleong.post_images FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
ALTER TABLE eoulleong.posts ADD COLUMN gathering_id uuid REFERENCES eoulleong.gatherings, ADD COLUMN image_id uuid REFERENCES eoulleong.post_images;
-- migrate-breakpoint
CREATE OR REPLACE FUNCTION eoulleong.post_json(p eoulleong.posts,uid uuid,is_admin boolean) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT jsonb_build_object('id',p.id,'category',p.category,'title',p.title,'body',p.body,'author',jsonb_build_object('name',p.alias,'avatar',p.avatar),'createdAt',p.created_at,'updatedAt',p.updated_at,'policy',p.policy,
 'canEdit',COALESCE((p.author_id=uid AND p.category<>'policy') OR (p.category='policy' AND is_admin),false),'canDelete',COALESCE(CASE WHEN p.category='policy' THEN is_admin ELSE p.author_id=uid OR is_admin END,false),
 'likes',(SELECT count(*) FROM eoulleong.post_likes WHERE post_id=p.id),'liked',EXISTS(SELECT 1 FROM eoulleong.post_likes WHERE post_id=p.id AND user_id=uid),
 'commentCount',(SELECT count(*) FROM eoulleong.post_comments WHERE post_id=p.id AND deleted_at IS NULL),
 'image',CASE WHEN p.image_id IS NULL THEN NULL ELSE jsonb_build_object('url','/api/image?id='||p.image_id,'width',(SELECT width FROM eoulleong.post_images WHERE id=p.image_id),'height',(SELECT height FROM eoulleong.post_images WHERE id=p.image_id)) END,
 'recap',(SELECT jsonb_build_object('id',g.id,'title',g.title,'activity',g.activity,'date',to_char(g.starts_at AT TIME ZONE 'Asia/Seoul','YYYY-MM-DD'),'place',g.place,'count',(SELECT count(*) FROM eoulleong.participations WHERE gathering_id=g.id AND status='active')) FROM eoulleong.gatherings g WHERE g.id=p.gathering_id));
$fn$;
-- migrate-breakpoint
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_post_photos;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb; img uuid; bin bytea; pid uuid;
BEGIN
 IF p_op='image.upload' THEN
  PERFORM eoulleong.request_before_post_photos(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  PERFORM eoulleong.bump_rate(actor.id,'image',20,'hour');
  bin:=decode(p_data->>'data','base64');
  IF octet_length(bin)>716800 THEN RAISE EXCEPTION '사진이 너무 커요. 다른 사진을 골라 주세요.'; END IF;
  INSERT INTO eoulleong.post_images(author_id,mime,bytes,width,height,is_test) VALUES(actor.id,p_data->>'mime',bin,(p_data->>'width')::int,(p_data->>'height')::int,p_test) RETURNING id INTO img;
  RETURN jsonb_build_object('id',img);
 END IF;
 IF p_op='board.create' AND (p_data ? 'imageId' OR p_data ? 'recapOf') THEN
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF p_data ? 'imageId' AND NOT EXISTS(SELECT 1 FROM eoulleong.post_images WHERE id=(p_data->>'imageId')::uuid AND author_id=actor.id) THEN RAISE EXCEPTION '사진을 다시 올려 주세요.'; END IF;
  -- A review can only point at a meeting I actually joined that has already started.
  IF p_data ? 'recapOf' AND NOT EXISTS(SELECT 1 FROM eoulleong.participations p JOIN eoulleong.gatherings g ON g.id=p.gathering_id
    WHERE g.id=(p_data->>'recapOf')::uuid AND p.user_id=actor.id AND p.status='active' AND g.starts_at<=now() AND g.status='open') THEN RAISE EXCEPTION '참여한 모임만 후기로 남길 수 있어요.'; END IF;
 END IF;
 response:=eoulleong.request_before_post_photos(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='board.create' AND (p_data ? 'imageId' OR p_data ? 'recapOf') THEN
  pid:=(response->>'id')::uuid;
  UPDATE eoulleong.posts SET image_id=COALESCE((p_data->>'imageId')::uuid,image_id),gathering_id=COALESCE((p_data->>'recapOf')::uuid,gathering_id) WHERE id=pid AND author_id=actor.id;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_post_photos(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
