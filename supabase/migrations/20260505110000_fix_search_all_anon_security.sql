-- Revoke anon execute access on search_all()
-- Unauthenticated users should never be able to call this function.
-- It accepts a p_user_id parameter and operates as SECURITY DEFINER,
-- making it an unnecessary exposure surface for the public REST API.

REVOKE EXECUTE ON FUNCTION public.search_all(text, uuid, integer) FROM anon;
