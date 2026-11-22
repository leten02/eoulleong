-- 포동이 꾸미기 마무리: the look carries the account color ('tone'), the hand prop is saved with it,
-- and the look also shows on meeting faces, ride neighbors and ride partners.
CREATE OR REPLACE FUNCTION eoulleong.user_look(uid uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,eoulleong AS $fn$
 SELECT CASE WHEN look IS NULL THEN NULL ELSE look||jsonb_build_object('tone',COALESCE(last_persona->>'avatar','grape')) END
 FROM eoulleong.users WHERE id=uid;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.user_look(uuid) FROM PUBLIC,anon,authenticated;
-- migrate-breakpoint
-- Meeting faces (gathering_json, 019) gain each person's look.
DO $do$
DECLARE def text; patched text;
BEGIN
 def:=pg_get_functiondef('eoulleong.gathering_json(eoulleong.gatherings)'::regprocedure);
 patched:=replace(def,$q$'isHost',f.user_id=g.host_id)$q$,$q$'isHost',f.user_id=g.host_id,'look',eoulleong.user_look(f.user_id))$q$);
 IF patched=def THEN RAISE EXCEPTION 'gathering_json faces not found'; END IF;
 EXECUTE patched;
END
$do$;
-- migrate-breakpoint
-- Replace the 027 layer in place (it is still the outermost request()), rather than wrapping again.
CREATE OR REPLACE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE actor eoulleong.users; response jsonb;
BEGIN
 IF p_op='profile.look' THEN
  PERFORM eoulleong.request_before_look(p_subject,p_admin,p_test,'bootstrap','{}');
  SELECT * INTO actor FROM eoulleong.users WHERE subject=p_subject AND is_test=p_test;
  IF actor.id IS NULL THEN RAISE EXCEPTION 'AUTH:카카오 로그인 후 이용해 주세요.'; END IF;
  UPDATE eoulleong.users SET look=p_data->'look',
   last_persona=CASE WHEN last_persona IS NULL
    THEN jsonb_build_object('name','','avatar',p_data->>'avatar','accessory',COALESCE(p_data->>'accessory','wave'),'nameMode','nickname','mood','')
    ELSE jsonb_set(last_persona,'{avatar}',to_jsonb(p_data->>'avatar')) END||jsonb_build_object('accessory',COALESCE(p_data->>'accessory',last_persona->>'accessory','wave'))
  WHERE id=actor.id RETURNING * INTO actor;
  RETURN jsonb_build_object('look',eoulleong.user_look(actor.id),'lastPersona',actor.last_persona);
 END IF;
 response:=eoulleong.request_before_look(p_subject,p_admin,p_test,p_op,p_data);
 IF p_op='bootstrap' AND jsonb_typeof(response->'me')='object' THEN
  response:=jsonb_set(response,'{me,look}',COALESCE((SELECT eoulleong.user_look(id) FROM eoulleong.users WHERE id=(response->'me'->>'id')::uuid),'null'::jsonb));
 ELSIF p_op='board.feed' AND jsonb_typeof(response->'posts')='array' THEN
  response:=jsonb_set(response,'{posts}',COALESCE((
   SELECT jsonb_agg(CASE WHEN u.look IS NULL OR b.category='policy' THEN item ELSE jsonb_set(item,'{author,look}',eoulleong.user_look(u.id)) END ORDER BY position)
   FROM jsonb_array_elements(response->'posts') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.posts b ON b.id=(item->>'id')::uuid LEFT JOIN eoulleong.users u ON u.id=b.author_id),'[]'::jsonb));
 ELSIF p_op='board.thread' AND jsonb_typeof(response->'post')='object' THEN
  response:=jsonb_set(response,'{post,author,look}',COALESCE((SELECT eoulleong.user_look(u.id) FROM eoulleong.posts b JOIN eoulleong.users u ON u.id=b.author_id
   WHERE b.id=(response->'post'->>'id')::uuid AND b.category<>'policy'),'null'::jsonb));
  response:=jsonb_set(response,'{comments}',COALESCE((
   SELECT jsonb_agg(CASE WHEN u.look IS NULL THEN item ELSE jsonb_set(item,'{author,look}',eoulleong.user_look(u.id)) END ORDER BY position)
   FROM jsonb_array_elements(response->'comments') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.post_comments c ON c.id=(item->>'id')::uuid LEFT JOIN eoulleong.users u ON u.id=c.author_id),'[]'::jsonb));
 ELSIF p_op='snapshot' AND jsonb_typeof(response->'members')='array' THEN
  response:=jsonb_set(response,'{members}',COALESCE((
   SELECT jsonb_agg(CASE WHEN u.look IS NULL THEN item ELSE item||jsonb_build_object('look',eoulleong.user_look(u.id)) END ORDER BY position)
   FROM jsonb_array_elements(response->'members') WITH ORDINALITY AS rows(item,position)
   LEFT JOIN eoulleong.participations p ON p.id=(item->>'id')::uuid LEFT JOIN eoulleong.users u ON u.id=p.user_id),'[]'::jsonb));
  IF jsonb_typeof(response->'neighbors')='array' THEN
   response:=jsonb_set(response,'{neighbors}',COALESCE((
    SELECT jsonb_agg(item||jsonb_build_object('look',eoulleong.user_look(p.user_id)) ORDER BY position)
    FROM jsonb_array_elements(response->'neighbors') WITH ORDINALITY AS rows(item,position)
    LEFT JOIN eoulleong.participations p ON p.id=(item->>'id')::uuid),'[]'::jsonb));
  END IF;
  IF jsonb_typeof(response->'proposals')='array' THEN
   response:=jsonb_set(response,'{proposals}',COALESCE((
    SELECT jsonb_agg(jsonb_set(item,'{peer,look}',COALESCE(eoulleong.user_look(p.user_id),'null'::jsonb)) ORDER BY position)
    FROM jsonb_array_elements(response->'proposals') WITH ORDINALITY AS rows(item,position)
    LEFT JOIN eoulleong.participations p ON p.id=(item->'peer'->>'id')::uuid),'[]'::jsonb));
  END IF;
  IF jsonb_typeof(response->'messages')='array' THEN
   response:=jsonb_set(response,'{messages}',COALESCE((
    SELECT jsonb_agg(CASE WHEN u.look IS NULL THEN item ELSE item||jsonb_build_object('look',eoulleong.user_look(u.id)) END ORDER BY position)
    FROM jsonb_array_elements(response->'messages') WITH ORDINALITY AS rows(item,position)
    LEFT JOIN eoulleong.participations p ON p.id=(item->>'senderId')::uuid LEFT JOIN eoulleong.users u ON u.id=p.user_id),'[]'::jsonb));
  END IF;
 END IF;
 RETURN response;
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
