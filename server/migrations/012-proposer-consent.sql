-- Sending a ride proposal is the proposer's consent; only the other side confirms.
ALTER FUNCTION eoulleong.request(text,boolean,boolean,text,jsonb) RENAME TO request_before_proposer_consent;
-- migrate-breakpoint
CREATE FUNCTION eoulleong.request(p_subject text,p_admin boolean,p_test boolean,p_op text,p_data jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql SET search_path=pg_catalog,eoulleong AS $fn$
DECLARE created jsonb;
BEGIN
 IF p_op<>'proposal.create' THEN
  RETURN eoulleong.request_before_proposer_consent(p_subject,p_admin,p_test,p_op,p_data);
 END IF;
 created:=eoulleong.request_before_proposer_consent(p_subject,p_admin,p_test,p_op,p_data);
 RETURN created||eoulleong.request_before_proposer_consent(p_subject,p_admin,p_test,'proposal.respond',
  jsonb_build_object('gatheringId',p_data->>'gatheringId','proposalId',created->>'id','decision','accept'));
END;
$fn$;
-- migrate-breakpoint
REVOKE ALL ON FUNCTION eoulleong.request_before_proposer_consent(text,boolean,boolean,text,jsonb),eoulleong.request(text,boolean,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
